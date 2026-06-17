use serde_json::Value;

pub struct Cell;

impl Cell {
    pub fn boolean(value: Option<bool>) -> Value {
        value.map(Value::Bool).unwrap_or(Value::Null)
    }

    pub fn integer(value: Option<i64>) -> Value {
        value.map(Value::from).unwrap_or(Value::Null)
    }

    pub fn float(value: Option<f64>) -> Value {
        value.map(Value::from).unwrap_or(Value::Null)
    }

    pub fn text(value: Option<String>) -> Value {
        value.map(Value::String).unwrap_or(Value::Null)
    }

    pub fn json(value: Option<Value>) -> Value {
        value.unwrap_or(Value::Null)
    }

    pub fn bytes(value: Option<Vec<u8>>) -> Value {
        match value {
            Some(bytes) => Value::String(Self::to_hex(&bytes)),
            None => Value::Null,
        }
    }

    pub fn display(value: Option<String>) -> Value {
        Self::text(value)
    }

    fn to_hex(bytes: &[u8]) -> String {
        let mut text = String::with_capacity(bytes.len() * 2 + 2);
        text.push_str("0x");
        for byte in bytes {
            text.push_str(&format!("{byte:02x}"));
        }
        text
    }
}
