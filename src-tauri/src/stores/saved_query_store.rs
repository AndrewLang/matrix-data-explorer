use std::sync::Arc;

use rusqlite::params;

use crate::appdb::AppDb;
use crate::core::saved_query::SavedQuery;
use crate::error::Result;

pub struct SavedQueryStore {
    db: Arc<AppDb>,
}

impl SavedQueryStore {
    pub fn new(db: Arc<AppDb>) -> Self {
        Self { db }
    }

    pub fn list_for(&self, data_source_id: &str) -> Result<Vec<SavedQuery>> {
        self.db.with_connection(|conn| {
            let mut statement = conn.prepare(
                "SELECT id, data_source_id, name, folder, script
                 FROM saved_queries WHERE data_source_id = ?1
                 ORDER BY folder, name",
            )?;
            let rows = statement.query_map(params![data_source_id], Self::map_row)?;
            let mut queries = Vec::new();
            for row in rows {
                queries.push(row?);
            }
            Ok(queries)
        })
    }

    pub fn upsert(&self, query: &SavedQuery) -> Result<()> {
        self.db.with_connection(|conn| {
            conn.execute(
                "INSERT INTO saved_queries (id, data_source_id, name, folder, script)
                 VALUES (?1, ?2, ?3, ?4, ?5)
                 ON CONFLICT(id) DO UPDATE SET
                    data_source_id = excluded.data_source_id,
                    name = excluded.name,
                    folder = excluded.folder,
                    script = excluded.script",
                params![
                    query.id,
                    query.data_source_id,
                    query.name,
                    query.folder,
                    query.script
                ],
            )?;
            Ok(())
        })
    }

    pub fn delete(&self, id: &str) -> Result<()> {
        self.db.with_connection(|conn| {
            conn.execute("DELETE FROM saved_queries WHERE id = ?1", params![id])?;
            Ok(())
        })
    }

    fn map_row(row: &rusqlite::Row<'_>) -> rusqlite::Result<SavedQuery> {
        Ok(SavedQuery {
            id: row.get(0)?,
            data_source_id: row.get(1)?,
            name: row.get(2)?,
            folder: row.get(3)?,
            script: row.get(4)?,
        })
    }
}
