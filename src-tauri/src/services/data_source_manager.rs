use std::sync::Arc;

use uuid::Uuid;

use crate::core::data_source::{ConnectionConfig, DataSource, DataSourceSummary, NewDataSource};
use crate::error::{Error, Result};
use crate::providers::{ProviderInfo, ProviderRegistry};
use crate::secrets::SecretVault;
use crate::stores::DataSourceStore;

pub struct DataSourceManager {
    registry: ProviderRegistry,
    store: DataSourceStore,
    vault: Arc<SecretVault>,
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
                    self.vault
                        .store_secret(&Self::secret_ref(&id, &field.key), secret)?;
                }
            }
        }

        let source = DataSource {
            id,
            name: input.name,
            kind: input.kind,
            favorite: input.favorite,
            config,
        };
        self.store.upsert(&source)?;
        Ok(source.summary())
    }

    pub fn test(&self, kind: &str, config: &ConnectionConfig) -> Result<()> {
        let provider = self
            .registry
            .get(kind)
            .ok_or_else(|| Error::UnknownProvider(kind.to_owned()))?;
        provider.test_connection(config)
    }

    fn secret_ref(id: &str, key: &str) -> String {
        format!("ds:{id}:{key}")
    }
}
