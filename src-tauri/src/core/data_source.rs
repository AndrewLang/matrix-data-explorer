use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};
use serde_json::Value;

pub type ConnectionConfig = BTreeMap<String, Value>;

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DataSource {
    pub id: String,
    pub name: String,
    pub kind: String,
    pub group: String,
    pub favorite: bool,
    pub config: ConnectionConfig,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DataSourceSummary {
    pub id: String,
    pub name: String,
    pub kind: String,
    pub group: String,
    pub favorite: bool,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DataSourceDetail {
    pub id: String,
    pub name: String,
    pub kind: String,
    pub group: String,
    pub favorite: bool,
    pub values: ConnectionConfig,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NewDataSource {
    pub name: String,
    pub kind: String,
    #[serde(default)]
    pub group: String,
    pub favorite: bool,
    pub values: ConnectionConfig,
}

impl DataSource {
    pub fn summary(&self) -> DataSourceSummary {
        DataSourceSummary {
            id: self.id.clone(),
            name: self.name.clone(),
            kind: self.kind.clone(),
            group: self.group.clone(),
            favorite: self.favorite,
        }
    }

    pub fn detail(&self) -> DataSourceDetail {
        DataSourceDetail {
            id: self.id.clone(),
            name: self.name.clone(),
            kind: self.kind.clone(),
            group: self.group.clone(),
            favorite: self.favorite,
            values: self.config.clone(),
        }
    }
}
