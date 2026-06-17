use tauri::State;

use crate::health::{HealthReport, HealthService};

#[tauri::command]
pub fn ping(health: State<'_, HealthService>) -> HealthReport {
    health.report()
}
