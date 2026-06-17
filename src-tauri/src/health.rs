use serde::Serialize;

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HealthReport {
    pub status: String,
    pub app_name: String,
    pub version: String,
}

pub struct HealthService {
    app_name: String,
    version: String,
}

impl HealthService {
    pub fn new(app_name: impl Into<String>, version: impl Into<String>) -> Self {
        Self {
            app_name: app_name.into(),
            version: version.into(),
        }
    }

    pub fn report(&self) -> HealthReport {
        HealthReport {
            status: "ok".to_owned(),
            app_name: self.app_name.clone(),
            version: self.version.clone(),
        }
    }
}
