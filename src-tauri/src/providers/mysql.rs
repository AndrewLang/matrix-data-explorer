use std::time::{Duration, Instant};

use async_trait::async_trait;
use chrono::{DateTime, NaiveDate, NaiveDateTime, Utc};
use serde_json::Value;
use sqlx::mysql::{MySqlConnectOptions, MySqlPool, MySqlPoolOptions, MySqlRow, MySqlSslMode};
use sqlx::{Column, Row, TypeInfo};

use crate::core::data_source::ConnectionConfig;
use crate::core::field::{FieldDef, FieldOption};
use crate::core::query::{Column as ResultColumn, QueryResult};
use crate::core::tree::{TreeNode, TreeNodeKind};
use crate::error::Result;
use crate::providers::cell::Cell;
use crate::providers::config::ConnectionParams;
use crate::providers::{DataSourceConnection, DataSourceProvider};

pub struct MySqlProvider;

impl MySqlProvider {
    pub fn new() -> Self {
        Self
    }

    fn connect_options(config: &ConnectionConfig) -> MySqlConnectOptions {
        let params = ConnectionParams::new(config);
        let mut options = MySqlConnectOptions::new()
            .host(&params.text_or("host", "localhost"))
            .port(params.integer_or("port", 3306) as u16)
            .username(&params.text_or("username", "root"))
            .ssl_mode(Self::ssl_mode(&params.text_or("sslmode", "prefer")));
        if let Some(database) = params.text("database") {
            options = options.database(&database);
        }
        if let Some(password) = params.text("password") {
            options = options.password(&password);
        }
        options
    }

    fn ssl_mode(value: &str) -> MySqlSslMode {
        match value {
            "disable" => MySqlSslMode::Disabled,
            "require" => MySqlSslMode::Required,
            "verify-ca" => MySqlSslMode::VerifyCa,
            "verify-full" => MySqlSslMode::VerifyIdentity,
            _ => MySqlSslMode::Preferred,
        }
    }

    async fn pool(config: &ConnectionConfig) -> Result<MySqlPool> {
        let params = ConnectionParams::new(config);
        let timeout = params.integer_or("connectTimeout", 10).max(1) as u64;
        let pool = MySqlPoolOptions::new()
            .max_connections(5)
            .acquire_timeout(Duration::from_secs(timeout))
            .connect_with(Self::connect_options(config))
            .await?;
        Ok(pool)
    }
}

#[async_trait]
impl DataSourceProvider for MySqlProvider {
    fn kind(&self) -> &str {
        "mysql"
    }

    fn display_name(&self) -> &str {
        "MySQL / MariaDB"
    }

    fn icon(&self) -> &str {
        "mysql"
    }

    fn connection_schema(&self) -> Vec<FieldDef> {
        vec![
            FieldDef::text("host", "Host")
                .in_group("Connection")
                .required()
                .with_default(Value::String("localhost".to_owned())),
            FieldDef::number("port", "Port")
                .in_group("Connection")
                .with_default(Value::from(3306)),
            FieldDef::text("database", "Database")
                .in_group("Connection")
                .required(),
            FieldDef::text("username", "Username")
                .in_group("Connection")
                .required(),
            FieldDef::password("password", "Password").in_group("Connection"),
            FieldDef::select(
                "sslmode",
                "SSL",
                vec![
                    FieldOption {
                        label: "Disable".to_owned(),
                        value: "disable".to_owned(),
                    },
                    FieldOption {
                        label: "Prefer".to_owned(),
                        value: "prefer".to_owned(),
                    },
                    FieldOption {
                        label: "Require".to_owned(),
                        value: "require".to_owned(),
                    },
                ],
            )
            .in_group("Connection")
            .with_default(Value::String("prefer".to_owned())),
            FieldDef::number("connectTimeout", "Connection timeout (s)")
                .in_group("Additional Options")
                .with_default(Value::from(10)),
        ]
    }

    async fn connect(&self, config: &ConnectionConfig) -> Result<Box<dyn DataSourceConnection>> {
        let pool = Self::pool(config).await?;
        Ok(Box::new(MySqlConnection::new(pool)))
    }

    async fn test_connection(&self, config: &ConnectionConfig) -> Result<()> {
        let pool = Self::pool(config).await?;
        sqlx::query("SELECT 1").execute(&pool).await?;
        pool.close().await;
        Ok(())
    }
}

impl Default for MySqlProvider {
    fn default() -> Self {
        Self::new()
    }
}

pub struct MySqlConnection {
    pool: MySqlPool,
}

impl MySqlConnection {
    fn new(pool: MySqlPool) -> Self {
        Self { pool }
    }

    async fn tables(&self) -> Result<Vec<TreeNode>> {
        let rows = sqlx::query(
            "SELECT table_name, table_type FROM information_schema.tables \
             WHERE table_schema = DATABASE() ORDER BY table_name",
        )
        .fetch_all(&self.pool)
        .await?;
        let mut nodes = Vec::new();
        for row in rows {
            let name: String = row.try_get(0)?;
            let table_type: String = row.try_get(1)?;
            let kind = if table_type == "VIEW" {
                TreeNodeKind::View
            } else {
                TreeNodeKind::Table
            };
            nodes.push(TreeNode::leaf(&name, kind, &name));
        }
        Ok(nodes)
    }

    fn decode(row: &MySqlRow, index: usize) -> Value {
        let type_name = row.columns()[index].type_info().name();
        match type_name {
            "TINYINT" | "SMALLINT" | "MEDIUMINT" | "INT" | "INTEGER" | "BIGINT" => {
                Cell::integer(row.try_get::<Option<i64>, _>(index).ok().flatten())
            }
            "TINYINT UNSIGNED"
            | "SMALLINT UNSIGNED"
            | "MEDIUMINT UNSIGNED"
            | "INT UNSIGNED"
            | "BIGINT UNSIGNED" => row
                .try_get::<Option<u64>, _>(index)
                .ok()
                .flatten()
                .map(Value::from)
                .unwrap_or(Value::Null),
            "FLOAT" => Cell::float(
                row.try_get::<Option<f32>, _>(index)
                    .ok()
                    .flatten()
                    .map(f64::from),
            ),
            "DOUBLE" => Cell::float(row.try_get::<Option<f64>, _>(index).ok().flatten()),
            "DECIMAL" => Cell::text(
                row.try_get::<Option<bigdecimal::BigDecimal>, _>(index)
                    .ok()
                    .flatten()
                    .map(|value| value.to_string()),
            ),
            "JSON" => Cell::json(row.try_get::<Option<Value>, _>(index).ok().flatten()),
            "DATE" => Cell::text(
                row.try_get::<Option<NaiveDate>, _>(index)
                    .ok()
                    .flatten()
                    .map(|value| value.to_string()),
            ),
            "DATETIME" => Cell::text(
                row.try_get::<Option<NaiveDateTime>, _>(index)
                    .ok()
                    .flatten()
                    .map(|value| value.to_string()),
            ),
            "TIMESTAMP" => Cell::text(
                row.try_get::<Option<DateTime<Utc>>, _>(index)
                    .ok()
                    .flatten()
                    .map(|value| value.to_rfc3339()),
            ),
            "BLOB" | "TINYBLOB" | "MEDIUMBLOB" | "LONGBLOB" | "BINARY" | "VARBINARY" => {
                Cell::bytes(row.try_get::<Option<Vec<u8>>, _>(index).ok().flatten())
            }
            _ => Cell::display(row.try_get::<Option<String>, _>(index).ok().flatten()),
        }
    }
}

#[async_trait]
impl DataSourceConnection for MySqlConnection {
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
