use thiserror::Error;

#[derive(Debug, Error)]
pub enum Error {
    #[error("database error: {0}")]
    Database(#[from] rusqlite::Error),

    #[error("serialization error: {0}")]
    Serde(#[from] serde_json::Error),

    #[error("filesystem error: {0}")]
    Io(#[from] std::io::Error),

    #[error("database driver error: {0}")]
    Driver(#[from] sqlx::Error),

    #[error("sql server error: {0}")]
    SqlServer(#[from] tiberius::error::Error),

    #[error("mongodb error: {0}")]
    Mongo(#[from] mongodb::error::Error),

    #[error("redis error: {0}")]
    Redis(#[from] redis::RedisError),

    #[error("docker error: {0}")]
    Docker(#[from] bollard::errors::Error),

    #[error("ssh error: {0}")]
    Ssh(#[from] russh::Error),

    #[error("http error: {0}")]
    Http(#[from] reqwest::Error),

    #[error("os credential store error: {0}")]
    Keyring(#[from] keyring::Error),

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

    #[error("data source not found: {0}")]
    DataSourceNotFound(String),

    #[error("data source is not connected: {0}")]
    NotConnected(String),

    #[error("{0}")]
    Message(String),
}

impl Error {
    pub fn message(text: impl Into<String>) -> Self {
        Error::Message(text.into())
    }
}

pub type Result<T> = std::result::Result<T, Error>;
