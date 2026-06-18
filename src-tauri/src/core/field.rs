use serde::{Deserialize, Serialize};
use serde_json::Value;

#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum FieldKind {
    Text,
    Number,
    Password,
    Checkbox,
    Select,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FieldOption {
    pub label: String,
    pub value: String,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FieldCondition {
    pub field: String,
    pub equals: Vec<String>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FieldDef {
    pub key: String,
    pub label: String,
    pub kind: FieldKind,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub group: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub placeholder: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub helper: Option<String>,
    pub required: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub default_value: Option<Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub options: Option<Vec<FieldOption>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub visible_when: Option<FieldCondition>,
}

impl FieldDef {
    fn base(key: &str, label: &str, kind: FieldKind) -> Self {
        Self {
            key: key.to_owned(),
            label: label.to_owned(),
            kind,
            group: None,
            placeholder: None,
            helper: None,
            required: false,
            default_value: None,
            options: None,
            visible_when: None,
        }
    }

    pub fn text(key: &str, label: &str) -> Self {
        Self::base(key, label, FieldKind::Text)
    }

    pub fn number(key: &str, label: &str) -> Self {
        Self::base(key, label, FieldKind::Number)
    }

    pub fn password(key: &str, label: &str) -> Self {
        Self::base(key, label, FieldKind::Password)
    }

    pub fn checkbox(key: &str, label: &str) -> Self {
        Self::base(key, label, FieldKind::Checkbox)
    }

    pub fn select(key: &str, label: &str, options: Vec<FieldOption>) -> Self {
        let mut field = Self::base(key, label, FieldKind::Select);
        field.options = Some(options);
        field
    }

    pub fn in_group(mut self, group: &str) -> Self {
        self.group = Some(group.to_owned());
        self
    }

    pub fn with_placeholder(mut self, placeholder: &str) -> Self {
        self.placeholder = Some(placeholder.to_owned());
        self
    }

    pub fn with_helper(mut self, helper: &str) -> Self {
        self.helper = Some(helper.to_owned());
        self
    }

    pub fn required(mut self) -> Self {
        self.required = true;
        self
    }

    pub fn with_default(mut self, value: Value) -> Self {
        self.default_value = Some(value);
        self
    }

    pub fn visible_when(mut self, field: &str, equals: &[&str]) -> Self {
        self.visible_when = Some(FieldCondition {
            field: field.to_owned(),
            equals: equals.iter().map(|value| (*value).to_owned()).collect(),
        });
        self
    }

    pub fn is_secret(&self) -> bool {
        self.kind == FieldKind::Password
    }
}
