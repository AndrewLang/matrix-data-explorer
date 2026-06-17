use serde::{Deserialize, Serialize};

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GeneralSettings {
    pub language: String,
    pub on_start: String,
    pub show_welcome_page: bool,
    pub check_for_updates: bool,
    pub start_minimized: bool,
}

impl Default for GeneralSettings {
    fn default() -> Self {
        Self {
            language: "English".to_owned(),
            on_start: "openLastWorkspace".to_owned(),
            show_welcome_page: false,
            check_for_updates: true,
            start_minimized: false,
        }
    }
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppearanceSettings {
    pub theme: String,
    pub density: String,
    pub show_tray_icon: bool,
}

impl Default for AppearanceSettings {
    fn default() -> Self {
        Self {
            theme: "Dark".to_owned(),
            density: "Comfortable".to_owned(),
            show_tray_icon: false,
        }
    }
}

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceSettings {
    pub directory: String,
    pub restore_tabs: bool,
    pub remember_last_source: bool,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DataSettings {
    pub query_results_limit: u32,
    pub max_cell_size_mb: u32,
    pub use_smart_viewers: bool,
}

impl Default for DataSettings {
    fn default() -> Self {
        Self {
            query_results_limit: 100_000,
            max_cell_size_mb: 10,
            use_smart_viewers: true,
        }
    }
}

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    pub general: GeneralSettings,
    pub appearance: AppearanceSettings,
    pub workspace: WorkspaceSettings,
    pub data: DataSettings,
}
