use std::process::Command;
use std::sync::Arc;

use tauri::State;

use crate::core::data_source::{
    ConnectionConfig, DataSourceDetail, DataSourceSummary, NewDataSource,
};
use crate::core::query::QueryResult;
use crate::core::saved_query::SavedQuery;
use crate::core::settings::Settings;
use crate::core::tree::TreeNode;
use crate::health::{HealthReport, HealthService};
use crate::providers::ProviderInfo;
use crate::secrets::{SecretVault, VaultStatus};
use crate::services::DataSourceManager;
use crate::stores::{SavedQueryStore, SettingsStore};

#[tauri::command]
pub fn ping(health: State<'_, HealthService>) -> HealthReport {
    health.report()
}

#[tauri::command]
pub fn open_sponsor_url() -> Result<(), String> {
    const URL: &str = "https://github.com/sponsors/AndrewLang";
    let status = if cfg!(target_os = "windows") {
        Command::new("cmd")
            .args(["/C", "start", "", URL])
            .status()
    } else if cfg!(target_os = "macos") {
        Command::new("open").arg(URL).status()
    } else {
        Command::new("xdg-open").arg(URL).status()
    }
    .map_err(|error| error.to_string())?;

    if status.success() {
        Ok(())
    } else {
        Err(format!("failed to open sponsor URL: {status}"))
    }
}

#[tauri::command]
pub fn vault_status(vault: State<'_, Arc<SecretVault>>) -> Result<VaultStatus, String> {
    vault.status().map_err(|error| error.to_string())
}

#[tauri::command]
pub fn initialize_vault(
    vault: State<'_, Arc<SecretVault>>,
    master_password: String,
) -> Result<(), String> {
    vault
        .initialize(&master_password)
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn unlock_vault(
    vault: State<'_, Arc<SecretVault>>,
    master_password: String,
) -> Result<(), String> {
    vault
        .unlock(&master_password)
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn list_providers(manager: State<'_, DataSourceManager>) -> Vec<ProviderInfo> {
    manager.providers()
}

#[tauri::command]
pub fn list_data_sources(
    manager: State<'_, DataSourceManager>,
) -> Result<Vec<DataSourceSummary>, String> {
    manager.list().map_err(|error| error.to_string())
}

#[tauri::command]
pub fn add_data_source(
    manager: State<'_, DataSourceManager>,
    input: NewDataSource,
) -> Result<DataSourceSummary, String> {
    manager.add(input).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn get_data_source(
    manager: State<'_, DataSourceManager>,
    source_id: String,
) -> Result<DataSourceDetail, String> {
    manager.detail(&source_id).map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn update_data_source(
    manager: State<'_, DataSourceManager>,
    source_id: String,
    input: NewDataSource,
) -> Result<DataSourceSummary, String> {
    manager
        .update(&source_id, input)
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn remove_data_source(
    manager: State<'_, DataSourceManager>,
    source_id: String,
) -> Result<(), String> {
    manager
        .remove(&source_id)
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn test_data_source(
    manager: State<'_, DataSourceManager>,
    kind: String,
    config: ConnectionConfig,
) -> Result<(), String> {
    manager
        .test(&kind, &config)
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn connect_data_source(
    manager: State<'_, DataSourceManager>,
    source_id: String,
) -> Result<(), String> {
    manager
        .connect(&source_id)
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn disconnect_data_source(
    manager: State<'_, DataSourceManager>,
    source_id: String,
) -> Result<(), String> {
    manager
        .disconnect(&source_id)
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn get_tree(
    manager: State<'_, DataSourceManager>,
    source_id: String,
    node_path: Vec<String>,
) -> Result<Vec<TreeNode>, String> {
    manager
        .tree(&source_id, &node_path)
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn execute_script(
    manager: State<'_, DataSourceManager>,
    source_id: String,
    script: String,
    database: Option<String>,
) -> Result<QueryResult, String> {
    manager
        .execute(&source_id, &script, database.as_deref())
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn preview_table(
    manager: State<'_, DataSourceManager>,
    source_id: String,
    target: String,
    database: Option<String>,
    limit: u32,
) -> Result<QueryResult, String> {
    manager
        .preview(&source_id, &target, database.as_deref(), limit)
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn get_settings(store: State<'_, SettingsStore>) -> Result<Settings, String> {
    store.load().map_err(|error| error.to_string())
}

#[tauri::command]
pub fn update_settings(store: State<'_, SettingsStore>, settings: Settings) -> Result<(), String> {
    store.save(&settings).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn list_saved_queries(
    store: State<'_, SavedQueryStore>,
    source_id: String,
) -> Result<Vec<SavedQuery>, String> {
    store.list_for(&source_id).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn save_query(store: State<'_, SavedQueryStore>, query: SavedQuery) -> Result<(), String> {
    store.upsert(&query).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn delete_saved_query(store: State<'_, SavedQueryStore>, id: String) -> Result<(), String> {
    store.delete(&id).map_err(|error| error.to_string())
}
