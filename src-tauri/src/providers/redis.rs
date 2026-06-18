use std::time::Instant;

use async_trait::async_trait;
use redis::aio::MultiplexedConnection;
use redis::{Client, Value as RedisValue};
use serde_json::Value;

use crate::core::data_source::ConnectionConfig;
use crate::core::field::FieldDef;
use crate::core::query::{Column as ResultColumn, QueryResult};
use crate::core::tree::{TreeNode, TreeNodeKind};
use crate::error::Result;
use crate::providers::config::ConnectionParams;
use crate::providers::{DataSourceConnection, DataSourceProvider};

const KEYS_FOLDER: &str = "keys";
const STREAMS_FOLDER: &str = "streams";
const PUBSUB_FOLDER: &str = "pubsub";
const SCAN_LIMIT: i64 = 300;

pub struct RedisProvider;

impl RedisProvider {
    pub fn new() -> Self {
        Self
    }

    fn connection_url(config: &ConnectionConfig) -> String {
        let params = ConnectionParams::new(config);
        let host = params.text_or("host", "localhost");
        let port = params.integer_or("port", 6379);
        let database = params.integer_or("database", 0);
        let mut url = String::from("redis://");
        let username = params.text("username");
        let password = params.text("password");
        if username.is_some() || password.is_some() {
            if let Some(name) = &username {
                url.push_str(name);
            }
            if let Some(secret) = &password {
                url.push(':');
                url.push_str(secret);
            }
            url.push('@');
        }
        url.push_str(&host);
        url.push(':');
        url.push_str(&port.to_string());
        url.push('/');
        url.push_str(&database.to_string());
        url
    }

    async fn open(config: &ConnectionConfig) -> Result<MultiplexedConnection> {
        let client = Client::open(Self::connection_url(config))?;
        let connection = client.get_multiplexed_async_connection().await?;
        Ok(connection)
    }
}

#[async_trait]
impl DataSourceProvider for RedisProvider {
    fn kind(&self) -> &str {
        "redis"
    }

    fn display_name(&self) -> &str {
        "Redis"
    }

    fn icon(&self) -> &str {
        "redis"
    }

    fn connection_schema(&self) -> Vec<FieldDef> {
        vec![
            FieldDef::text("host", "Host")
                .in_group("Connection")
                .required()
                .with_default(Value::String("localhost".to_owned())),
            FieldDef::number("port", "Port")
                .in_group("Connection")
                .with_default(Value::from(6379)),
            FieldDef::number("database", "Database")
                .in_group("Connection")
                .with_default(Value::from(0)),
            FieldDef::text("username", "Username").in_group("Connection"),
            FieldDef::password("password", "Password").in_group("Connection"),
        ]
    }

    async fn connect(&self, config: &ConnectionConfig) -> Result<Box<dyn DataSourceConnection>> {
        let connection = Self::open(config).await?;
        Ok(Box::new(RedisConnection::new(connection)))
    }

    async fn test_connection(&self, config: &ConnectionConfig) -> Result<()> {
        let mut connection = Self::open(config).await?;
        redis::cmd("PING")
            .query_async::<String>(&mut connection)
            .await?;
        Ok(())
    }
}

impl Default for RedisProvider {
    fn default() -> Self {
        Self::new()
    }
}

pub struct RedisConnection {
    connection: MultiplexedConnection,
}

impl RedisConnection {
    fn new(connection: MultiplexedConnection) -> Self {
        Self { connection }
    }

    fn root() -> Vec<TreeNode> {
        vec![
            TreeNode::leaf(KEYS_FOLDER, TreeNodeKind::Table, "Keys"),
            TreeNode::branch(STREAMS_FOLDER, TreeNodeKind::Folder, "Streams"),
            TreeNode::branch(PUBSUB_FOLDER, TreeNodeKind::Folder, "Pub/Sub"),
        ]
    }

    async fn all_keys(&self, limit: u32) -> Result<QueryResult> {
        let mut connection = self.connection.clone();
        let started = Instant::now();
        let mut cursor: u64 = 0;
        let mut rows: Vec<Vec<Value>> = Vec::new();
        loop {
            let (next, keys): (u64, Vec<String>) = redis::cmd("SCAN")
                .arg(cursor)
                .arg("MATCH")
                .arg("*")
                .arg("COUNT")
                .arg(SCAN_LIMIT)
                .query_async(&mut connection)
                .await?;
            for key in keys {
                rows.push(vec![Value::String(key)]);
                if rows.len() as u32 >= limit {
                    break;
                }
            }
            cursor = next;
            if cursor == 0 || rows.len() as u32 >= limit {
                break;
            }
        }
        let elapsed = started.elapsed().as_millis();
        let columns = vec![ResultColumn {
            name: "key".to_owned(),
            data_type: "string".to_owned(),
        }];
        Ok(QueryResult::new(columns, rows, elapsed))
    }

    async fn key_value(&self, key: &str) -> Result<QueryResult> {
        let mut connection = self.connection.clone();
        let started = Instant::now();
        let kind: String = redis::cmd("TYPE").arg(key).query_async(&mut connection).await?;
        let value: RedisValue = match kind.as_str() {
            "list" => {
                redis::cmd("LRANGE")
                    .arg(key)
                    .arg(0)
                    .arg(-1)
                    .query_async(&mut connection)
                    .await?
            }
            "set" => redis::cmd("SMEMBERS").arg(key).query_async(&mut connection).await?,
            "zset" => {
                redis::cmd("ZRANGE")
                    .arg(key)
                    .arg(0)
                    .arg(-1)
                    .arg("WITHSCORES")
                    .query_async(&mut connection)
                    .await?
            }
            "hash" => redis::cmd("HGETALL").arg(key).query_async(&mut connection).await?,
            _ => redis::cmd("GET").arg(key).query_async(&mut connection).await?,
        };
        let elapsed = started.elapsed().as_millis();
        let (columns, rows) = Self::render(value);
        Ok(QueryResult::new(columns, rows, elapsed))
    }

    async fn scan_keys(&self, type_filter: Option<&str>) -> Result<Vec<TreeNode>> {
        let mut connection = self.connection.clone();
        let mut command = redis::cmd("SCAN");
        command.arg(0).arg("MATCH").arg("*").arg("COUNT").arg(SCAN_LIMIT);
        if let Some(kind) = type_filter {
            command.arg("TYPE").arg(kind);
        }
        let (_, keys): (u64, Vec<String>) = command.query_async(&mut connection).await?;
        Ok(keys
            .iter()
            .map(|key| {
                let id = format!("key:{key}");
                TreeNode::leaf(&id, TreeNodeKind::Table, key)
            })
            .collect())
    }

    async fn channels(&self) -> Result<Vec<TreeNode>> {
        let mut connection = self.connection.clone();
        let names: Vec<String> = redis::cmd("PUBSUB")
            .arg("CHANNELS")
            .query_async(&mut connection)
            .await?;
        Ok(names
            .iter()
            .map(|name| {
                let id = format!("channel:{name}");
                TreeNode::leaf(&id, TreeNodeKind::Query, name)
            })
            .collect())
    }

    fn render(value: RedisValue) -> (Vec<ResultColumn>, Vec<Vec<Value>>) {
        let columns = vec![ResultColumn {
            name: "value".to_owned(),
            data_type: "redis".to_owned(),
        }];
        let rows = match value {
            RedisValue::Array(items) | RedisValue::Set(items) => {
                items.into_iter().map(|item| vec![Self::scalar(item)]).collect()
            }
            other => vec![vec![Self::scalar(other)]],
        };
        (columns, rows)
    }

    fn scalar(value: RedisValue) -> Value {
        match value {
            RedisValue::Nil => Value::Null,
            RedisValue::Int(number) => Value::from(number),
            RedisValue::Double(number) => Value::from(number),
            RedisValue::Boolean(flag) => Value::Bool(flag),
            RedisValue::BulkString(bytes) => {
                Value::String(String::from_utf8_lossy(&bytes).into_owned())
            }
            RedisValue::SimpleString(text) => Value::String(text),
            RedisValue::Okay => Value::String("OK".to_owned()),
            RedisValue::Array(items) | RedisValue::Set(items) => {
                Value::Array(items.into_iter().map(Self::scalar).collect())
            }
            RedisValue::Map(pairs) => {
                let mut object = serde_json::Map::new();
                for (key, value) in pairs {
                    object.insert(Self::key_text(key), Self::scalar(value));
                }
                Value::Object(object)
            }
            other => Value::String(format!("{other:?}")),
        }
    }

    fn key_text(value: RedisValue) -> String {
        match Self::scalar(value) {
            Value::String(text) => text,
            other => other.to_string(),
        }
    }
}

#[async_trait]
impl DataSourceConnection for RedisConnection {
    async fn tree(&self, node_path: &[String]) -> Result<Vec<TreeNode>> {
        match node_path {
            [] => Ok(Self::root()),
            [folder] if folder == STREAMS_FOLDER => self.scan_keys(Some("stream")).await,
            [folder] if folder == PUBSUB_FOLDER => self.channels().await,
            _ => Ok(Vec::new()),
        }
    }

    async fn preview(&self, target: &str, _database: Option<&str>, limit: u32) -> Result<QueryResult> {
        if target == KEYS_FOLDER {
            return self.all_keys(limit).await;
        }
        if let Some(key) = target.strip_prefix("key:") {
            return self.key_value(key).await;
        }
        self.all_keys(limit).await
    }

    async fn execute(&self, script: &str, _database: Option<&str>) -> Result<QueryResult> {
        let tokens: Vec<&str> = script.split_whitespace().collect();
        if tokens.is_empty() {
            return Ok(QueryResult::new(Vec::new(), Vec::new(), 0));
        }
        let mut connection = self.connection.clone();
        let mut command = redis::cmd(tokens[0]);
        for argument in &tokens[1..] {
            command.arg(*argument);
        }
        let started = Instant::now();
        let value: RedisValue = command.query_async(&mut connection).await?;
        let elapsed = started.elapsed().as_millis();
        let (columns, rows) = Self::render(value);
        Ok(QueryResult::new(columns, rows, elapsed))
    }

    async fn close(&self) {
        let _ = &self.connection;
    }
}
