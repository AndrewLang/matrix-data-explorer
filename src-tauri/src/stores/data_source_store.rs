use std::sync::Arc;

use rusqlite::{params, OptionalExtension};

use crate::appdb::AppDb;
use crate::core::data_source::{ConnectionConfig, DataSource};
use crate::error::{Error, Result};

pub struct DataSourceStore {
    db: Arc<AppDb>,
}

impl DataSourceStore {
    pub fn new(db: Arc<AppDb>) -> Self {
        Self { db }
    }

    pub fn list(&self) -> Result<Vec<DataSource>> {
        self.db.with_connection(|conn| {
            let mut statement = conn.prepare(
                "SELECT id, name, kind, group_name, favorite, config FROM data_sources ORDER BY group_name, name",
            )?;
            let rows = statement.query_map([], Self::map_row)?;
            let mut sources = Vec::new();
            for row in rows {
                sources.push(row?);
            }
            Ok(sources)
        })
    }

    pub fn get(&self, id: &str) -> Result<Option<DataSource>> {
        self.db.with_connection(|conn| {
            conn.query_row(
                "SELECT id, name, kind, group_name, favorite, config FROM data_sources WHERE id = ?1",
                params![id],
                Self::map_row,
            )
            .optional()
            .map_err(Error::from)
        })
    }

    pub fn upsert(&self, source: &DataSource) -> Result<()> {
        let config = serde_json::to_string(&source.config)?;
        self.db.with_connection(|conn| {
            conn.execute(
                "INSERT INTO data_sources (id, name, kind, group_name, favorite, config)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6)
                 ON CONFLICT(id) DO UPDATE SET
                    name = excluded.name,
                    kind = excluded.kind,
                    group_name = excluded.group_name,
                    favorite = excluded.favorite,
                    config = excluded.config",
                params![
                    source.id,
                    source.name,
                    source.kind,
                    source.group,
                    source.favorite as i64,
                    config
                ],
            )?;
            Ok(())
        })
    }

    pub fn delete(&self, id: &str) -> Result<()> {
        self.db.with_connection(|conn| {
            conn.execute("DELETE FROM data_sources WHERE id = ?1", params![id])?;
            Ok(())
        })
    }

    fn map_row(row: &rusqlite::Row<'_>) -> rusqlite::Result<DataSource> {
        let config_text: String = row.get(5)?;
        let config: ConnectionConfig = serde_json::from_str(&config_text).map_err(|error| {
            rusqlite::Error::FromSqlConversionFailure(
                5,
                rusqlite::types::Type::Text,
                Box::new(error),
            )
        })?;
        Ok(DataSource {
            id: row.get(0)?,
            name: row.get(1)?,
            kind: row.get(2)?,
            group: row.get(3)?,
            favorite: row.get::<_, i64>(4)? != 0,
            config,
        })
    }
}
