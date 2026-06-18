use async_trait::async_trait;
use serde::Serialize;

use crate::core::data_source::ConnectionConfig;
use crate::core::field::FieldDef;
use crate::core::query::QueryResult;
use crate::core::tree::TreeNode;
use crate::error::Result;

mod cell;
mod config;
mod azureblob;
mod docker;
mod elasticsearch;
mod mongo;
mod mysql;
mod postgres;
mod redis;
mod s3;
mod sqlite;
mod sqlserver;
mod ssh;

pub use azureblob::AzureBlobProvider;
pub use docker::DockerProvider;
pub use elasticsearch::ElasticsearchProvider;
pub use mongo::MongoProvider;
pub use mysql::MySqlProvider;
pub use postgres::PostgresProvider;
pub use redis::RedisProvider;
pub use s3::S3Provider;
pub use sqlite::SqliteProvider;
pub use sqlserver::SqlServerProvider;
pub use ssh::SshProvider;

#[async_trait]
pub trait DataSourceConnection: Send + Sync {
    async fn tree(&self, node_path: &[String]) -> Result<Vec<TreeNode>>;
    async fn execute(&self, script: &str, database: Option<&str>) -> Result<QueryResult>;
    async fn preview(&self, target: &str, database: Option<&str>, limit: u32) -> Result<QueryResult> {
        self.execute(&format!("SELECT * FROM {target} LIMIT {limit}"), database)
            .await
    }
    async fn close(&self);
}

#[async_trait]
pub trait DataSourceProvider: Send + Sync {
    fn kind(&self) -> &str;
    fn display_name(&self) -> &str;
    fn icon(&self) -> &str;
    fn connection_schema(&self) -> Vec<FieldDef>;
    async fn connect(&self, config: &ConnectionConfig) -> Result<Box<dyn DataSourceConnection>>;
    async fn test_connection(&self, config: &ConnectionConfig) -> Result<()>;
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProviderInfo {
    pub kind: String,
    pub display_name: String,
    pub icon: String,
    pub schema: Vec<FieldDef>,
}

pub struct ProviderRegistry {
    providers: Vec<Box<dyn DataSourceProvider>>,
}

impl ProviderRegistry {
    pub fn new() -> Self {
        Self {
            providers: Vec::new(),
        }
    }

    pub fn register(&mut self, provider: Box<dyn DataSourceProvider>) {
        self.providers.push(provider);
    }

    pub fn get(&self, kind: &str) -> Option<&dyn DataSourceProvider> {
        self.providers
            .iter()
            .find(|provider| provider.kind() == kind)
            .map(|provider| provider.as_ref())
    }

    pub fn infos(&self) -> Vec<ProviderInfo> {
        self.providers
            .iter()
            .map(|provider| ProviderInfo {
                kind: provider.kind().to_owned(),
                display_name: provider.display_name().to_owned(),
                icon: provider.icon().to_owned(),
                schema: provider.connection_schema(),
            })
            .collect()
    }
}

impl Default for ProviderRegistry {
    fn default() -> Self {
        Self::new()
    }
}
