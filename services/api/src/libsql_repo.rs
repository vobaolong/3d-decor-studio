use crate::{
    auth::now_unix_ms,
    domain::scene::SceneDocument,
    repositories::{
        Asset, AssetRepository, Project, ProjectRepository, RenderJob, RenderJobRepository,
        RepositoryError,
    },
};
use async_trait::async_trait;
use libsql::{Connection, params};
use uuid::Uuid;

pub struct LibSqlRepositories {
    conn: Connection,
}

impl LibSqlRepositories {
    pub fn new(conn: Connection) -> Self {
        Self { conn }
    }

    async fn ensure_workspace(&self, workspace_id: &str) {
        let _ = self
            .conn
            .execute(
                "INSERT OR IGNORE INTO workspaces (id, name, plan_tier, render_quota, created_at)
                 VALUES (?1, ?2, 'free', 10, ?3)",
                params![workspace_id, workspace_id, now_unix_ms()],
            )
            .await;
    }

    async fn ensure_user(&self, user_id: &str) {
        let email = format!("{user_id}@local.studio");
        let _ = self
            .conn
            .execute(
                "INSERT OR IGNORE INTO users (id, email, full_name, created_at)
                 VALUES (?1, ?2, ?3, ?4)",
                params![user_id, email, user_id, now_unix_ms()],
            )
            .await;
    }

    fn row_to_project(row: &libsql::Row) -> Option<Project> {
        let id: String = row.get(0).ok()?;
        let workspace_id: String = row.get(1).ok()?;
        let title: String = row.get(2).ok()?;
        let unit_system: String = row.get(3).ok()?;
        let scene_version: i64 = row.get(4).ok()?;
        let scene_json: Option<String> = row.get(5).ok()?;
        let share_slug: Option<String> = row.get(6).ok()?;
        let is_public_int: i64 = row.get(7).ok()?;
        let updated_at: i64 = row.get(8).ok()?;

        let scene: Option<SceneDocument> =
            scene_json.and_then(|raw| serde_json::from_str(&raw).ok());

        Some(Project {
            id,
            workspace_id,
            title,
            unit_system,
            scene_version: scene_version.max(1) as u64,
            scene,
            share_slug,
            is_public: is_public_int != 0,
            updated_at,
        })
    }

    fn row_to_render_job(row: &libsql::Row) -> Option<RenderJob> {
        let id: String = row.get(0).ok()?;
        let project_id: String = row.get(1).ok()?;
        let workspace_id: String = row.get(2).ok()?;
        let requested_by: String = row.get(3).ok()?;
        let idempotency_key: Option<String> = row.get(4).ok()?;
        let job_type: String = row.get(5).ok()?;
        let lighting_json: String = row.get(6).ok()?;
        let status: String = row.get(7).ok()?;
        let progress: i64 = row.get(8).ok()?;
        let output_url: Option<String> = row.get(9).ok()?;
        let cost_credits: i64 = row.get(10).ok()?;
        let created_at: i64 = row.get(11).ok()?;
        let finished_at: Option<i64> = row.get(12).ok()?;

        let lighting_preset = serde_json::from_str::<serde_json::Value>(&lighting_json)
            .ok()
            .and_then(|v| v.get("preset").and_then(|p| p.as_str()).map(String::from))
            .unwrap_or_else(|| "daylight".to_string());

        Some(RenderJob {
            id,
            project_id,
            workspace_id,
            requested_by,
            idempotency_key,
            job_type,
            lighting_preset,
            status,
            progress: progress.clamp(0, 100) as u8,
            cost_credits: cost_credits.max(0) as u32,
            output_url,
            created_at,
            finished_at,
        })
    }
}

#[async_trait]
impl ProjectRepository for LibSqlRepositories {
    async fn list_for_workspace(&self, workspace_id: &str) -> Vec<Project> {
        let Ok(mut rows) = self
            .conn
            .query(
                "SELECT id, workspace_id, title, unit_system, scene_version, scene_json, share_slug, is_public, updated_at
                 FROM projects
                 WHERE workspace_id = ?1
                 ORDER BY updated_at DESC",
                params![workspace_id],
            )
            .await
        else {
            return vec![];
        };

        let mut items = Vec::new();
        while let Ok(Some(row)) = rows.next().await {
            if let Some(project) = Self::row_to_project(&row) {
                items.push(project);
            }
        }
        items
    }

    async fn get(&self, id: &str) -> Result<Project, RepositoryError> {
        let mut rows = self
            .conn
            .query(
                "SELECT id, workspace_id, title, unit_system, scene_version, scene_json, share_slug, is_public, updated_at
                 FROM projects
                 WHERE id = ?1
                 LIMIT 1",
                params![id],
            )
            .await
            .map_err(|_| RepositoryError::NotFound)?;

        match rows.next().await {
            Ok(Some(row)) => Self::row_to_project(&row).ok_or(RepositoryError::NotFound),
            _ => Err(RepositoryError::NotFound),
        }
    }

    async fn get_by_share_slug(&self, slug: &str) -> Result<Project, RepositoryError> {
        let mut rows = self
            .conn
            .query(
                "SELECT id, workspace_id, title, unit_system, scene_version, scene_json, share_slug, is_public, updated_at
                 FROM projects
                 WHERE share_slug = ?1 AND is_public = 1
                 LIMIT 1",
                params![slug],
            )
            .await
            .map_err(|_| RepositoryError::NotFound)?;

        match rows.next().await {
            Ok(Some(row)) => Self::row_to_project(&row).ok_or(RepositoryError::NotFound),
            _ => Err(RepositoryError::NotFound),
        }
    }

    async fn create(&self, title: String, workspace_id: String) -> Project {
        self.ensure_workspace(&workspace_id).await;
        let now = now_unix_ms();
        let id = Uuid::now_v7().to_string();

        let _ = self
            .conn
            .execute(
                "INSERT INTO projects (id, workspace_id, title, unit_system, scene_version, is_public, created_at, updated_at)
                 VALUES (?1, ?2, ?3, 'metric', 1, 0, ?4, ?5)",
                params![id.as_str(), workspace_id.as_str(), title.as_str(), now, now],
            )
            .await;

        Project {
            id,
            workspace_id,
            title,
            unit_system: "metric".into(),
            scene_version: 1,
            scene: None,
            share_slug: None,
            is_public: false,
            updated_at: now,
        }
    }

    async fn update_scene(
        &self,
        id: &str,
        expected_version: u64,
        scene: SceneDocument,
    ) -> Result<Project, RepositoryError> {
        let current = self.get(id).await?;
        if current.scene_version != expected_version {
            return Err(RepositoryError::Conflict {
                current_version: current.scene_version,
                updated_at: current.updated_at,
            });
        }

        let scene_json = serde_json::to_string(&scene).unwrap_or_else(|_| "{}".to_string());
        let next_version = (expected_version + 1) as i64;
        let now = now_unix_ms();

        let affected = self
            .conn
            .execute(
                "UPDATE projects
                 SET scene_version = ?1, scene_json = ?2, updated_at = ?3
                 WHERE id = ?4 AND scene_version = ?5",
                params![next_version, scene_json, now, id, expected_version as i64],
            )
            .await
            .map_err(|_| RepositoryError::NotFound)?;

        if affected == 0 {
            let latest = self.get(id).await?;
            return Err(RepositoryError::Conflict {
                current_version: latest.scene_version,
                updated_at: latest.updated_at,
            });
        }

        Ok(Project {
            scene_version: next_version as u64,
            scene: Some(scene),
            updated_at: now,
            ..current
        })
    }

    async fn set_share(&self, id: &str, is_public: bool) -> Result<Project, RepositoryError> {
        let current = self.get(id).await?;
        let share_slug = if is_public {
            current.share_slug.clone().or_else(|| {
                let short = Uuid::now_v7().simple().to_string();
                Some(format!("p-{}", &short[short.len() - 10..]))
            })
        } else {
            current.share_slug.clone()
        };
        let now = now_unix_ms();
        let is_public_int: i64 = if is_public { 1 } else { 0 };

        let _ = self
            .conn
            .execute(
                "UPDATE projects
                 SET is_public = ?1, share_slug = ?2, updated_at = ?3
                 WHERE id = ?4",
                params![is_public_int, share_slug.clone(), now, id],
            )
            .await
            .map_err(|_| RepositoryError::NotFound)?;

        Ok(Project {
            share_slug,
            is_public,
            updated_at: now,
            ..current
        })
    }
}

#[async_trait]
impl AssetRepository for LibSqlRepositories {
    async fn list(&self, workspace_id: &str, category: Option<&str>) -> Vec<Asset> {
        let query_res = match category {
            Some(cat) => {
                self.conn
                    .query(
                        "SELECT id, workspace_id, name, type, category, glb_r2_key
                         FROM assets
                         WHERE (workspace_id IS NULL OR workspace_id = ?1) AND category = ?2
                         ORDER BY created_at DESC",
                        params![workspace_id, cat],
                    )
                    .await
            }
            None => {
                self.conn
                    .query(
                        "SELECT id, workspace_id, name, type, category, glb_r2_key
                         FROM assets
                         WHERE (workspace_id IS NULL OR workspace_id = ?1)
                         ORDER BY created_at DESC",
                        params![workspace_id],
                    )
                    .await
            }
        };

        let Ok(mut rows) = query_res else {
            return vec![];
        };

        let mut items = Vec::new();
        while let Ok(Some(row)) = rows.next().await {
            if let (Ok(id), Ok(ws), Ok(name), Ok(asset_type), Ok(cat), Ok(object_key)) = (
                row.get::<String>(0),
                row.get::<Option<String>>(1),
                row.get::<String>(2),
                row.get::<String>(3),
                row.get::<String>(4),
                row.get::<Option<String>>(5),
            ) {
                items.push(Asset {
                    id,
                    workspace_id: ws,
                    name,
                    asset_type,
                    category: cat,
                    object_key,
                });
            }
        }
        items
    }

    async fn register_asset(
        &self,
        workspace_id: String,
        name: String,
        asset_type: String,
        category: String,
        object_key: String,
    ) -> Asset {
        self.ensure_workspace(&workspace_id).await;
        let id = Uuid::now_v7().to_string();
        let now = now_unix_ms();

        let _ = self
            .conn
            .execute(
                "INSERT INTO assets (id, workspace_id, type, name, category, glb_r2_key, is_published, created_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, 1, ?7)",
                params![
                    id.as_str(),
                    workspace_id.as_str(),
                    asset_type.as_str(),
                    name.as_str(),
                    category.as_str(),
                    object_key.as_str(),
                    now
                ],
            )
            .await;

        Asset {
            id,
            workspace_id: Some(workspace_id),
            name,
            asset_type,
            category,
            object_key: Some(object_key),
        }
    }
}

#[async_trait]
impl RenderJobRepository for LibSqlRepositories {
    async fn create_or_get_by_idempotency(&self, job: RenderJob) -> (RenderJob, bool) {
        self.ensure_workspace(&job.workspace_id).await;
        self.ensure_user(&job.requested_by).await;

        if let Some(key) = &job.idempotency_key {
            if let Ok(mut rows) = self
                .conn
                .query(
                    "SELECT id, project_id, workspace_id, requested_by, idempotency_key, job_type, lighting_json, status, progress, output_r2_key, cost_credits, created_at, finished_at
                     FROM render_jobs
                     WHERE workspace_id = ?1 AND idempotency_key = ?2
                     LIMIT 1",
                    params![job.workspace_id.as_str(), key.as_str()],
                )
                .await
            {
                if let Ok(Some(row)) = rows.next().await {
                    if let Some(existing) = Self::row_to_render_job(&row) {
                        return (existing, false);
                    }
                }
            }
        }

        let lighting_json = serde_json::json!({ "preset": job.lighting_preset }).to_string();
        let _ = self
            .conn
            .execute(
                "INSERT INTO render_jobs
                 (id, project_id, workspace_id, requested_by, idempotency_key, job_type, camera_json, lighting_json, status, progress, output_r2_key, cost_credits, created_at, finished_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, '{}', ?7, ?8, ?9, ?10, ?11, ?12, ?13)",
                params![
                    job.id.as_str(),
                    job.project_id.as_str(),
                    job.workspace_id.as_str(),
                    job.requested_by.as_str(),
                    job.idempotency_key.clone(),
                    job.job_type.as_str(),
                    lighting_json,
                    job.status.as_str(),
                    job.progress as i64,
                    job.output_url.clone(),
                    job.cost_credits as i64,
                    job.created_at,
                    job.finished_at
                ],
            )
            .await;

        (job, true)
    }

    async fn get_render_job(&self, id: &str) -> Result<RenderJob, RepositoryError> {
        let mut rows = self
            .conn
            .query(
                "SELECT id, project_id, workspace_id, requested_by, idempotency_key, job_type, lighting_json, status, progress, output_r2_key, cost_credits, created_at, finished_at
                 FROM render_jobs
                 WHERE id = ?1
                 LIMIT 1",
                params![id],
            )
            .await
            .map_err(|_| RepositoryError::NotFound)?;

        match rows.next().await {
            Ok(Some(row)) => Self::row_to_render_job(&row).ok_or(RepositoryError::NotFound),
            _ => Err(RepositoryError::NotFound),
        }
    }
}
