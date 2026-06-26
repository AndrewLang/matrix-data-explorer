mod appdb;
mod core;
mod error;
mod health;
mod ipc;
mod providers;
mod secrets;
mod services;
mod stores;

use std::sync::Arc;

use tauri::Manager;
use tauri_plugin_window_state::StateFlags;

use appdb::AppDb;
use health::HealthService;
use providers::{
    AzureBlobProvider, DockerProvider, ElasticsearchProvider, MongoProvider, MySqlProvider,
    PostgresProvider, ProviderRegistry, RedisProvider, S3Provider, SqlServerProvider,
    SqliteProvider, SshProvider,
};
use secrets::SecretVault;
use services::DataSourceManager;
use stores::{DataSourceStore, SavedQueryStore, SettingsStore};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(
            tauri_plugin_window_state::Builder::default()
                .with_state_flags(
                    StateFlags::SIZE
                        | StateFlags::POSITION
                        | StateFlags::MAXIMIZED
                        | StateFlags::FULLSCREEN,
                )
                .build(),
        )
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }

            let data_dir = app.path().app_data_dir()?;
            std::fs::create_dir_all(&data_dir)?;
            let db = Arc::new(AppDb::open(data_dir.join("matrix.db"))?);

            let vault = Arc::new(SecretVault::new(db.clone()));
            if let Err(error) = vault.unlock_auto() {
                log::warn!("vault auto-unlock unavailable: {error}");
            }
            let data_source_store = DataSourceStore::new(db.clone());
            let settings_store = SettingsStore::new(db.clone());
            let saved_query_store = SavedQueryStore::new(db.clone());

            let mut registry = ProviderRegistry::new();
            registry.register(Box::new(PostgresProvider::new()));
            registry.register(Box::new(SqlServerProvider::new()));
            registry.register(Box::new(MySqlProvider::new()));
            registry.register(Box::new(SqliteProvider::new()));
            registry.register(Box::new(MongoProvider::new()));
            registry.register(Box::new(RedisProvider::new()));
            registry.register(Box::new(DockerProvider::new()));
            registry.register(Box::new(SshProvider::new()));
            registry.register(Box::new(AzureBlobProvider::new()));
            registry.register(Box::new(S3Provider::new()));
            registry.register(Box::new(ElasticsearchProvider::new()));
            let manager = DataSourceManager::new(registry, data_source_store, vault.clone());

            app.manage(HealthService::new(
                "Matrix Data Explorer",
                env!("CARGO_PKG_VERSION"),
            ));
            app.manage(vault);
            app.manage(manager);
            app.manage(settings_store);
            app.manage(saved_query_store);

            if let Some(window) = app.get_webview_window("main") {
                let _ = window.show();
            }

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            ipc::ping,
            ipc::open_sponsor_url,
            ipc::vault_status,
            ipc::initialize_vault,
            ipc::unlock_vault,
            ipc::list_providers,
            ipc::list_data_sources,
            ipc::add_data_source,
            ipc::get_data_source,
            ipc::update_data_source,
            ipc::remove_data_source,
            ipc::test_data_source,
            ipc::connect_data_source,
            ipc::disconnect_data_source,
            ipc::get_tree,
            ipc::execute_script,
            ipc::preview_table,
            ipc::get_settings,
            ipc::update_settings,
            ipc::list_saved_queries,
            ipc::save_query,
            ipc::delete_saved_query,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
