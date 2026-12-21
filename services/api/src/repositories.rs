use crate::{auth::now_unix_ms, domain::scene::SceneDocument};
use async_trait::async_trait;
use std::{collections::HashMap, sync::Arc};
use tokio::sync::RwLock;
use utoipa::ToSchema;
use uuid::Uuid;

#[derive(Debug, Clone, serde::Serialize, ToSchema)]
pub struct Project {
    pub id: String,
    pub workspace_id: String,
    pub title: String,
    pub unit_system: String,
    pub scene_version: u64,
    pub scene: Option<SceneDocument>,
    pub share_slug: Option<String>,
    pub is_public: bool,
    pub updated_at: i64,
}

#[derive(Debug, Clone, serde::Serialize, ToSchema)]
pub struct Asset {
    pub id: String,
    pub workspace_id: Option<String>,
    pub name: String,
    pub asset_type: String,
    pub category: String,
    pub object_key: Option<String>,
}

#[derive(Debug, Clone, serde::Serialize, ToSchema)]
pub struct RenderJob {
    pub id: String,
    pub project_id: String,
    pub workspace_id: String,
    pub requested_by: String,
    pub idempotency_key: Option<String>,
    pub job_type: String,
    pub lighting_preset: String,
    pub status: String,
    pub progress: u8,
    pub cost_credits: u32,
    pub output_url: Option<String>,
    pub created_at: i64,
    pub finished_at: Option<i64>,
}

#[derive(Debug, thiserror::Error)]
pub enum RepositoryError {
    #[error("not found")]
    NotFound,
    #[error("version conflict")]
    Conflict {
        current_version: u64,
        updated_at: i64,
    },
}

#[async_trait]
pub trait ProjectRepository: Send + Sync {
    async fn list_for_workspace(&self, workspace_id: &str) -> Vec<Project>;
    async fn get(&self, id: &str) -> Result<Project, RepositoryError>;
    async fn get_by_share_slug(&self, slug: &str) -> Result<Project, RepositoryError>;
    async fn create(&self, title: String, workspace_id: String) -> Project;
    async fn update_scene(
        &self,
        id: &str,
        expected_version: u64,
        scene: SceneDocument,
    ) -> Result<Project, RepositoryError>;
    async fn set_share(&self, id: &str, is_public: bool) -> Result<Project, RepositoryError>;
}

#[async_trait]
pub trait AssetRepository: Send + Sync {
    async fn list(&self, workspace_id: &str, category: Option<&str>) -> Vec<Asset>;
    async fn register_asset(
        &self,
        workspace_id: String,
        name: String,
        asset_type: String,
        category: String,
        object_key: String,
    ) -> Asset;
}

#[async_trait]
pub trait RenderJobRepository: Send + Sync {
    async fn create_or_get_by_idempotency(&self, job: RenderJob) -> (RenderJob, bool);
    async fn get_render_job(&self, id: &str) -> Result<RenderJob, RepositoryError>;
}

pub trait StudioRepositories:
    ProjectRepository + AssetRepository + RenderJobRepository + Send + Sync
{
}

impl<T: ProjectRepository + AssetRepository + RenderJobRepository + Send + Sync> StudioRepositories
    for T
{
}

#[derive(Default)]
pub struct MemoryRepositories {
    pub projects: RwLock<HashMap<String, Project>>,
    pub assets: RwLock<Vec<Asset>>,
    pub render_jobs: RwLock<HashMap<String, RenderJob>>,
    pub render_idempotency: RwLock<HashMap<String, String>>,
}

#[async_trait]
impl ProjectRepository for MemoryRepositories {
    async fn list_for_workspace(&self, workspace_id: &str) -> Vec<Project> {
        let mut items: Vec<Project> = self
            .projects
            .read()
            .await
            .values()
            .filter(|p| p.workspace_id == workspace_id)
            .cloned()
            .collect();
        items.sort_by_key(|p| std::cmp::Reverse(p.updated_at));
        items
    }

    async fn get(&self, id: &str) -> Result<Project, RepositoryError> {
        self.projects
            .read()
            .await
            .get(id)
            .cloned()
            .ok_or(RepositoryError::NotFound)
    }

    async fn get_by_share_slug(&self, slug: &str) -> Result<Project, RepositoryError> {
        self.projects
            .read()
            .await
            .values()
            .find(|p| p.is_public && p.share_slug.as_deref() == Some(slug))
            .cloned()
            .ok_or(RepositoryError::NotFound)
    }

    async fn create(&self, title: String, workspace_id: String) -> Project {
        let project = Project {
            id: Uuid::now_v7().to_string(),
            workspace_id,
            title,
            unit_system: "metric".into(),
            scene_version: 1,
            scene: None,
            share_slug: None,
            is_public: false,
            updated_at: now_unix_ms(),
        };
        self.projects
            .write()
            .await
            .insert(project.id.clone(), project.clone());
        project
    }

    async fn update_scene(
        &self,
        id: &str,
        expected_version: u64,
        scene: SceneDocument,
    ) -> Result<Project, RepositoryError> {
        let mut projects = self.projects.write().await;
        let project = projects.get_mut(id).ok_or(RepositoryError::NotFound)?;
        if project.scene_version != expected_version {
            return Err(RepositoryError::Conflict {
                current_version: project.scene_version,
                updated_at: project.updated_at,
            });
        }
        project.scene_version += 1;
        project.scene = Some(scene);
        project.updated_at = now_unix_ms();
        Ok(project.clone())
    }

    async fn set_share(&self, id: &str, is_public: bool) -> Result<Project, RepositoryError> {
        let mut projects = self.projects.write().await;
        let project = projects.get_mut(id).ok_or(RepositoryError::NotFound)?;
        if is_public && project.share_slug.is_none() {
            let short = Uuid::now_v7().simple().to_string();
            project.share_slug = Some(format!("p-{}", &short[short.len() - 10..]));
        }
        project.is_public = is_public;
        project.updated_at = now_unix_ms();
        Ok(project.clone())
    }
}

#[async_trait]
impl AssetRepository for MemoryRepositories {
    async fn list(&self, workspace_id: &str, category: Option<&str>) -> Vec<Asset> {
        self.assets
            .read()
            .await
            .iter()
            .filter(|a| {
                a.workspace_id
                    .as_deref()
                    .is_none_or(|ws| ws == workspace_id)
            })
            .filter(|a| category.is_none_or(|c| a.category == c))
            .cloned()
            .collect()
    }

    async fn register_asset(
        &self,
        workspace_id: String,
        name: String,
        asset_type: String,
        category: String,
        object_key: String,
    ) -> Asset {
        let asset = Asset {
            id: Uuid::now_v7().to_string(),
            workspace_id: Some(workspace_id),
            name,
            asset_type,
            category,
            object_key: Some(object_key),
        };
        self.assets.write().await.push(asset.clone());
        asset
    }
}

#[async_trait]
impl RenderJobRepository for MemoryRepositories {
    async fn create_or_get_by_idempotency(&self, job: RenderJob) -> (RenderJob, bool) {
        let mut idempotency = self.render_idempotency.write().await;
        let mut jobs = self.render_jobs.write().await;

        if let Some(key) = &job.idempotency_key {
            let scoped_key = format!("{}:{}", job.workspace_id, key);
            if let Some(existing_id) = idempotency.get(&scoped_key) {
                if let Some(existing) = jobs.get(existing_id) {
                    return (existing.clone(), false);
                }
            }
            idempotency.insert(scoped_key, job.id.clone());
        }

        jobs.insert(job.id.clone(), job.clone());
        (job, true)
    }

    async fn get_render_job(&self, id: &str) -> Result<RenderJob, RepositoryError> {
        self.render_jobs
            .read()
            .await
            .get(id)
            .cloned()
            .ok_or(RepositoryError::NotFound)
    }
}

pub type SharedRepositories = Arc<dyn StudioRepositories>;
