use thiserror::Error;

#[derive(Debug, Error)]
pub enum Error {
    #[error("database error: {0}")]
    Database(#[from] rusqlite::Error),

    #[error("serialization error: {0}")]
    Serde(#[from] serde_json::Error),

    #[error("filesystem error: {0}")]
    Io(#[from] std::io::Error),

    #[error("vault is locked")]
    VaultLocked,

    #[error("vault is not initialized")]
    VaultUninitialized,

    #[error("vault is already initialized")]
    VaultAlreadyInitialized,

    #[error("invalid master password")]
    InvalidMasterPassword,

    #[error("cryptography failure")]
    Crypto,

    #[error("unknown provider: {0}")]
    UnknownProvider(String),

    #[error("{0}")]
    Message(String),
}

impl Error {
    pub fn message(text: impl Into<String>) -> Self {
        Error::Message(text.into())
    }
}

pub type Result<T> = std::result::Result<T, Error>;
