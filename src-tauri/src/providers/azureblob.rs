use std::time::Instant;

use async_trait::async_trait;
use base64::engine::general_purpose::STANDARD;
use base64::Engine as _;
use chrono::Utc;
use hmac::{Hmac, Mac};
use reqwest::Client as HttpClient;
use serde::Deserialize;
use serde_json::Value;
use sha2::Sha256;

use crate::core::data_source::ConnectionConfig;
use crate::core::field::FieldDef;
use crate::core::query::{Column as ResultColumn, QueryResult};
use crate::core::tree::{TreeNode, TreeNodeKind};
use crate::error::{Error, Result};
use crate::providers::config::ConnectionParams;
use crate::providers::{DataSourceConnection, DataSourceProvider};

type HmacSha256 = Hmac<Sha256>;

const API_VERSION: &str = "2021-08-06";
const DATE_FORMAT: &str = "%a, %d %b %Y %H:%M:%S GMT";

#[derive(Deserialize)]
struct ContainerList {
    #[serde(rename = "Containers")]
    containers: Option<ContainerSet>,
}

#[derive(Deserialize)]
struct ContainerSet {
    #[serde(rename = "Container", default)]
    container: Vec<ContainerEntry>,
}

#[derive(Deserialize)]
struct ContainerEntry {
    #[serde(rename = "Name")]
    name: String,
}

#[derive(Deserialize)]
struct BlobList {
    #[serde(rename = "Blobs")]
    blobs: Option<BlobSet>,
}

#[derive(Deserialize)]
struct BlobSet {
    #[serde(rename = "Blob", default)]
    blob: Vec<BlobEntry>,
}

#[derive(Deserialize)]
struct BlobEntry {
    #[serde(rename = "Name")]
    name: String,
    #[serde(rename = "Properties")]
    properties: BlobProperties,
}

#[derive(Deserialize)]
struct BlobProperties {
    #[serde(rename = "Content-Length")]
    content_length: Option<String>,
    #[serde(rename = "Last-Modified")]
    last_modified: Option<String>,
    #[serde(rename = "Content-Type")]
    content_type: Option<String>,
}

pub struct AzureBlobProvider;

impl AzureBlobProvider {
    pub fn new() -> Self {
        Self
    }

    fn build_connection(config: &ConnectionConfig) -> AzureBlobConnection {
        let params = ConnectionParams::new(config);
        let account = params.text_or("account", "");
        let account_key = params.text_or("accountKey", "");
        let suffix = params.text_or("endpointSuffix", "core.windows.net");
        AzureBlobConnection::new(HttpClient::new(), account, account_key, suffix)
    }
}

#[async_trait]
impl DataSourceProvider for AzureBlobProvider {
    fn kind(&self) -> &str {
        "azureblob"
    }

    fn display_name(&self) -> &str {
        "Azure Blob Storage"
    }

    fn icon(&self) -> &str {
        "azureblob"
    }

    fn connection_schema(&self) -> Vec<FieldDef> {
        vec![
            FieldDef::text("account", "Account Name")
                .in_group("Connection")
                .required(),
            FieldDef::password("accountKey", "Account Key")
                .in_group("Connection")
                .required(),
            FieldDef::text("endpointSuffix", "Endpoint Suffix")
                .in_group("Connection")
                .with_default(Value::String("core.windows.net".to_owned())),
        ]
    }

    async fn connect(&self, config: &ConnectionConfig) -> Result<Box<dyn DataSourceConnection>> {
        Ok(Box::new(Self::build_connection(config)))
    }

    async fn test_connection(&self, config: &ConnectionConfig) -> Result<()> {
        Self::build_connection(config).container_nodes().await?;
        Ok(())
    }
}

impl Default for AzureBlobProvider {
    fn default() -> Self {
        Self::new()
    }
}

pub struct AzureBlobConnection {
    http: HttpClient,
    account: String,
    account_key: String,
    suffix: String,
}

impl AzureBlobConnection {
    fn new(http: HttpClient, account: String, account_key: String, suffix: String) -> Self {
        Self {
            http,
            account,
            account_key,
            suffix,
        }
    }

    fn split_target(target: &str) -> (String, String) {
        match target.split_once('/') {
            Some((container, rest)) => (container.to_owned(), rest.to_owned()),
            None => (target.to_owned(), String::new()),
        }
    }

    fn authorization(&self, resource: &str, query: &[(&str, &str)], date: &str) -> Result<String> {
        let canonical_headers = format!("x-ms-date:{date}\nx-ms-version:{API_VERSION}\n");
        let mut canonical_resource = format!("/{}{}", self.account, resource);
        for (key, value) in query {
            canonical_resource.push('\n');
            canonical_resource.push_str(key);
            canonical_resource.push(':');
            canonical_resource.push_str(value);
        }
        let string_to_sign =
            format!("GET\n\n\n\n\n\n\n\n\n\n\n\n{canonical_headers}{canonical_resource}");
        let key = STANDARD
            .decode(&self.account_key)
            .map_err(|error| Error::message(error.to_string()))?;
        let mut mac =
            HmacSha256::new_from_slice(&key).map_err(|error| Error::message(error.to_string()))?;
        mac.update(string_to_sign.as_bytes());
        let signature = STANDARD.encode(mac.finalize().into_bytes());
        Ok(format!("SharedKey {}:{signature}", self.account))
    }

    async fn get(&self, resource: &str, query: &[(&str, &str)]) -> Result<String> {
        let date = Utc::now().format(DATE_FORMAT).to_string();
        let mut url = format!("https://{}.blob.{}{}", self.account, self.suffix, resource);
        if !query.is_empty() {
            let pairs: Vec<String> = query
                .iter()
                .map(|(key, value)| format!("{key}={value}"))
                .collect();
            url.push('?');
            url.push_str(&pairs.join("&"));
        }
        let authorization = self.authorization(resource, query, &date)?;
        let response = self
            .http
            .get(&url)
            .header("x-ms-date", &date)
            .header("x-ms-version", API_VERSION)
            .header("Authorization", authorization)
            .send()
            .await?;
        let status = response.status();
        let body = response.text().await?;
        if !status.is_success() {
            return Err(Error::message(format!("azure blob error {status}: {body}")));
        }
        Ok(body)
    }

    async fn container_nodes(&self) -> Result<Vec<TreeNode>> {
        let body = self.get("/", &[("comp", "list")]).await?;
        let parsed: ContainerList =
            quick_xml::de::from_str(&body).map_err(|error| Error::message(error.to_string()))?;
        Ok(parsed
            .containers
            .map(|set| set.container)
            .unwrap_or_default()
            .into_iter()
            .map(|entry| TreeNode::branch(&entry.name, TreeNodeKind::Folder, &entry.name))
            .collect())
    }

    async fn blob_entries(&self, container: &str) -> Result<Vec<BlobEntry>> {
        let resource = format!("/{container}");
        let body = self
            .get(&resource, &[("comp", "list"), ("restype", "container")])
            .await?;
        let parsed: BlobList =
            quick_xml::de::from_str(&body).map_err(|error| Error::message(error.to_string()))?;
        Ok(parsed.blobs.map(|set| set.blob).unwrap_or_default())
    }

    async fn blob_nodes(&self, container: &str) -> Result<Vec<TreeNode>> {
        let entries = self.blob_entries(container).await?;
        Ok(entries
            .into_iter()
            .map(|entry| {
                let id = format!("{container}/{}", entry.name);
                TreeNode::leaf(&id, TreeNodeKind::File, &entry.name)
            })
            .collect())
    }

    async fn container_rows(&self) -> Result<QueryResult> {
        let started = Instant::now();
        let nodes = self.container_nodes().await?;
        let columns = vec![ResultColumn {
            name: "name".to_owned(),
            data_type: "text".to_owned(),
        }];
        let rows = nodes
            .into_iter()
            .map(|node| vec![Value::String(node.label)])
            .collect();
        Ok(QueryResult::new(
            columns,
            rows,
            started.elapsed().as_millis(),
        ))
    }

    async fn blob_rows(&self, container: &str) -> Result<QueryResult> {
        let started = Instant::now();
        let entries = self.blob_entries(container).await?;
        let columns = vec![
            ResultColumn {
                name: "name".to_owned(),
                data_type: "text".to_owned(),
            },
            ResultColumn {
                name: "size".to_owned(),
                data_type: "bigint".to_owned(),
            },
            ResultColumn {
                name: "modified".to_owned(),
                data_type: "timestamp".to_owned(),
            },
            ResultColumn {
                name: "contentType".to_owned(),
                data_type: "text".to_owned(),
            },
        ];
        let rows = entries
            .into_iter()
            .map(|entry| {
                vec![
                    Value::String(entry.name),
                    Self::optional(entry.properties.content_length),
                    Self::optional(entry.properties.last_modified),
                    Self::optional(entry.properties.content_type),
                ]
            })
            .collect();
        Ok(QueryResult::new(
            columns,
            rows,
            started.elapsed().as_millis(),
        ))
    }

    async fn blob_content(&self, target: &str) -> Result<QueryResult> {
        let started = Instant::now();
        let (container, blob) = Self::split_target(target);
        let resource = format!("/{container}/{blob}");
        let body = self.get(&resource, &[]).await?;
        let columns = vec![ResultColumn {
            name: "content".to_owned(),
            data_type: "text".to_owned(),
        }];
        let rows = body
            .lines()
            .map(|line| vec![Value::String(line.to_owned())])
            .collect();
        Ok(QueryResult::new(
            columns,
            rows,
            started.elapsed().as_millis(),
        ))
    }

    fn optional(value: Option<String>) -> Value {
        value.map(Value::String).unwrap_or(Value::Null)
    }
}

#[async_trait]
impl DataSourceConnection for AzureBlobConnection {
    async fn tree(&self, node_path: &[String]) -> Result<Vec<TreeNode>> {
        match node_path {
            [] => self.container_nodes().await,
            [container] => self.blob_nodes(container).await,
            _ => Ok(Vec::new()),
        }
    }

    async fn execute(&self, script: &str, _database: Option<&str>) -> Result<QueryResult> {
        let tokens: Vec<&str> = script.split_whitespace().collect();
        match tokens.as_slice() {
            [] | ["containers"] => self.container_rows().await,
            ["ls", container] => self.blob_rows(container).await,
            ["get", target] => self.blob_content(target).await,
            _ => Err(Error::message(
                "supported commands: containers, ls <container>, get <container>/<blob>",
            )),
        }
    }

    async fn close(&self) {
        let _ = &self.http;
    }
}
