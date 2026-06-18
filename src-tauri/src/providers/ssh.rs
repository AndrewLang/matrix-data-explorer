use std::sync::Arc;
use std::time::{Duration, Instant};

use async_trait::async_trait;
use russh::client::{self, Handle};
use russh::keys::ssh_key::PublicKey;
use russh::{ChannelMsg, Disconnect};
use russh_sftp::client::SftpSession;
use serde_json::Value;

use crate::core::data_source::ConnectionConfig;
use crate::core::field::FieldDef;
use crate::core::query::{Column as ResultColumn, QueryResult};
use crate::core::tree::{TreeNode, TreeNodeKind};
use crate::error::{Error, Result};
use crate::providers::config::ConnectionParams;
use crate::providers::{DataSourceConnection, DataSourceProvider};

struct SshHandler;

impl client::Handler for SshHandler {
    type Error = russh::Error;

    async fn check_server_key(
        &mut self,
        _server_public_key: &PublicKey,
    ) -> std::result::Result<bool, Self::Error> {
        Ok(true)
    }
}

pub struct SshProvider;

impl SshProvider {
    pub fn new() -> Self {
        Self
    }

    async fn authenticate(config: &ConnectionConfig) -> Result<Handle<SshHandler>> {
        let params = ConnectionParams::new(config);
        let host = params.text_or("host", "localhost");
        let port = params.integer_or("port", 22) as u16;
        let username = params.text_or("username", "root");
        let password = params.text_or("password", "");
        let mut settings = client::Config::default();
        settings.inactivity_timeout = Some(Duration::from_secs(3600));
        let handle = client::connect(Arc::new(settings), (host.as_str(), port), SshHandler).await?;
        let mut handle = handle;
        let authenticated = handle.authenticate_password(username, password).await?;
        if !authenticated.success() {
            return Err(Error::message("SSH authentication failed"));
        }
        Ok(handle)
    }

    async fn open_sftp(handle: &Handle<SshHandler>) -> Result<SftpSession> {
        let channel = handle.channel_open_session().await?;
        channel.request_subsystem(true, "sftp").await?;
        SftpSession::new(channel.into_stream())
            .await
            .map_err(|error| Error::message(error.to_string()))
    }
}

#[async_trait]
impl DataSourceProvider for SshProvider {
    fn kind(&self) -> &str {
        "ssh"
    }

    fn display_name(&self) -> &str {
        "SSH"
    }

    fn icon(&self) -> &str {
        "ssh"
    }

    fn connection_schema(&self) -> Vec<FieldDef> {
        vec![
            FieldDef::text("host", "Host")
                .in_group("Connection")
                .required()
                .with_default(Value::String("localhost".to_owned())),
            FieldDef::number("port", "Port")
                .in_group("Connection")
                .with_default(Value::from(22)),
            FieldDef::text("username", "Username")
                .in_group("Connection")
                .required(),
            FieldDef::password("password", "Password").in_group("Connection"),
        ]
    }

    async fn connect(&self, config: &ConnectionConfig) -> Result<Box<dyn DataSourceConnection>> {
        let handle = Self::authenticate(config).await?;
        let sftp = Self::open_sftp(&handle).await?;
        let home = sftp
            .canonicalize(".")
            .await
            .unwrap_or_else(|_| ".".to_owned());
        Ok(Box::new(SshConnection::new(handle, sftp, home)))
    }

    async fn test_connection(&self, config: &ConnectionConfig) -> Result<()> {
        let handle = Self::authenticate(config).await?;
        handle
            .disconnect(Disconnect::ByApplication, "", "English")
            .await?;
        Ok(())
    }
}

impl Default for SshProvider {
    fn default() -> Self {
        Self::new()
    }
}

pub struct SshConnection {
    handle: Handle<SshHandler>,
    sftp: SftpSession,
    home: String,
}

impl SshConnection {
    fn new(handle: Handle<SshHandler>, sftp: SftpSession, home: String) -> Self {
        Self { handle, sftp, home }
    }

    fn join(parent: &str, name: &str) -> String {
        if parent.ends_with('/') {
            format!("{parent}{name}")
        } else {
            format!("{parent}/{name}")
        }
    }

    async fn list_dir(&self, path: &str) -> Result<Vec<TreeNode>> {
        let entries = self
            .sftp
            .read_dir(path.to_owned())
            .await
            .map_err(|error| Error::message(error.to_string()))?;
        let mut directories = Vec::new();
        let mut files = Vec::new();
        for entry in entries {
            let name = entry.file_name();
            if name == "." || name == ".." {
                continue;
            }
            let full = Self::join(path, &name);
            if entry.file_type().is_dir() {
                directories.push(TreeNode::branch(&full, TreeNodeKind::Folder, &name));
            } else {
                files.push(TreeNode::leaf(&full, TreeNodeKind::File, &name));
            }
        }
        directories.extend(files);
        Ok(directories)
    }

    async fn run(&self, command: &str) -> Result<String> {
        let mut channel = self.handle.channel_open_session().await?;
        channel.exec(true, command).await?;
        let mut output = Vec::new();
        while let Some(message) = channel.wait().await {
            match message {
                ChannelMsg::Data { ref data } => output.extend_from_slice(data),
                ChannelMsg::ExtendedData { ref data, .. } => output.extend_from_slice(data),
                _ => {}
            }
        }
        Ok(String::from_utf8_lossy(&output).into_owned())
    }
}

#[async_trait]
impl DataSourceConnection for SshConnection {
    async fn tree(&self, node_path: &[String]) -> Result<Vec<TreeNode>> {
        let path = node_path.last().map(String::as_str).unwrap_or(&self.home);
        self.list_dir(path).await
    }

    async fn execute(&self, script: &str, _database: Option<&str>) -> Result<QueryResult> {
        let command = script.trim();
        if command.is_empty() {
            return Ok(QueryResult::new(Vec::new(), Vec::new(), 0));
        }
        let started = Instant::now();
        let output = self.run(command).await?;
        let elapsed = started.elapsed().as_millis();
        let columns = vec![ResultColumn {
            name: "output".to_owned(),
            data_type: "ssh".to_owned(),
        }];
        let rows = output
            .lines()
            .map(|line| vec![Value::String(line.to_owned())])
            .collect();
        Ok(QueryResult::new(columns, rows, elapsed))
    }

    async fn close(&self) {
        let _ = self
            .handle
            .disconnect(Disconnect::ByApplication, "", "English")
            .await;
    }
}
