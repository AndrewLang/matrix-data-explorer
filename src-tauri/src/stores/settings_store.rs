use std::sync::Arc;

use rusqlite::{params, OptionalExtension};

use crate::appdb::AppDb;
use crate::core::settings::Settings;
use crate::error::Result;

pub struct SettingsStore {
    db: Arc<AppDb>,
}

impl SettingsStore {
    pub fn new(db: Arc<AppDb>) -> Self {
        Self { db }
    }

    pub fn load(&self) -> Result<Settings> {
        let stored = self.db.with_connection(|conn| {
            conn.query_row("SELECT document FROM settings WHERE id = 1", [], |row| {
                row.get::<_, String>(0)
            })
            .optional()
            .map_err(crate::error::Error::from)
        })?;
        match stored {
            Some(document) => Ok(serde_json::from_str(&document)?),
            None => {
                let defaults = Settings::default();
                self.save(&defaults)?;
                Ok(defaults)
            }
        }
    }

    pub fn save(&self, settings: &Settings) -> Result<()> {
        let document = serde_json::to_string(settings)?;
        self.db.with_connection(|conn| {
            conn.execute(
                "INSERT INTO settings (id, document) VALUES (1, ?1)
                 ON CONFLICT(id) DO UPDATE SET document = excluded.document",
                params![document],
            )?;
            Ok(())
        })
    }
}
