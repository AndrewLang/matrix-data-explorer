use std::time::Instant;

use async_trait::async_trait;
use chrono::Utc;
use hmac::{Hmac, Mac};
use percent_encoding::{utf8_percent_encode, AsciiSet, NON_ALPHANUMERIC};
use reqwest::Client as HttpClient;
use serde::Deserialize;
use serde_json::Value;
use sha2::{Digest, Sha256};

use crate::core::data_source::ConnectionConfig;
use crate::core::field::FieldDef;
use crate::core::query::{Column as ResultColumn, QueryResult};
use crate::core::tree::{TreeNode, TreeNodeKind};
use crate::error::{Error, Result};
use crate::providers::config::ConnectionParams;
use crate::providers::{DataSourceConnection, DataSourceProvider};

type HmacSha256 = Hmac<Sha256>;

const AMZ_DATE_FORMAT: &str = "%Y%m%dT%H%M%SZ";
const STAMP_FORMAT: &str = "%Y%m%d";
const EMPTY_PAYLOAD_HASH: &str =
    "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";
const SIGNED_HEADERS: &str = "host;x-amz-content-sha256;x-amz-date";

const QUERY_ENCODE: &AsciiSet = &NON_ALPHANUMERIC
    .remove(b'-')
    .remove(b'_')
    .remove(b'.')
    .remove(b'~');
const PATH_ENCODE: &AsciiSet = &NON_ALPHANUMERIC
    .remove(b'-')
    .remove(b'_')
    .remove(b'.')
    .remove(b'~')
    .remove(b'/');

#[derive(Deserialize)]
struct BucketListResult {
    #[serde(rename = "Buckets")]
    buckets: Option<BucketSet>,
}

#[derive(Deserialize)]
struct BucketSet {
    #[serde(rename = "Bucket", default)]
    bucket: Vec<BucketEntry>,
}

#[derive(Deserialize)]
struct BucketEntry {
    #[serde(rename = "Name")]
    name: String,
    #[serde(rename = "CreationDate")]
    creation_date: Option<String>,
}

#[derive(Deserialize)]
struct ObjectListResult {
    #[serde(rename = "Contents", default)]
    contents: Vec<ObjectEntry>,
}

#[derive(Deserialize)]
struct ObjectEntry {
    #[serde(rename = "Key")]
    key: String,
    #[serde(rename = "Size")]
    size: Option<i64>,
    #[serde(rename = "LastModified")]
    last_modified: Option<String>,
}

pub struct S3Provider;

impl S3Provider {
    pub fn new() -> Self {
        Self
    }

    fn build_connection(config: &ConnectionConfig) -> S3Connection {
        let params = ConnectionParams::new(config);
        let region = params.text_or("region", "us-east-1");
        let access_key = params.text_or("accessKey", "");
        let secret_key = params.text_or("secretKey", "");
        let base = params
            .text("endpoint")
            .map(|endpoint| endpoint.trim_end_matches('/').to_owned())
            .unwrap_or_else(|| format!("https://s3.{region}.amazonaws.com"));
        let host = base
            .split_once("://")
            .map(|(_, rest)| rest.to_owned())
            .unwrap_or_else(|| base.clone());
        S3Connection::new(HttpClient::new(), base, host, region, access_key, secret_key)
    }
}

#[async_trait]
impl DataSourceProvider for S3Provider {
    fn kind(&self) -> &str {
        "s3"
    }

    fn display_name(&self) -> &str {
        "Amazon S3"
    }

    fn icon(&self) -> &str {
        "s3"
    }

    fn connection_schema(&self) -> Vec<FieldDef> {
        vec![
            FieldDef::text("region", "Region")
                .in_group("Connection")
                .required()
                .with_default(Value::String("us-east-1".to_owned())),
            FieldDef::text("accessKey", "Access Key ID")
                .in_group("Connection")
                .required(),
            FieldDef::password("secretKey", "Secret Access Key")
                .in_group("Connection")
                .required(),
            FieldDef::text("endpoint", "Endpoint URL")
                .in_group("Connection")
                .with_helper("Optional. Set for S3-compatible services such as MinIO.")
                .with_placeholder("https://s3.example.com"),
        ]
    }

    async fn connect(&self, config: &ConnectionConfig) -> Result<Box<dyn DataSourceConnection>> {
        Ok(Box::new(Self::build_connection(config)))
    }

    async fn test_connection(&self, config: &ConnectionConfig) -> Result<()> {
        Self::build_connection(config).bucket_entries().await?;
        Ok(())
    }
}

impl Default for S3Provider {
    fn default() -> Self {
        Self::new()
    }
}

pub struct S3Connection {
    http: HttpClient,
    base: String,
    host: String,
    region: String,
    access_key: String,
    secret_key: String,
}

impl S3Connection {
    fn new(
        http: HttpClient,
        base: String,
        host: String,
        region: String,
        access_key: String,
        secret_key: String,
    ) -> Self {
        Self {
            http,
            base,
            host,
            region,
            access_key,
            secret_key,
        }
    }

    fn split_target(target: &str) -> (String, String) {
        match target.split_once('/') {
            Some((bucket, rest)) => (bucket.to_owned(), rest.to_owned()),
            None => (target.to_owned(), String::new()),
        }
    }

    fn hex(bytes: &[u8]) -> String {
        let mut text = String::with_capacity(bytes.len() * 2);
        for byte in bytes {
            text.push_str(&format!("{byte:02x}"));
        }
        text
    }

    fn sha256_hex(data: &[u8]) -> String {
        Self::hex(&Sha256::digest(data))
    }

    fn sign(key: &[u8], data: &[u8]) -> Vec<u8> {
        let mut mac = HmacSha256::new_from_slice(key).expect("hmac accepts any key length");
        mac.update(data);
        mac.finalize().into_bytes().to_vec()
    }

    fn signing_key(&self, stamp: &str) -> Vec<u8> {
        let initial = format!("AWS4{}", self.secret_key);
        let date = Self::sign(initial.as_bytes(), stamp.as_bytes());
        let region = Self::sign(&date, self.region.as_bytes());
        let service = Self::sign(&region, b"s3");
        Self::sign(&service, b"aws4_request")
    }

    fn authorization(
        &self,
        canonical_uri: &str,
        canonical_query: &str,
        amz_date: &str,
        stamp: &str,
    ) -> String {
        let canonical_headers = format!(
            "host:{}\nx-amz-content-sha256:{}\nx-amz-date:{}\n",
            self.host, EMPTY_PAYLOAD_HASH, amz_date
        );
        let canonical_request = format!(
            "GET\n{canonical_uri}\n{canonical_query}\n{canonical_headers}\n{SIGNED_HEADERS}\n{EMPTY_PAYLOAD_HASH}"
        );
        let scope = format!("{stamp}/{}/s3/aws4_request", self.region);
        let string_to_sign = format!(
            "AWS4-HMAC-SHA256\n{amz_date}\n{scope}\n{}",
            Self::sha256_hex(canonical_request.as_bytes())
        );
        let signature = Self::hex(&Self::sign(
            &self.signing_key(stamp),
            string_to_sign.as_bytes(),
        ));
        format!(
            "AWS4-HMAC-SHA256 Credential={}/{scope}, SignedHeaders={SIGNED_HEADERS}, Signature={signature}",
            self.access_key
        )
    }

    async fn get(&self, canonical_uri: &str, query: &[(&str, &str)]) -> Result<String> {
        let now = Utc::now();
        let amz_date = now.format(AMZ_DATE_FORMAT).to_string();
        let stamp = now.format(STAMP_FORMAT).to_string();
        let canonical_query = query
            .iter()
            .map(|(key, value)| {
                format!(
                    "{}={}",
                    utf8_percent_encode(key, QUERY_ENCODE),
                    utf8_percent_encode(value, QUERY_ENCODE)
                )
            })
            .collect::<Vec<_>>()
            .join("&");
        let authorization = self.authorization(canonical_uri, &canonical_query, &amz_date, &stamp);
        let mut url = format!("{}{}", self.base, canonical_uri);
        if !canonical_query.is_empty() {
            url.push('?');
            url.push_str(&canonical_query);
        }
        let response = self
            .http
            .get(&url)
            .header("x-amz-date", &amz_date)
            .header("x-amz-content-sha256", EMPTY_PAYLOAD_HASH)
            .header("Authorization", authorization)
            .send()
            .await?;
        let status = response.status();
        let body = response.text().await?;
        if !status.is_success() {
            return Err(Error::message(format!("s3 error {status}: {body}")));
        }
        Ok(body)
    }

    async fn bucket_entries(&self) -> Result<Vec<BucketEntry>> {
        let body = self.get("/", &[]).await?;
        let parsed: BucketListResult =
            quick_xml::de::from_str(&body).map_err(|error| Error::message(error.to_string()))?;
        Ok(parsed.buckets.map(|set| set.bucket).unwrap_or_default())
    }

    async fn object_entries(&self, target: &str) -> Result<Vec<ObjectEntry>> {
        let (bucket, prefix) = Self::split_target(target);
        let canonical_uri = format!("/{}", utf8_percent_encode(&bucket, PATH_ENCODE));
        let mut query: Vec<(&str, &str)> = vec![("list-type", "2")];
        if !prefix.is_empty() {
            query.push(("prefix", &prefix));
        }
        query.sort_by(|left, right| left.0.cmp(right.0));
        let body = self.get(&canonical_uri, &query).await?;
        let parsed: ObjectListResult =
            quick_xml::de::from_str(&body).map_err(|error| Error::message(error.to_string()))?;
        Ok(parsed.contents)
    }

    async fn bucket_nodes(&self) -> Result<Vec<TreeNode>> {
        let entries = self.bucket_entries().await?;
        Ok(entries
            .into_iter()
            .map(|entry| TreeNode::branch(&entry.name, TreeNodeKind::Folder, &entry.name))
            .collect())
    }

    async fn object_nodes(&self, bucket: &str) -> Result<Vec<TreeNode>> {
        let entries = self.object_entries(bucket).await?;
        let (name, _) = Self::split_target(bucket);
        Ok(entries
            .into_iter()
            .map(|entry| {
                let id = format!("{name}/{}", entry.key);
                TreeNode::leaf(&id, TreeNodeKind::File, &entry.key)
            })
            .collect())
    }

    async fn bucket_rows(&self) -> Result<QueryResult> {
        let started = Instant::now();
        let entries = self.bucket_entries().await?;
        let columns = vec![
            ResultColumn {
                name: "name".to_owned(),
                data_type: "text".to_owned(),
            },
            ResultColumn {
                name: "created".to_owned(),
                data_type: "timestamp".to_owned(),
            },
        ];
        let rows = entries
            .into_iter()
            .map(|entry| {
                vec![
                    Value::String(entry.name),
                    entry.creation_date.map(Value::String).unwrap_or(Value::Null),
                ]
            })
            .collect();
        Ok(QueryResult::new(
            columns,
            rows,
            started.elapsed().as_millis(),
        ))
    }

    async fn object_rows(&self, target: &str) -> Result<QueryResult> {
        let started = Instant::now();
        let entries = self.object_entries(target).await?;
        let columns = vec![
            ResultColumn {
                name: "key".to_owned(),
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
        ];
        let rows = entries
            .into_iter()
            .map(|entry| {
                vec![
                    Value::String(entry.key),
                    entry.size.map(Value::from).unwrap_or(Value::Null),
                    entry.last_modified.map(Value::String).unwrap_or(Value::Null),
                ]
            })
            .collect();
        Ok(QueryResult::new(
            columns,
            rows,
            started.elapsed().as_millis(),
        ))
    }

    async fn object_content(&self, target: &str) -> Result<QueryResult> {
        let started = Instant::now();
        let (bucket, key) = Self::split_target(target);
        let canonical_uri = format!(
            "/{}/{}",
            utf8_percent_encode(&bucket, PATH_ENCODE),
            utf8_percent_encode(&key, PATH_ENCODE)
        );
        let body = self.get(&canonical_uri, &[]).await?;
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
}

#[async_trait]
impl DataSourceConnection for S3Connection {
    async fn tree(&self, node_path: &[String]) -> Result<Vec<TreeNode>> {
        match node_path {
            [] => self.bucket_nodes().await,
            [bucket] => self.object_nodes(bucket).await,
            _ => Ok(Vec::new()),
        }
    }

    async fn execute(&self, script: &str, _database: Option<&str>) -> Result<QueryResult> {
        let tokens: Vec<&str> = script.split_whitespace().collect();
        match tokens.as_slice() {
            [] | ["buckets"] | ["ls"] => self.bucket_rows().await,
            ["ls", target] => self.object_rows(target).await,
            ["get", target] => self.object_content(target).await,
            _ => Err(Error::message(
                "supported commands: buckets, ls <bucket>[/prefix], get <bucket>/<key>",
            )),
        }
    }

    async fn close(&self) {
        let _ = &self.http;
    }
}
