use std::collections::HashMap;
use std::time::{Duration, Instant};

use async_trait::async_trait;
use chrono::{DateTime, NaiveDate, NaiveDateTime, NaiveTime, Utc};
use serde_json::Value;
use sqlx::postgres::{PgConnectOptions, PgPool, PgPoolOptions, PgRow, PgSslMode};
use sqlx::{Column, Row, TypeInfo};
use tokio::sync::Mutex;

use crate::core::data_source::ConnectionConfig;
use crate::core::field::{FieldDef, FieldOption};
use crate::core::query::{Column as ResultColumn, QueryResult};
use crate::core::tree::{TreeNode, TreeNodeKind};
use crate::error::Result;
use crate::providers::cell::Cell;
use crate::providers::config::ConnectionParams;
use crate::providers::{DataSourceConnection, DataSourceProvider};

pub struct PostgresProvider;

impl PostgresProvider {
    pub fn new() -> Self {
        Self
    }

    fn connect_options(config: &ConnectionConfig) -> PgConnectOptions {
        let params = ConnectionParams::new(config);
        let mut options = PgConnectOptions::new()
            .host(&params.text_or("host", "localhost"))
            .port(params.integer_or("port", 5432) as u16)
            .username(&params.text_or("username", "postgres"))
            .database(&params.text_or("database", "postgres"))
            .application_name(&params.text_or("applicationName", "Matrix Data Explorer"))
            .ssl_mode(Self::ssl_mode(&params.text_or("sslmode", "prefer")));
        if let Some(password) = params.text("password") {
            options = options.password(&password);
        }
        options
    }

    fn ssl_mode(value: &str) -> PgSslMode {
        match value {
            "disable" => PgSslMode::Disable,
            "require" => PgSslMode::Require,
            "verify-ca" => PgSslMode::VerifyCa,
            "verify-full" => PgSslMode::VerifyFull,
            _ => PgSslMode::Prefer,
        }
    }

    async fn pool(config: &ConnectionConfig) -> Result<PgPool> {
        Self::build_pool(config, None).await
    }

    async fn build_pool(config: &ConnectionConfig, database: Option<&str>) -> Result<PgPool> {
        let params = ConnectionParams::new(config);
        let timeout = params.integer_or("connectTimeout", 10).max(1) as u64;
        let mut options = Self::connect_options(config);
        if let Some(database) = database {
            options = options.database(database);
        }
        let pool = PgPoolOptions::new()
            .max_connections(5)
            .acquire_timeout(Duration::from_secs(timeout))
            .connect_with(options)
            .await?;
        Ok(pool)
    }
}

#[async_trait]
impl DataSourceProvider for PostgresProvider {
    fn kind(&self) -> &str {
        "postgres"
    }

    fn display_name(&self) -> &str {
        "PostgreSQL"
    }

    fn icon(&self) -> &str {
        "postgres"
    }

    fn connection_schema(&self) -> Vec<FieldDef> {
        vec![
            FieldDef::text("host", "Host")
                .in_group("Connection")
                .required()
                .with_default(Value::String("localhost".to_owned())),
            FieldDef::number("port", "Port")
                .in_group("Connection")
                .with_default(Value::from(5432)),
            FieldDef::text("database", "Database")
                .in_group("Connection")
                .with_helper("Leave blank to browse all databases on the host"),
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
                    FieldOption {
                        label: "Verify CA".to_owned(),
                        value: "verify-ca".to_owned(),
                    },
                    FieldOption {
                        label: "Verify Full".to_owned(),
                        value: "verify-full".to_owned(),
                    },
                ],
            )
            .in_group("Connection")
            .with_default(Value::String("prefer".to_owned())),
            FieldDef::number("connectTimeout", "Connection timeout (s)")
                .in_group("Additional Options")
                .with_default(Value::from(10)),
            FieldDef::text("applicationName", "Application name")
                .in_group("Additional Options")
                .with_default(Value::String("Matrix Data Explorer".to_owned())),
        ]
    }

    async fn connect(&self, config: &ConnectionConfig) -> Result<Box<dyn DataSourceConnection>> {
        let pool = Self::pool(config).await?;
        Ok(Box::new(PostgresConnection::new(config.clone(), pool)))
    }

    async fn test_connection(&self, config: &ConnectionConfig) -> Result<()> {
        let pool = Self::pool(config).await?;
        sqlx::query("SELECT 1").execute(&pool).await?;
        pool.close().await;
        Ok(())
    }
}

impl Default for PostgresProvider {
    fn default() -> Self {
        Self::new()
    }
}

pub struct PostgresConnection {
    config: ConnectionConfig,
    default_pool: PgPool,
    pools: Mutex<HashMap<String, PgPool>>,
}

impl PostgresConnection {
    fn new(config: ConnectionConfig, pool: PgPool) -> Self {
        Self {
            config,
            default_pool: pool,
            pools: Mutex::new(HashMap::new()),
        }
    }

    async fn database_pool(&self, database: &str) -> Result<PgPool> {
        {
            let pools = self.pools.lock().await;
            if let Some(pool) = pools.get(database) {
                return Ok(pool.clone());
            }
        }
        let pool = PostgresProvider::build_pool(&self.config, Some(database)).await?;
        self.pools
            .lock()
            .await
            .insert(database.to_owned(), pool.clone());
        Ok(pool)
    }

    async fn databases(&self) -> Result<Vec<TreeNode>> {
        let rows = sqlx::query(
            "SELECT datname FROM pg_database \
             WHERE datistemplate = false AND datallowconn ORDER BY datname",
        )
        .fetch_all(&self.default_pool)
        .await?;
        let mut nodes = Vec::new();
        for row in rows {
            let name: String = row.try_get(0)?;
            nodes.push(TreeNode::branch(&name, TreeNodeKind::Database, &name));
        }
        Ok(nodes)
    }

    async fn schemas(&self, database: &str) -> Result<Vec<TreeNode>> {
        let pool = self.database_pool(database).await?;
        let rows = sqlx::query(
            "SELECT schema_name FROM information_schema.schemata \
             WHERE schema_name NOT IN ('pg_catalog', 'information_schema') \
             AND schema_name NOT LIKE 'pg_%' ORDER BY schema_name",
        )
        .fetch_all(&pool)
        .await?;
        let mut nodes = Vec::new();
        for row in rows {
            let name: String = row.try_get(0)?;
            nodes.push(TreeNode::branch(&name, TreeNodeKind::Schema, &name));
        }
        Ok(nodes)
    }

    async fn tables(&self, database: &str, schema: &str) -> Result<Vec<TreeNode>> {
        let pool = self.database_pool(database).await?;
        let rows = sqlx::query(
            "SELECT table_name, table_type FROM information_schema.tables \
             WHERE table_schema = $1 ORDER BY table_name",
        )
        .bind(schema)
        .fetch_all(&pool)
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
            let id = format!("{schema}.{name}");
            nodes.push(TreeNode::leaf(&id, kind, &name).with_database(database));
        }
        Ok(nodes)
    }

    fn decode(row: &PgRow, index: usize) -> Value {
        let type_name = row.columns()[index].type_info().name();
        match type_name {
            "BOOL" => Cell::boolean(row.try_get::<Option<bool>, _>(index).ok().flatten()),
            "INT2" => Cell::integer(
                row.try_get::<Option<i16>, _>(index)
                    .ok()
                    .flatten()
                    .map(i64::from),
            ),
            "INT4" => Cell::integer(
                row.try_get::<Option<i32>, _>(index)
                    .ok()
                    .flatten()
                    .map(i64::from),
            ),
            "INT8" => Cell::integer(row.try_get::<Option<i64>, _>(index).ok().flatten()),
            "FLOAT4" => Cell::float(
                row.try_get::<Option<f32>, _>(index)
                    .ok()
                    .flatten()
                    .map(f64::from),
            ),
            "FLOAT8" => Cell::float(row.try_get::<Option<f64>, _>(index).ok().flatten()),
            "NUMERIC" => Cell::text(
                row.try_get::<Option<bigdecimal::BigDecimal>, _>(index)
                    .ok()
                    .flatten()
                    .map(|value| value.to_string()),
            ),
            "JSON" | "JSONB" => Cell::json(row.try_get::<Option<Value>, _>(index).ok().flatten()),
            "DATE" => Cell::text(
                row.try_get::<Option<NaiveDate>, _>(index)
                    .ok()
                    .flatten()
                    .map(|value| value.to_string()),
            ),
            "TIME" => Cell::text(
                row.try_get::<Option<NaiveTime>, _>(index)
                    .ok()
                    .flatten()
                    .map(|value| value.to_string()),
            ),
            "TIMESTAMP" => Cell::text(
                row.try_get::<Option<NaiveDateTime>, _>(index)
                    .ok()
                    .flatten()
                    .map(|value| value.to_string()),
            ),
            "TIMESTAMPTZ" => Cell::text(
                row.try_get::<Option<DateTime<Utc>>, _>(index)
                    .ok()
                    .flatten()
                    .map(|value| value.to_rfc3339()),
            ),
            "BYTEA" => Cell::bytes(row.try_get::<Option<Vec<u8>>, _>(index).ok().flatten()),
            _ => Cell::display(row.try_get::<Option<String>, _>(index).ok().flatten()),
        }
    }

    fn quote_qualified(target: &str) -> String {
        target
            .splitn(2, '.')
            .map(|part| format!("\"{}\"", part.replace('"', "\"\"")))
            .collect::<Vec<_>>()
            .join(".")
    }
}

#[async_trait]
impl DataSourceConnection for PostgresConnection {
    async fn tree(&self, node_path: &[String]) -> Result<Vec<TreeNode>> {
        match node_path {
            [] => self.databases().await,
            [database] => self.schemas(database).await,
            [database, schema] => self.tables(database, schema).await,
            _ => Ok(Vec::new()),
        }
    }

    async fn execute(&self, script: &str, database: Option<&str>) -> Result<QueryResult> {
        let pool = match database {
            Some(database) => self.database_pool(database).await?,
            None => self.default_pool.clone(),
        };
        let started = Instant::now();
        let rows = sqlx::query(script).fetch_all(&pool).await?;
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

    async fn preview(&self, target: &str, database: Option<&str>, limit: u32) -> Result<QueryResult> {
        let qualified = Self::quote_qualified(target);
        self.execute(&format!("SELECT * FROM {qualified} LIMIT {limit}"), database)
            .await
    }

    async fn close(&self) {
        self.default_pool.close().await;
        let pools = self.pools.lock().await;
        for pool in pools.values() {
            pool.close().await;
        }
    }
}
