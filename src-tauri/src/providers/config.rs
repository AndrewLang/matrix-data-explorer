use serde_json::Value;

use crate::core::data_source::ConnectionConfig;

pub struct ConnectionParams<'a> {
    config: &'a ConnectionConfig,
}

impl<'a> ConnectionParams<'a> {
    pub fn new(config: &'a ConnectionConfig) -> Self {
        Self { config }
    }

    pub fn text(&self, key: &str) -> Option<String> {
        match self.config.get(key) {
            Some(Value::String(value)) if !value.is_empty() => Some(value.clone()),
            _ => None,
        }
    }

    pub fn text_or(&self, key: &str, fallback: &str) -> String {
        self.text(key).unwrap_or_else(|| fallback.to_owned())
    }

    pub fn integer(&self, key: &str) -> Option<i64> {
        match self.config.get(key) {
            Some(Value::Number(number)) => number.as_i64(),
            Some(Value::String(value)) => value.trim().parse::<i64>().ok(),
            _ => None,
        }
    }

    pub fn integer_or(&self, key: &str, fallback: i64) -> i64 {
        self.integer(key).unwrap_or(fallback)
    }

    pub fn flag(&self, key: &str) -> bool {
        matches!(self.config.get(key), Some(Value::Bool(true)))
    }
}
