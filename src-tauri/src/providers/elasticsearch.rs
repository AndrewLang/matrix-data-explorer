use std::time::Instant;

use async_trait::async_trait;
use reqwest::{Client as HttpClient, Method};
use serde_json::Value;

use crate::core::data_source::ConnectionConfig;
use crate::core::field::FieldDef;
use crate::core::query::{Column as ResultColumn, QueryResult};
use crate::core::tree::{TreeNode, TreeNodeKind};
use crate::error::{Error, Result};
use crate::providers::config::ConnectionParams;
use crate::providers::{DataSourceConnection, DataSourceProvider};

pub struct ElasticsearchProvider;

impl ElasticsearchProvider {
    pub fn new() -> Self {
        Self
    }

    fn build_connection(config: &ConnectionConfig) -> ElasticsearchConnection {
        let params = ConnectionParams::new(config);
        let base = params
            .text_or("url", "http://localhost:9200")
            .trim_end_matches('/')
            .to_owned();
        let username = params.text("username");
        let password = params.text("password");
        ElasticsearchConnection::new(HttpClient::new(), base, username, password)
    }
}

#[async_trait]
impl DataSourceProvider for ElasticsearchProvider {
    fn kind(&self) -> &str {
        "elasticsearch"
    }

    fn display_name(&self) -> &str {
        "Elasticsearch"
    }

    fn icon(&self) -> &str {
        "elasticsearch"
    }

    fn connection_schema(&self) -> Vec<FieldDef> {
        vec![
            FieldDef::text("url", "URL")
                .in_group("Connection")
                .required()
                .with_default(Value::String("http://localhost:9200".to_owned())),
            FieldDef::text("username", "Username").in_group("Connection"),
            FieldDef::password("password", "Password").in_group("Connection"),
        ]
    }

    async fn connect(&self, config: &ConnectionConfig) -> Result<Box<dyn DataSourceConnection>> {
        Ok(Box::new(Self::build_connection(config)))
    }

    async fn test_connection(&self, config: &ConnectionConfig) -> Result<()> {
        Self::build_connection(config)
            .request(Method::GET, "_cluster/health", None)
            .await?;
        Ok(())
    }
}

impl Default for ElasticsearchProvider {
    fn default() -> Self {
        Self::new()
    }
}

pub struct ElasticsearchConnection {
    http: HttpClient,
    base: String,
    username: Option<String>,
    password: Option<String>,
}

impl ElasticsearchConnection {
    fn new(
        http: HttpClient,
        base: String,
        username: Option<String>,
        password: Option<String>,
    ) -> Self {
        Self {
            http,
            base,
            username,
            password,
        }
    }

    async fn request(&self, method: Method, path: &str, body: Option<String>) -> Result<Value> {
        let url = format!("{}/{}", self.base, path.trim_start_matches('/'));
        let mut builder = self.http.request(method, &url);
        if let Some(user) = &self.username {
            builder = builder.basic_auth(user, self.password.clone());
        }
        if let Some(payload) = body {
            builder = builder
                .header("Content-Type", "application/json")
                .body(payload);
        }
        let response = builder.send().await?;
        let status = response.status();
        let text = response.text().await?;
        if !status.is_success() {
            return Err(Error::message(format!(
                "elasticsearch error {status}: {text}"
            )));
        }
        if text.trim().is_empty() {
            return Ok(Value::Null);
        }
        serde_json::from_str(&text).map_err(Error::from)
    }

    async fn index_nodes(&self) -> Result<Vec<TreeNode>> {
        let value = self
            .request(Method::GET, "_cat/indices?format=json&h=index", None)
            .await?;
        let mut names: Vec<String> = match value {
            Value::Array(items) => items
                .into_iter()
                .filter_map(|item| match item.get("index") {
                    Some(Value::String(index)) => Some(index.clone()),
                    _ => None,
                })
                .collect(),
            _ => Vec::new(),
        };
        names.sort();
        Ok(names
            .iter()
            .map(|index| TreeNode::leaf(index, TreeNodeKind::File, index))
            .collect())
    }

    fn is_method(token: &str) -> bool {
        matches!(
            token.to_uppercase().as_str(),
            "GET" | "POST" | "PUT" | "DELETE" | "HEAD"
        )
    }

    fn parse(script: &str) -> (Method, String, Option<String>) {
        let mut lines = script.trim().splitn(2, '\n');
        let head = lines.next().unwrap_or("").trim();
        let body = lines
            .next()
            .map(|rest| rest.trim().to_owned())
            .filter(|rest| !rest.is_empty());
        let mut parts = head.split_whitespace();
        let first = parts.next().unwrap_or("");
        if Self::is_method(first) {
            let method = Method::from_bytes(first.to_uppercase().as_bytes())
                .unwrap_or(Method::GET);
            (method, parts.next().unwrap_or("").to_owned(), body)
        } else {
            (Method::GET, first.to_owned(), body)
        }
    }

    fn tabulate(value: Value) -> (Vec<ResultColumn>, Vec<Vec<Value>>) {
        if let Some(hits) = value
            .get("hits")
            .and_then(|outer| outer.get("hits"))
            .and_then(|inner| inner.as_array())
        {
            let sources: Vec<Value> = hits
                .iter()
                .map(|hit| hit.get("_source").cloned().unwrap_or(Value::Null))
                .collect();
            return Self::tabulate_objects(&sources);
        }
        if let Value::Array(items) = &value {
            return Self::tabulate_objects(items);
        }
        let columns = vec![ResultColumn {
            name: "response".to_owned(),
            data_type: "json".to_owned(),
        }];
        (columns, vec![vec![value]])
    }

    fn tabulate_objects(items: &[Value]) -> (Vec<ResultColumn>, Vec<Vec<Value>>) {
        let mut keys: Vec<String> = Vec::new();
        for item in items {
            if let Value::Object(map) = item {
                for key in map.keys() {
                    if !keys.iter().any(|existing| existing == key) {
                        keys.push(key.clone());
                    }
                }
            }
        }
        if keys.is_empty() {
            let columns = vec![ResultColumn {
                name: "value".to_owned(),
                data_type: "json".to_owned(),
            }];
            let rows = items.iter().map(|item| vec![item.clone()]).collect();
            return (columns, rows);
        }
        let columns = keys
            .iter()
            .map(|key| ResultColumn {
                name: key.clone(),
                data_type: "json".to_owned(),
            })
            .collect();
        let rows = items
            .iter()
            .map(|item| {
                keys.iter()
                    .map(|key| item.get(key).cloned().unwrap_or(Value::Null))
                    .collect()
            })
            .collect();
        (columns, rows)
    }
}

#[async_trait]
impl DataSourceConnection for ElasticsearchConnection {
    async fn tree(&self, node_path: &[String]) -> Result<Vec<TreeNode>> {
        match node_path {
            [] => self.index_nodes().await,
            _ => Ok(Vec::new()),
        }
    }

    async fn execute(&self, script: &str, _database: Option<&str>) -> Result<QueryResult> {
        if script.trim().is_empty() {
            return Ok(QueryResult::new(Vec::new(), Vec::new(), 0));
        }
        let (method, path, body) = Self::parse(script);
        let started = Instant::now();
        let value = self.request(method, &path, body).await?;
        let elapsed = started.elapsed().as_millis();
        let (columns, rows) = Self::tabulate(value);
        Ok(QueryResult::new(columns, rows, elapsed))
    }

    async fn close(&self) {
        let _ = &self.http;
    }
}
