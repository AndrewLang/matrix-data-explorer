use std::time::Instant;

use async_trait::async_trait;
use chrono::{DateTime, NaiveDate, NaiveDateTime, NaiveTime, Utc};
use serde_json::Value;
use tiberius::{AuthMethod, Client, ColumnType, Config, EncryptionLevel, Row};
use tokio::net::TcpStream;
use tokio::sync::Mutex;
use tokio_util::compat::{Compat, TokioAsyncWriteCompatExt};

use crate::core::data_source::ConnectionConfig;
use crate::core::field::{FieldDef, FieldOption};
use crate::core::query::{Column as ResultColumn, QueryResult};
use crate::core::tree::{TreeNode, TreeNodeKind};
use crate::error::Result;
use crate::providers::cell::Cell;
use crate::providers::config::ConnectionParams;
use crate::providers::{DataSourceConnection, DataSourceProvider};

type SqlClient = Client<Compat<TcpStream>>;

pub struct SqlServerProvider;

impl SqlServerProvider {
    pub fn new() -> Self {
        Self
    }

    fn build_config(config: &ConnectionConfig) -> Config {
        let params = ConnectionParams::new(config);
        let mut builder = Config::new();
        builder.host(params.text_or("host", "localhost"));
        builder.port(params.integer_or("port", 1433) as u16);
        if let Some(database) = params.text("database") {
            builder.database(database);
        }
        builder.authentication(AuthMethod::sql_server(
            params.text_or("username", "sa"),
            params.text_or("password", ""),
        ));
        builder.encryption(Self::encryption(&params.text_or("encrypt", "required")));
        if params.flag("trustCertificate") {
            builder.trust_cert();
        }
        builder
    }

    fn encryption(value: &str) -> EncryptionLevel {
        match value {
            "off" => EncryptionLevel::Off,
            "notSupported" => EncryptionLevel::NotSupported,
            _ => EncryptionLevel::Required,
        }
    }

    async fn open(config: &ConnectionConfig) -> Result<SqlClient> {
        let settings = Self::build_config(config);
        let tcp = TcpStream::connect(settings.get_addr()).await?;
        tcp.set_nodelay(true)?;
        let client = Client::connect(settings, tcp.compat_write()).await?;
        Ok(client)
    }
}

#[async_trait]
impl DataSourceProvider for SqlServerProvider {
    fn kind(&self) -> &str {
        "sqlserver"
    }

    fn display_name(&self) -> &str {
        "SQL Server"
    }

    fn icon(&self) -> &str {
        "sqlserver"
    }

    fn connection_schema(&self) -> Vec<FieldDef> {
        vec![
            FieldDef::text("host", "Host")
                .in_group("Connection")
                .required()
                .with_default(Value::String("localhost".to_owned())),
            FieldDef::number("port", "Port")
                .in_group("Connection")
                .with_default(Value::from(1433)),
            FieldDef::text("database", "Database").in_group("Connection"),
            FieldDef::text("username", "Username")
                .in_group("Connection")
                .required(),
            FieldDef::password("password", "Password").in_group("Connection"),
            FieldDef::select(
                "encrypt",
                "Encryption",
                vec![
                    FieldOption {
                        label: "Required".to_owned(),
                        value: "required".to_owned(),
                    },
                    FieldOption {
                        label: "Off".to_owned(),
                        value: "off".to_owned(),
                    },
                    FieldOption {
                        label: "Not Supported".to_owned(),
                        value: "notSupported".to_owned(),
                    },
                ],
            )
            .in_group("Connection")
            .with_default(Value::String("required".to_owned())),
            FieldDef::checkbox("trustCertificate", "Trust server certificate")
                .in_group("Additional Options")
                .with_default(Value::Bool(true)),
        ]
    }

    async fn connect(&self, config: &ConnectionConfig) -> Result<Box<dyn DataSourceConnection>> {
        let client = Self::open(config).await?;
        Ok(Box::new(SqlServerConnection::new(client)))
    }

    async fn test_connection(&self, config: &ConnectionConfig) -> Result<()> {
        let mut client = Self::open(config).await?;
        client.simple_query("SELECT 1").await?.into_first_result().await?;
        Ok(())
    }
}

impl Default for SqlServerProvider {
    fn default() -> Self {
        Self::new()
    }
}

pub struct SqlServerConnection {
    client: Mutex<SqlClient>,
}

impl SqlServerConnection {
    fn new(client: SqlClient) -> Self {
        Self {
            client: Mutex::new(client),
        }
    }

    async fn schemas(&self) -> Result<Vec<TreeNode>> {
        let mut client = self.client.lock().await;
        let rows = client
            .simple_query(
                "SELECT name FROM sys.schemas \
                 WHERE name NOT IN ('sys', 'INFORMATION_SCHEMA', 'guest', 'db_owner', \
                 'db_accessadmin', 'db_securityadmin', 'db_ddladmin', 'db_backupoperator', \
                 'db_datareader', 'db_datawriter', 'db_denydatareader', 'db_denydatawriter') \
                 ORDER BY name",
            )
            .await?
            .into_first_result()
            .await?;
        let mut nodes = Vec::new();
        for row in rows {
            if let Some(name) = row.get::<&str, _>(0) {
                nodes.push(TreeNode::branch(name, TreeNodeKind::Schema, name));
            }
        }
        Ok(nodes)
    }

    async fn tables(&self, schema: &str) -> Result<Vec<TreeNode>> {
        let mut client = self.client.lock().await;
        let rows = client
            .query(
                "SELECT table_name, table_type FROM information_schema.tables \
                 WHERE table_schema = @P1 ORDER BY table_name",
                &[&schema],
            )
            .await?
            .into_first_result()
            .await?;
        let mut nodes = Vec::new();
        for row in rows {
            let name = row.get::<&str, _>(0).unwrap_or_default();
            let table_type = row.get::<&str, _>(1).unwrap_or_default();
            let kind = if table_type == "VIEW" {
                TreeNodeKind::View
            } else {
                TreeNodeKind::Table
            };
            let id = format!("{schema}.{name}");
            nodes.push(TreeNode::leaf(&id, kind, name));
        }
        Ok(nodes)
    }

    fn any_integer(row: &Row, index: usize) -> Value {
        if let Ok(Some(value)) = row.try_get::<i64, _>(index) {
            return Cell::integer(Some(value));
        }
        if let Ok(Some(value)) = row.try_get::<i32, _>(index) {
            return Cell::integer(Some(i64::from(value)));
        }
        if let Ok(Some(value)) = row.try_get::<i16, _>(index) {
            return Cell::integer(Some(i64::from(value)));
        }
        if let Ok(Some(value)) = row.try_get::<u8, _>(index) {
            return Cell::integer(Some(i64::from(value)));
        }
        Value::Null
    }

    fn decode(row: &Row, index: usize) -> Value {
        let column_type = row.columns()[index].column_type();
        match column_type {
            ColumnType::Bit | ColumnType::Bitn => {
                Cell::boolean(row.try_get::<bool, _>(index).ok().flatten())
            }
            ColumnType::Int1 => Cell::integer(
                row.try_get::<u8, _>(index)
                    .ok()
                    .flatten()
                    .map(i64::from),
            ),
            ColumnType::Int2 => Cell::integer(
                row.try_get::<i16, _>(index)
                    .ok()
                    .flatten()
                    .map(i64::from),
            ),
            ColumnType::Int4 => Cell::integer(
                row.try_get::<i32, _>(index)
                    .ok()
                    .flatten()
                    .map(i64::from),
            ),
            ColumnType::Int8 => Cell::integer(row.try_get::<i64, _>(index).ok().flatten()),
            ColumnType::Intn => Self::any_integer(row, index),
            ColumnType::Float4 => Cell::float(
                row.try_get::<f32, _>(index)
                    .ok()
                    .flatten()
                    .map(f64::from),
            ),
            ColumnType::Float8 | ColumnType::Floatn => {
                Cell::float(row.try_get::<f64, _>(index).ok().flatten())
            }
            ColumnType::Decimaln
            | ColumnType::Numericn
            | ColumnType::Money
            | ColumnType::Money4 => Cell::text(
                row.try_get::<rust_decimal::Decimal, _>(index)
                    .ok()
                    .flatten()
                    .map(|value| value.to_string()),
            ),
            ColumnType::Guid => Cell::text(
                row.try_get::<uuid::Uuid, _>(index)
                    .ok()
                    .flatten()
                    .map(|value| value.to_string()),
            ),
            ColumnType::Daten => Cell::text(
                row.try_get::<NaiveDate, _>(index)
                    .ok()
                    .flatten()
                    .map(|value| value.to_string()),
            ),
            ColumnType::Timen => Cell::text(
                row.try_get::<NaiveTime, _>(index)
                    .ok()
                    .flatten()
                    .map(|value| value.to_string()),
            ),
            ColumnType::Datetime
            | ColumnType::Datetime2
            | ColumnType::Datetime4
            | ColumnType::Datetimen => Cell::text(
                row.try_get::<NaiveDateTime, _>(index)
                    .ok()
                    .flatten()
                    .map(|value| value.to_string()),
            ),
            ColumnType::DatetimeOffsetn => Cell::text(
                row.try_get::<DateTime<Utc>, _>(index)
                    .ok()
                    .flatten()
                    .map(|value| value.to_rfc3339()),
            ),
            _ => Cell::text(
                row.try_get::<&str, _>(index)
                    .ok()
                    .flatten()
                    .map(|value| value.to_owned()),
            ),
        }
    }

    fn columns_of(row: &Row) -> Vec<ResultColumn> {
        row.columns()
            .iter()
            .map(|column| ResultColumn {
                name: column.name().to_owned(),
                data_type: format!("{:?}", column.column_type()),
            })
            .collect()
    }
}

#[async_trait]
impl DataSourceConnection for SqlServerConnection {
    async fn tree(&self, node_path: &[String]) -> Result<Vec<TreeNode>> {
        match node_path {
            [] => self.schemas().await,
            [schema] => self.tables(schema).await,
            _ => Ok(Vec::new()),
        }
    }

    async fn execute(&self, script: &str) -> Result<QueryResult> {
        let started = Instant::now();
        let mut client = self.client.lock().await;
        let rows = client.simple_query(script).await?.into_first_result().await?;
        let elapsed = started.elapsed().as_millis();
        let columns = rows
            .first()
            .map(Self::columns_of)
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
        let _ = &self.client;
    }
}
