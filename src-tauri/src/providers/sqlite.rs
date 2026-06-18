use std::time::{Duration, Instant};

use async_trait::async_trait;
use serde_json::Value;
use sqlx::sqlite::{SqliteConnectOptions, SqlitePool, SqlitePoolOptions, SqliteRow};
use sqlx::{Column, Row, TypeInfo};

use crate::core::data_source::ConnectionConfig;
use crate::core::field::FieldDef;
use crate::core::query::{Column as ResultColumn, QueryResult};
use crate::core::tree::{TreeNode, TreeNodeKind};
use crate::error::{Error, Result};
use crate::providers::cell::Cell;
use crate::providers::config::ConnectionParams;
use crate::providers::{DataSourceConnection, DataSourceProvider};

pub struct SqliteProvider;

impl SqliteProvider {
    pub fn new() -> Self {
        Self
    }

    fn connect_options(config: &ConnectionConfig) -> Result<SqliteConnectOptions> {
        let params = ConnectionParams::new(config);
        let path = params
            .text("path")
            .ok_or_else(|| Error::message("a database file path is required"))?;
        let options = SqliteConnectOptions::new()
            .filename(path)
            .read_only(params.flag("readOnly"))
            .create_if_missing(false);
        Ok(options)
    }

    async fn pool(config: &ConnectionConfig) -> Result<SqlitePool> {
        let pool = SqlitePoolOptions::new()
            .max_connections(1)
            .acquire_timeout(Duration::from_secs(10))
            .connect_with(Self::connect_options(config)?)
            .await?;
        Ok(pool)
    }
}

#[async_trait]
impl DataSourceProvider for SqliteProvider {
    fn kind(&self) -> &str {
        "sqlite"
    }

    fn display_name(&self) -> &str {
        "SQLite"
    }

    fn icon(&self) -> &str {
        "sqlite"
    }

    fn connection_schema(&self) -> Vec<FieldDef> {
        vec![
            FieldDef::text("path", "Database file")
                .in_group("Connection")
                .required()
                .with_placeholder("/path/to/database.sqlite"),
            FieldDef::checkbox("readOnly", "Open read-only").in_group("Additional Options"),
        ]
    }

    async fn connect(&self, config: &ConnectionConfig) -> Result<Box<dyn DataSourceConnection>> {
        let pool = Self::pool(config).await?;
        Ok(Box::new(SqliteConnection::new(pool)))
    }

    async fn test_connection(&self, config: &ConnectionConfig) -> Result<()> {
        let pool = Self::pool(config).await?;
        sqlx::query("SELECT 1").execute(&pool).await?;
        pool.close().await;
        Ok(())
    }
}

impl Default for SqliteProvider {
    fn default() -> Self {
        Self::new()
    }
}

pub struct SqliteConnection {
    pool: SqlitePool,
}

impl SqliteConnection {
    fn new(pool: SqlitePool) -> Self {
        Self { pool }
    }

    async fn tables(&self) -> Result<Vec<TreeNode>> {
        let rows = sqlx::query(
            "SELECT name, type FROM sqlite_master \
             WHERE type IN ('table', 'view') AND name NOT LIKE 'sqlite_%' ORDER BY name",
        )
        .fetch_all(&self.pool)
        .await?;
        let mut nodes = Vec::new();
        for row in rows {
            let name: String = row.try_get(0)?;
            let object_type: String = row.try_get(1)?;
            let kind = if object_type == "view" {
                TreeNodeKind::View
            } else {
                TreeNodeKind::Table
            };
            nodes.push(TreeNode::leaf(&name, kind, &name));
        }
        Ok(nodes)
    }

    fn decode(row: &SqliteRow, index: usize) -> Value {
        let type_name = row.columns()[index].type_info().name().to_uppercase();
        match type_name.as_str() {
            "INTEGER" | "INT" | "BIGINT" => {
                Cell::integer(row.try_get::<Option<i64>, _>(index).ok().flatten())
            }
            "REAL" | "DOUBLE" | "FLOAT" => {
                Cell::float(row.try_get::<Option<f64>, _>(index).ok().flatten())
            }
            "BOOLEAN" => Cell::boolean(row.try_get::<Option<bool>, _>(index).ok().flatten()),
            "BLOB" => Cell::bytes(row.try_get::<Option<Vec<u8>>, _>(index).ok().flatten()),
            "TEXT" | "VARCHAR" | "DATETIME" | "DATE" => {
                Cell::text(row.try_get::<Option<String>, _>(index).ok().flatten())
            }
            _ => Self::decode_dynamic(row, index),
        }
    }

    fn decode_dynamic(row: &SqliteRow, index: usize) -> Value {
        if let Some(text) = row.try_get::<Option<String>, _>(index).ok().flatten() {
            return Value::String(text);
        }
        if let Some(number) = row.try_get::<Option<i64>, _>(index).ok().flatten() {
            return Value::from(number);
        }
        if let Some(number) = row.try_get::<Option<f64>, _>(index).ok().flatten() {
            return Value::from(number);
        }
        Cell::bytes(row.try_get::<Option<Vec<u8>>, _>(index).ok().flatten())
    }
}

#[async_trait]
impl DataSourceConnection for SqliteConnection {
    async fn tree(&self, node_path: &[String]) -> Result<Vec<TreeNode>> {
        match node_path {
            [] => self.tables().await,
            _ => Ok(Vec::new()),
        }
    }

    async fn execute(&self, script: &str, _database: Option<&str>) -> Result<QueryResult> {
        let started = Instant::now();
        let rows = sqlx::query(script).fetch_all(&self.pool).await?;
        let elapsed = started.elapsed().as_millis();
        let columns = rows
            .first()
            .map(|row| {
                row.columns()
                    .iter()
                    .map(|column| ResultColumn {
                        name: column.name().to_owned(),
                        data_type: column.type_info().name().to_owned(),
                    })
                    .collect::<Vec<_>>()
            })
            .unwrap_or_default();
        let mut data = Vec::with_capacity(rows.len());
        for row in &rows {
            let mut record = Vec::with_capacity(columns.len());
            for index in 0..columns.len() {
                record.push(Self::decode(row, index));
            }
            data.push(record);
        }
        Ok(QueryResult::new(columns, data, elapsed))
    }

    async fn close(&self) {
        self.pool.close().await;
    }
}
