use std::collections::HashMap;
use std::sync::Arc;

use tokio::sync::Mutex;
use uuid::Uuid;

use crate::core::data_source::{
    ConnectionConfig, DataSource, DataSourceDetail, DataSourceSummary, NewDataSource,
};
use crate::core::query::QueryResult;
use crate::core::tree::TreeNode;
use crate::error::{Error, Result};
use crate::providers::{DataSourceConnection, ProviderInfo, ProviderRegistry};
use crate::secrets::SecretVault;
use crate::stores::DataSourceStore;

pub struct DataSourceManager {
    registry: ProviderRegistry,
    store: DataSourceStore,
    vault: Arc<SecretVault>,
    connections: Mutex<HashMap<String, Arc<dyn DataSourceConnection>>>,
}

impl DataSourceManager {
    pub fn new(
        registry: ProviderRegistry,
        store: DataSourceStore,
        vault: Arc<SecretVault>,
    ) -> Self {
        Self {
            registry,
            store,
            vault,
            connections: Mutex::new(HashMap::new()),
        }
    }

    pub fn providers(&self) -> Vec<ProviderInfo> {
        self.registry.infos()
    }

    pub fn list(&self) -> Result<Vec<DataSourceSummary>> {
        let sources = self.store.list()?;
        Ok(sources.iter().map(DataSource::summary).collect())
    }

    pub fn add(&self, input: NewDataSource) -> Result<DataSourceSummary> {
        let provider = self
            .registry
            .get(&input.kind)
            .ok_or_else(|| Error::UnknownProvider(input.kind.clone()))?;
        let schema = provider.connection_schema();
        let id = Uuid::new_v4().to_string();

        let mut config = input.values;
        for field in schema.iter().filter(|field| field.is_secret()) {
            if let Some(value) = config.remove(&field.key) {
                if let Some(secret) = value.as_str() {
                    if !secret.is_empty() {
                        self.vault
                            .store_secret(&Self::secret_ref(&id, &field.key), secret)?;
                    }
                }
            }
        }

        let source = DataSource {
            id,
            name: input.name,
            kind: input.kind,
            group: input.group.trim().to_owned(),
            favorite: input.favorite,
            config,
        };
        self.store.upsert(&source)?;
        Ok(source.summary())
    }

    pub fn detail(&self, source_id: &str) -> Result<DataSourceDetail> {
        let source = self
            .store
            .get(source_id)?
            .ok_or_else(|| Error::DataSourceNotFound(source_id.to_owned()))?;
        Ok(source.detail())
    }

    pub async fn update(&self, source_id: &str, input: NewDataSource) -> Result<DataSourceSummary> {
        let provider = self
            .registry
            .get(&input.kind)
            .ok_or_else(|| Error::UnknownProvider(input.kind.clone()))?;
        let schema = provider.connection_schema();

        let mut config = input.values;
        for field in schema.iter().filter(|field| field.is_secret()) {
            if let Some(value) = config.remove(&field.key) {
                if let Some(secret) = value.as_str() {
                    if !secret.is_empty() {
                        self.vault
                            .store_secret(&Self::secret_ref(source_id, &field.key), secret)?;
                    }
                }
            }
        }

        let source = DataSource {
            id: source_id.to_owned(),
            name: input.name,
            kind: input.kind,
            group: input.group.trim().to_owned(),
            favorite: input.favorite,
            config,
        };
        self.store.upsert(&source)?;
        self.disconnect(source_id).await?;
        Ok(source.summary())
    }

    pub async fn remove(&self, source_id: &str) -> Result<()> {
        self.disconnect(source_id).await?;
        if let Some(source) = self.store.get(source_id)? {
            if let Some(provider) = self.registry.get(&source.kind) {
                for field in provider
                    .connection_schema()
                    .iter()
                    .filter(|field| field.is_secret())
                {
                    let reference = Self::secret_ref(source_id, &field.key);
                    if self.vault.has_secret(&reference)? {
                        self.vault.delete_secret(&reference)?;
                    }
                }
            }
        }
        self.store.delete(source_id)?;
        Ok(())
    }

    pub async fn test(&self, kind: &str, config: &ConnectionConfig) -> Result<()> {
        let provider = self
            .registry
            .get(kind)
            .ok_or_else(|| Error::UnknownProvider(kind.to_owned()))?;
        provider.test_connection(config).await
    }

    pub async fn connect(&self, source_id: &str) -> Result<()> {
        if self.connections.lock().await.contains_key(source_id) {
            return Ok(());
        }
        let source = self
            .store
            .get(source_id)?
            .ok_or_else(|| Error::DataSourceNotFound(source_id.to_owned()))?;
        let provider = self
            .registry
            .get(&source.kind)
            .ok_or_else(|| Error::UnknownProvider(source.kind.clone()))?;
        let config = self.resolve_config(&source)?;
        let connection = provider.connect(&config).await?;
        self.connections
            .lock()
            .await
            .insert(source_id.to_owned(), Arc::from(connection));
        Ok(())
    }

    pub async fn tree(&self, source_id: &str, node_path: &[String]) -> Result<Vec<TreeNode>> {
        let connection = self.connection(source_id).await?;
        connection.tree(node_path).await
    }

    pub async fn execute(
        &self,
        source_id: &str,
        script: &str,
        database: Option<&str>,
    ) -> Result<QueryResult> {
        let connection = self.connection(source_id).await?;
        connection.execute(script, database).await
    }

    pub async fn preview(
        &self,
        source_id: &str,
        target: &str,
        database: Option<&str>,
        limit: u32,
    ) -> Result<QueryResult> {
        let connection = self.connection(source_id).await?;
        connection.preview(target, database, limit).await
    }

    pub async fn disconnect(&self, source_id: &str) -> Result<()> {
        let connection = self.connections.lock().await.remove(source_id);
        if let Some(connection) = connection {
            connection.close().await;
        }
        Ok(())
    }

    async fn connection(&self, source_id: &str) -> Result<Arc<dyn DataSourceConnection>> {
        self.connections
            .lock()
            .await
            .get(source_id)
            .cloned()
            .ok_or_else(|| Error::NotConnected(source_id.to_owned()))
    }

    fn resolve_config(&self, source: &DataSource) -> Result<ConnectionConfig> {
        let provider = self
            .registry
            .get(&source.kind)
            .ok_or_else(|| Error::UnknownProvider(source.kind.clone()))?;
        let mut config = source.config.clone();
        for field in provider
            .connection_schema()
            .iter()
            .filter(|field| field.is_secret())
        {
            let reference = Self::secret_ref(&source.id, &field.key);
            if self.vault.has_secret(&reference)? {
                if let Some(secret) = self.vault.read_secret(&reference)? {
                    config.insert(field.key.clone(), serde_json::Value::String(secret));
                }
            }
        }
        Ok(config)
    }

    fn secret_ref(id: &str, key: &str) -> String {
        format!("ds:{id}:{key}")
    }
}
