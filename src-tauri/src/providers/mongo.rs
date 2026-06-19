use std::time::Instant;

use async_trait::async_trait;
use futures_util::TryStreamExt;
use mongodb::bson::{doc, Bson, Document};
use mongodb::options::ClientOptions;
use mongodb::Client;
use percent_encoding::{utf8_percent_encode, NON_ALPHANUMERIC};
use serde_json::Value;

use crate::core::data_source::ConnectionConfig;
use crate::core::field::FieldDef;
use crate::core::query::{Column as ResultColumn, QueryResult};
use crate::core::tree::{TreeNode, TreeNodeKind};
use crate::error::{Error, Result};
use crate::providers::config::ConnectionParams;
use crate::providers::{DataSourceConnection, DataSourceProvider};

pub struct MongoProvider;

impl MongoProvider {
    pub fn new() -> Self {
        Self
    }

    fn connection_uri(config: &ConnectionConfig) -> String {
        let params = ConnectionParams::new(config);
        let host = params.text_or("host", "localhost");
        let port = params.integer_or("port", 27017);
        let mut uri = String::from("mongodb://");
        if let Some(username) = params.text("username") {
            uri.push_str(&Self::encode(&username));
            if let Some(password) = params.text("password") {
                uri.push(':');
                uri.push_str(&Self::encode(&password));
            }
            uri.push('@');
        }
        uri.push_str(&host);
        uri.push(':');
        uri.push_str(&port.to_string());
        uri.push('/');
        if let Some(source) = params.text("authSource") {
            uri.push_str("?authSource=");
            uri.push_str(&Self::encode(&source));
        }
        uri
    }

    fn encode(value: &str) -> String {
        utf8_percent_encode(value, NON_ALPHANUMERIC).to_string()
    }

    fn default_database(config: &ConnectionConfig) -> String {
        ConnectionParams::new(config).text_or("database", "admin")
    }

    async fn open(config: &ConnectionConfig) -> Result<Client> {
        let mut options = ClientOptions::parse(Self::connection_uri(config)).await?;
        options.app_name = Some("Matrix Data Explorer".to_owned());
        let client = Client::with_options(options)?;
        Ok(client)
    }
}

#[async_trait]
impl DataSourceProvider for MongoProvider {
    fn kind(&self) -> &str {
        "mongodb"
    }

    fn display_name(&self) -> &str {
        "MongoDB"
    }

    fn icon(&self) -> &str {
        "mongodb"
    }

    fn connection_schema(&self) -> Vec<FieldDef> {
        vec![
            FieldDef::text("host", "Host")
                .in_group("Connection")
                .required()
                .with_default(Value::String("localhost".to_owned())),
            FieldDef::number("port", "Port")
                .in_group("Connection")
                .with_default(Value::from(27017)),
            FieldDef::text("database", "Database")
                .in_group("Connection")
                .with_helper("Default database for commands"),
            FieldDef::text("username", "Username").in_group("Connection"),
            FieldDef::password("password", "Password").in_group("Connection"),
            FieldDef::text("authSource", "Auth source")
                .in_group("Additional Options")
                .with_default(Value::String("admin".to_owned())),
        ]
    }

    async fn connect(&self, config: &ConnectionConfig) -> Result<Box<dyn DataSourceConnection>> {
        let client = Self::open(config).await?;
        let database = Self::default_database(config);
        Ok(Box::new(MongoConnection::new(client, database)))
    }

    async fn test_connection(&self, config: &ConnectionConfig) -> Result<()> {
        let client = Self::open(config).await?;
        client
            .database(&Self::default_database(config))
            .run_command(doc! { "ping": 1 })
            .await?;
        Ok(())
    }
}

impl Default for MongoProvider {
    fn default() -> Self {
        Self::new()
    }
}

pub struct MongoConnection {
    client: Client,
    database: String,
}

impl MongoConnection {
    fn new(client: Client, database: String) -> Self {
        Self { client, database }
    }

    async fn databases(&self) -> Result<Vec<TreeNode>> {
        let names = self.client.list_database_names().await?;
        Ok(names
            .iter()
            .map(|name| TreeNode::branch(name, TreeNodeKind::Schema, name))
            .collect())
    }

    async fn collections(&self, database: &str) -> Result<Vec<TreeNode>> {
        let names = self.client.database(database).list_collection_names().await?;
        Ok(names
            .iter()
            .map(|name| {
                TreeNode::leaf(name, TreeNodeKind::Table, name).with_database(database)
            })
            .collect())
    }

    async fn indexes(&self, database: &str, collection: &str) -> Result<Vec<TreeNode>> {
        let names = self
            .client
            .database(database)
            .collection::<Document>(collection)
            .list_index_names()
            .await?;
        Ok(names
            .iter()
            .map(|name| {
                let id = format!("{database}.{collection}.{name}");
                TreeNode::leaf(&id, TreeNodeKind::View, name)
            })
            .collect())
    }

    fn command(script: &str) -> Result<Document> {
        let value: Value = serde_json::from_str(script.trim())?;
        mongodb::bson::to_document(&value).map_err(|error| Error::message(error.to_string()))
    }

    fn tabulate(result: Document) -> (Vec<ResultColumn>, Vec<Vec<Value>>) {
        if let Ok(cursor) = result.get_document("cursor") {
            if let Ok(batch) = cursor.get_array("firstBatch") {
                return Self::from_documents(batch);
            }
        }
        Self::from_single(result)
    }

    fn from_documents(items: &[Bson]) -> (Vec<ResultColumn>, Vec<Vec<Value>>) {
        let documents: Vec<&Document> =
            items.iter().filter_map(|item| item.as_document()).collect();
        let mut keys: Vec<String> = Vec::new();
        for document in &documents {
            for key in document.keys() {
                if !keys.iter().any(|existing| existing == key) {
                    keys.push(key.clone());
                }
            }
        }
        let columns = keys
            .iter()
            .map(|key| ResultColumn {
                name: key.clone(),
                data_type: "bson".to_owned(),
            })
            .collect();
        let mut rows = Vec::with_capacity(documents.len());
        for document in &documents {
            let record = keys
                .iter()
                .map(|key| match document.get(key) {
                    Some(value) => Self::value_of(value.clone()),
                    None => Value::Null,
                })
                .collect();
            rows.push(record);
        }
        (columns, rows)
    }

    fn from_single(result: Document) -> (Vec<ResultColumn>, Vec<Vec<Value>>) {
        let columns = vec![ResultColumn {
            name: "result".to_owned(),
            data_type: "bson".to_owned(),
        }];
        let rows = vec![vec![Self::value_of(Bson::Document(result))]];
        (columns, rows)
    }

    fn value_of(value: Bson) -> Value {
        value.into_relaxed_extjson()
    }
}

#[async_trait]
impl DataSourceConnection for MongoConnection {
    async fn tree(&self, node_path: &[String]) -> Result<Vec<TreeNode>> {
        match node_path {
            [] => self.databases().await,
            [database] => self.collections(database).await,
            [database, collection] => self.indexes(database, collection).await,
            _ => Ok(Vec::new()),
        }
    }

    async fn execute(&self, script: &str, database: Option<&str>) -> Result<QueryResult> {
        let command = Self::command(script)?;
        let started = Instant::now();
        let result = self
            .client
            .database(database.unwrap_or(&self.database))
            .run_command(command)
            .await?;
        let elapsed = started.elapsed().as_millis();
        let (columns, rows) = Self::tabulate(result);
        Ok(QueryResult::new(columns, rows, elapsed))
    }

    async fn preview(&self, target: &str, database: Option<&str>, limit: u32) -> Result<QueryResult> {
        let started = Instant::now();
        let collection = self
            .client
            .database(database.unwrap_or(&self.database))
            .collection::<Document>(target);
        let documents: Vec<Document> = collection
            .find(doc! {})
            .limit(i64::from(limit))
            .await?
            .try_collect()
            .await?;
        let batch: Vec<Bson> = documents.into_iter().map(Bson::Document).collect();
        let elapsed = started.elapsed().as_millis();
        let (columns, rows) = Self::from_documents(&batch);
        Ok(QueryResult::new(columns, rows, elapsed))
    }

    async fn close(&self) {
        let _ = &self.client;
    }
}
