use std::time::Instant;

use async_trait::async_trait;
use bollard::container::{ListContainersOptions, LogsOptions};
use bollard::image::ListImagesOptions;
use bollard::network::ListNetworksOptions;
use bollard::volume::ListVolumesOptions;
use bollard::Docker;
use futures_util::StreamExt;
use serde_json::Value;

use crate::core::data_source::ConnectionConfig;
use crate::core::field::FieldDef;
use crate::core::query::{Column as ResultColumn, QueryResult};
use crate::core::tree::{TreeNode, TreeNodeKind};
use crate::error::{Error, Result};
use crate::providers::config::ConnectionParams;
use crate::providers::{DataSourceConnection, DataSourceProvider};

const CONTAINERS_FOLDER: &str = "containers";
const IMAGES_FOLDER: &str = "images";
const VOLUMES_FOLDER: &str = "volumes";
const NETWORKS_FOLDER: &str = "networks";
const LOG_TAIL: &str = "200";

pub struct DockerProvider;

impl DockerProvider {
    pub fn new() -> Self {
        Self
    }

    async fn open(config: &ConnectionConfig) -> Result<Docker> {
        let params = ConnectionParams::new(config);
        match params.text("host") {
            Some(host) => Ok(Docker::connect_with_http(&host, 20, bollard::API_DEFAULT_VERSION)?),
            None => Ok(Docker::connect_with_local_defaults()?),
        }
    }
}

#[async_trait]
impl DataSourceProvider for DockerProvider {
    fn kind(&self) -> &str {
        "docker"
    }

    fn display_name(&self) -> &str {
        "Docker"
    }

    fn icon(&self) -> &str {
        "docker"
    }

    fn connection_schema(&self) -> Vec<FieldDef> {
        vec![FieldDef::text("host", "Daemon host")
            .in_group("Connection")
            .with_helper("Leave empty for the local Docker engine")
            .with_placeholder("tcp://127.0.0.1:2375")]
    }

    async fn connect(&self, config: &ConnectionConfig) -> Result<Box<dyn DataSourceConnection>> {
        let docker = Self::open(config).await?;
        Ok(Box::new(DockerConnection::new(docker)))
    }

    async fn test_connection(&self, config: &ConnectionConfig) -> Result<()> {
        let docker = Self::open(config).await?;
        docker.ping().await?;
        Ok(())
    }
}

impl Default for DockerProvider {
    fn default() -> Self {
        Self::new()
    }
}

pub struct DockerConnection {
    docker: Docker,
}

impl DockerConnection {
    fn new(docker: Docker) -> Self {
        Self { docker }
    }

    fn root() -> Vec<TreeNode> {
        vec![
            TreeNode::branch(CONTAINERS_FOLDER, TreeNodeKind::Folder, "Containers"),
            TreeNode::branch(IMAGES_FOLDER, TreeNodeKind::Folder, "Images"),
            TreeNode::branch(VOLUMES_FOLDER, TreeNodeKind::Folder, "Volumes"),
            TreeNode::branch(NETWORKS_FOLDER, TreeNodeKind::Folder, "Networks"),
        ]
    }

    fn container_label(names: &Option<Vec<String>>, fallback: &str) -> String {
        names
            .as_ref()
            .and_then(|values| values.first())
            .map(|name| name.trim_start_matches('/').to_owned())
            .unwrap_or_else(|| fallback.to_owned())
    }

    async fn container_nodes(&self) -> Result<Vec<TreeNode>> {
        let options = ListContainersOptions::<String> {
            all: true,
            ..Default::default()
        };
        let containers = self.docker.list_containers(Some(options)).await?;
        Ok(containers
            .into_iter()
            .map(|summary| {
                let id = summary.id.clone().unwrap_or_default();
                let label = Self::container_label(&summary.names, &id);
                TreeNode::leaf(&id, TreeNodeKind::Container, &label)
            })
            .collect())
    }

    async fn image_nodes(&self) -> Result<Vec<TreeNode>> {
        let options = ListImagesOptions::<String> {
            all: false,
            ..Default::default()
        };
        let images = self.docker.list_images(Some(options)).await?;
        Ok(images
            .into_iter()
            .map(|summary| {
                let label = summary
                    .repo_tags
                    .first()
                    .cloned()
                    .unwrap_or_else(|| summary.id.clone());
                TreeNode::leaf(&summary.id, TreeNodeKind::File, &label)
            })
            .collect())
    }

    async fn volume_nodes(&self) -> Result<Vec<TreeNode>> {
        let options = ListVolumesOptions::<String>::default();
        let response = self.docker.list_volumes(Some(options)).await?;
        Ok(response
            .volumes
            .unwrap_or_default()
            .into_iter()
            .map(|volume| TreeNode::leaf(&volume.name, TreeNodeKind::File, &volume.name))
            .collect())
    }

    async fn network_nodes(&self) -> Result<Vec<TreeNode>> {
        let options = ListNetworksOptions::<String>::default();
        let networks = self.docker.list_networks(Some(options)).await?;
        Ok(networks
            .into_iter()
            .map(|network| {
                let id = network.id.unwrap_or_default();
                let label = network.name.unwrap_or_else(|| id.clone());
                TreeNode::leaf(&id, TreeNodeKind::File, &label)
            })
            .collect())
    }

    async fn list_containers(&self) -> Result<QueryResult> {
        let started = Instant::now();
        let options = ListContainersOptions::<String> {
            all: true,
            ..Default::default()
        };
        let containers = self.docker.list_containers(Some(options)).await?;
        let columns = Self::columns(&["id", "name", "image", "state", "status"]);
        let rows = containers
            .into_iter()
            .map(|summary| {
                vec![
                    Self::short(summary.id.as_deref()),
                    Value::String(Self::container_label(&summary.names, "")),
                    Self::text(summary.image.as_deref()),
                    Self::text(summary.state.as_deref()),
                    Self::text(summary.status.as_deref()),
                ]
            })
            .collect();
        Ok(QueryResult::new(columns, rows, started.elapsed().as_millis()))
    }

    async fn list_images(&self) -> Result<QueryResult> {
        let started = Instant::now();
        let options = ListImagesOptions::<String> {
            all: false,
            ..Default::default()
        };
        let images = self.docker.list_images(Some(options)).await?;
        let columns = Self::columns(&["id", "tags", "size"]);
        let rows = images
            .into_iter()
            .map(|summary| {
                vec![
                    Value::String(Self::shorten(&summary.id)),
                    Value::String(summary.repo_tags.join(", ")),
                    Value::from(summary.size),
                ]
            })
            .collect();
        Ok(QueryResult::new(columns, rows, started.elapsed().as_millis()))
    }

    async fn list_volumes(&self) -> Result<QueryResult> {
        let started = Instant::now();
        let response = self
            .docker
            .list_volumes(Some(ListVolumesOptions::<String>::default()))
            .await?;
        let columns = Self::columns(&["name", "driver", "mountpoint"]);
        let rows = response
            .volumes
            .unwrap_or_default()
            .into_iter()
            .map(|volume| {
                vec![
                    Value::String(volume.name),
                    Value::String(volume.driver),
                    Value::String(volume.mountpoint),
                ]
            })
            .collect();
        Ok(QueryResult::new(columns, rows, started.elapsed().as_millis()))
    }

    async fn list_networks(&self) -> Result<QueryResult> {
        let started = Instant::now();
        let networks = self
            .docker
            .list_networks(Some(ListNetworksOptions::<String>::default()))
            .await?;
        let columns = Self::columns(&["id", "name", "driver", "scope"]);
        let rows = networks
            .into_iter()
            .map(|network| {
                vec![
                    Self::short(network.id.as_deref()),
                    Self::text(network.name.as_deref()),
                    Self::text(network.driver.as_deref()),
                    Self::text(network.scope.as_deref()),
                ]
            })
            .collect();
        Ok(QueryResult::new(columns, rows, started.elapsed().as_millis()))
    }

    async fn logs(&self, container: &str) -> Result<QueryResult> {
        let started = Instant::now();
        let options = LogsOptions::<String> {
            stdout: true,
            stderr: true,
            tail: LOG_TAIL.to_owned(),
            ..Default::default()
        };
        let mut stream = self.docker.logs(container, Some(options));
        let mut text = String::new();
        while let Some(chunk) = stream.next().await {
            let output = chunk?;
            text.push_str(&String::from_utf8_lossy(&output.into_bytes()));
        }
        let columns = Self::columns(&["log"]);
        let rows = text
            .lines()
            .map(|line| vec![Value::String(line.to_owned())])
            .collect();
        Ok(QueryResult::new(columns, rows, started.elapsed().as_millis()))
    }

    async fn inspect(&self, container: &str) -> Result<QueryResult> {
        let started = Instant::now();
        let details = self.docker.inspect_container(container, None).await?;
        let columns = Self::columns(&["inspect"]);
        let rows = vec![vec![serde_json::to_value(details)?]];
        Ok(QueryResult::new(columns, rows, started.elapsed().as_millis()))
    }

    fn columns(names: &[&str]) -> Vec<ResultColumn> {
        names
            .iter()
            .map(|name| ResultColumn {
                name: (*name).to_owned(),
                data_type: "docker".to_owned(),
            })
            .collect()
    }

    fn text(value: Option<&str>) -> Value {
        value
            .map(|text| Value::String(text.to_owned()))
            .unwrap_or(Value::Null)
    }

    fn short(value: Option<&str>) -> Value {
        value
            .map(|text| Value::String(Self::shorten(text)))
            .unwrap_or(Value::Null)
    }

    fn shorten(value: &str) -> String {
        let trimmed = value.trim_start_matches("sha256:");
        trimmed.chars().take(12).collect()
    }
}

#[async_trait]
impl DataSourceConnection for DockerConnection {
    async fn tree(&self, node_path: &[String]) -> Result<Vec<TreeNode>> {
        match node_path {
            [] => Ok(Self::root()),
            [folder] if folder == CONTAINERS_FOLDER => self.container_nodes().await,
            [folder] if folder == IMAGES_FOLDER => self.image_nodes().await,
            [folder] if folder == VOLUMES_FOLDER => self.volume_nodes().await,
            [folder] if folder == NETWORKS_FOLDER => self.network_nodes().await,
            _ => Ok(Vec::new()),
        }
    }

    async fn execute(&self, script: &str, _database: Option<&str>) -> Result<QueryResult> {
        let tokens: Vec<&str> = script.split_whitespace().collect();
        let command = tokens.first().copied().unwrap_or_default().to_lowercase();
        let argument = tokens.get(1).copied();
        match command.as_str() {
            "ps" | "containers" => self.list_containers().await,
            "images" => self.list_images().await,
            "volumes" => self.list_volumes().await,
            "networks" => self.list_networks().await,
            "logs" => match argument {
                Some(container) => self.logs(container).await,
                None => Err(Error::message("usage: logs <container>")),
            },
            "inspect" => match argument {
                Some(container) => self.inspect(container).await,
                None => Err(Error::message("usage: inspect <container>")),
            },
            _ => Err(Error::message(
                "commands: ps, images, volumes, networks, logs <id>, inspect <id>",
            )),
        }
    }

    async fn close(&self) {
        let _ = &self.docker;
    }
}
