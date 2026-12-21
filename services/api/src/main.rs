pub mod auth;
pub mod domain;
pub mod error;
pub mod infra;
pub mod repositories;
pub mod storage;

use auth::{extract_auth, require_editor_role, require_workspace_access};
use axum::{
    Json, Router,
    extract::{Path, Query, State},
    http::{HeaderMap, StatusCode},
    routing::{get, patch, post},
};
use error::{AppError, ErrorBody, ErrorEnvelope};
use repositories::{
    Asset, AssetRepository, Project, ProjectRepository, RepositoryError, SharedRepositories,
};
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use storage::{SharedStorage, StubObjectStorage, build_object_key, validate_upload_request};
use tower_http::{compression::CompressionLayer, cors::CorsLayer, trace::TraceLayer};
use utoipa::{OpenApi, ToSchema};

#[derive(Clone)]
pub struct AppState {
    pub repositories: SharedRepositories,
    pub storage: SharedStorage,
}

#[derive(Debug, Serialize, ToSchema)]
pub struct HealthResponse {
    pub status: String,
}

#[derive(Debug, Deserialize, ToSchema)]
pub struct CreateProjectRequest {
    pub title: String,
    pub workspace_id: String,
}

#[derive(Debug, Deserialize, ToSchema)]
pub struct SceneUpdateRequest {
    pub expected_version: u64,
    pub scene: domain::scene::SceneDocument,
}

#[derive(Debug, Deserialize, ToSchema)]
pub struct ShareProjectRequest {
    pub is_public: bool,
}

#[derive(Debug, Serialize, ToSchema)]
pub struct ShareProjectResponse {
    pub project_id: String,
    pub is_public: bool,
    pub share_slug: Option<String>,
    pub share_url: Option<String>,
}

#[derive(Debug, Deserialize)]
struct AssetQuery {
    category: Option<String>,
}

#[derive(Debug, Deserialize, ToSchema)]
pub struct PresignUploadRequest {
    pub filename: String,
    pub content_type: String,
    pub size_bytes: u64,
}

#[derive(Debug, Serialize, ToSchema)]
pub struct PresignUploadResponse {
    pub upload_url: String,
    pub object_key: String,
    pub expires_in_secs: u64,
    pub public_url: String,
}

#[derive(Debug, Deserialize, ToSchema)]
pub struct CompleteUploadRequest {
    pub name: String,
    pub asset_type: String,
    pub category: String,
    pub object_key: String,
}

#[derive(OpenApi)]
#[openapi(
    info(
        title = "My 3D Studio API",
        version = "0.1.0",
        description = "Backend API for 2D/3D interior design platform"
    ),
    paths(
        health,
        list_projects,
        create_project,
        get_project,
        update_scene,
        share_project,
        get_shared_project,
        list_assets,
        presign_upload,
        complete_upload
    ),
    components(schemas(
        HealthResponse,
        ErrorBody,
        ErrorEnvelope,
        Project,
        Asset,
        CreateProjectRequest,
        SceneUpdateRequest,
        ShareProjectRequest,
        ShareProjectResponse,
        PresignUploadRequest,
        PresignUploadResponse,
        CompleteUploadRequest,
        domain::scene::SceneDocument,
        domain::scene::Floor,
        domain::scene::SceneNode,
        domain::scene::Wall,
        domain::scene::Opening,
        domain::scene::OpeningType,
        domain::scene::Room,
        domain::scene::SceneObject,
        domain::scene::Environment
    ))
)]
pub struct ApiDoc;

pub fn app(state: AppState) -> Router {
    Router::new()
        .route("/health", get(health))
        .route("/api/v1/projects", get(list_projects).post(create_project))
        .route("/api/v1/projects/{id}", get(get_project))
        .route("/api/v1/projects/{id}/scene", patch(update_scene))
        .route("/api/v1/projects/{id}/share", post(share_project))
        .route("/api/v1/share/{slug}", get(get_shared_project))
        .route("/api/v1/assets", get(list_assets))
        .route("/api/v1/assets/presign-upload", post(presign_upload))
        .route("/api/v1/assets/complete-upload", post(complete_upload))
        .route("/api/v1/openapi.json", get(openapi_json))
        .layer(CompressionLayer::new())
        .layer(CorsLayer::permissive())
        .layer(TraceLayer::new_for_http())
        .with_state(state)
}

pub async fn initialize_database() -> Result<(), libsql::Error> {
    let _ = infra::connect_local_or_turso().await?;
    Ok(())
}

async fn openapi_json() -> Json<utoipa::openapi::OpenApi> {
    Json(ApiDoc::openapi())
}

#[utoipa::path(
    get,
    path = "/health",
    responses((status = 200, description = "Service is healthy", body = HealthResponse))
)]
async fn health() -> Json<HealthResponse> {
    Json(HealthResponse {
        status: "ok".to_string(),
    })
}

#[utoipa::path(
    get,
    path = "/api/v1/projects",
    responses(
        (status = 200, description = "Workspace projects", body = [Project]),
        (status = 401, description = "Unauthorized", body = ErrorEnvelope)
    )
)]
async fn list_projects(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Result<Json<Vec<Project>>, AppError> {
    let auth = extract_auth(&headers)?;
    Ok(Json(
        ProjectRepository::list_for_workspace(&*state.repositories, &auth.workspace_id).await,
    ))
}

#[utoipa::path(
    post,
    path = "/api/v1/projects",
    request_body = CreateProjectRequest,
    responses(
        (status = 201, description = "Project created", body = Project),
        (status = 400, description = "Validation error", body = ErrorEnvelope),
        (status = 401, description = "Unauthorized", body = ErrorEnvelope),
        (status = 403, description = "Forbidden", body = ErrorEnvelope)
    )
)]
async fn create_project(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(payload): Json<CreateProjectRequest>,
) -> Result<(StatusCode, Json<Project>), AppError> {
    let auth = extract_auth(&headers)?;
    require_editor_role(&auth)?;
    require_workspace_access(&auth, &payload.workspace_id)?;

    let title = payload.title.trim();
    if title.is_empty() || title.len() > 160 {
        return Err(AppError::bad_request(
            "Project title must be between 1 and 160 characters.",
        ));
    }

    let project = state
        .repositories
        .create(title.to_string(), payload.workspace_id)
        .await;
    Ok((StatusCode::CREATED, Json(project)))
}

#[utoipa::path(
    get,
    path = "/api/v1/projects/{id}",
    params(("id" = String, Path, description = "Project ID")),
    responses(
        (status = 200, description = "Project details", body = Project),
        (status = 401, description = "Unauthorized", body = ErrorEnvelope),
        (status = 403, description = "Forbidden", body = ErrorEnvelope),
        (status = 404, description = "Not found", body = ErrorEnvelope)
    )
)]
async fn get_project(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(id): Path<String>,
) -> Result<Json<Project>, AppError> {
    let auth = extract_auth(&headers)?;
    let project = state
        .repositories
        .get(&id)
        .await
        .map_err(map_repository_error)?;
    require_workspace_access(&auth, &project.workspace_id)?;
    Ok(Json(project))
}

#[utoipa::path(
    patch,
    path = "/api/v1/projects/{id}/scene",
    params(("id" = String, Path, description = "Project ID")),
    request_body = SceneUpdateRequest,
    responses(
        (status = 200, description = "Scene updated", body = Project),
        (status = 401, description = "Unauthorized", body = ErrorEnvelope),
        (status = 403, description = "Forbidden", body = ErrorEnvelope),
        (status = 404, description = "Not found", body = ErrorEnvelope),
        (status = 409, description = "Version conflict", body = ErrorEnvelope)
    )
)]
async fn update_scene(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(id): Path<String>,
    Json(payload): Json<SceneUpdateRequest>,
) -> Result<Json<Project>, AppError> {
    let auth = extract_auth(&headers)?;
    require_editor_role(&auth)?;
    let existing = state
        .repositories
        .get(&id)
        .await
        .map_err(map_repository_error)?;
    require_workspace_access(&auth, &existing.workspace_id)?;

    let updated = state
        .repositories
        .update_scene(&id, payload.expected_version, payload.scene)
        .await
        .map_err(map_repository_error)?;
    Ok(Json(updated))
}

#[utoipa::path(
    post,
    path = "/api/v1/projects/{id}/share",
    params(("id" = String, Path, description = "Project ID")),
    request_body = ShareProjectRequest,
    responses(
        (status = 200, description = "Share settings updated", body = ShareProjectResponse),
        (status = 401, description = "Unauthorized", body = ErrorEnvelope),
        (status = 403, description = "Forbidden", body = ErrorEnvelope),
        (status = 404, description = "Not found", body = ErrorEnvelope)
    )
)]
async fn share_project(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(id): Path<String>,
    Json(payload): Json<ShareProjectRequest>,
) -> Result<Json<ShareProjectResponse>, AppError> {
    let auth = extract_auth(&headers)?;
    require_editor_role(&auth)?;
    let existing = state
        .repositories
        .get(&id)
        .await
        .map_err(map_repository_error)?;
    require_workspace_access(&auth, &existing.workspace_id)?;

    let updated = state
        .repositories
        .set_share(&id, payload.is_public)
        .await
        .map_err(map_repository_error)?;
    let share_url = updated
        .share_slug
        .as_ref()
        .filter(|_| updated.is_public)
        .map(|slug| format!("/share/{slug}"));

    Ok(Json(ShareProjectResponse {
        project_id: updated.id,
        is_public: updated.is_public,
        share_slug: updated.share_slug,
        share_url,
    }))
}

#[utoipa::path(
    get,
    path = "/api/v1/share/{slug}",
    params(("slug" = String, Path, description = "Public share slug")),
    responses(
        (status = 200, description = "Public read-only project", body = Project),
        (status = 404, description = "Not found", body = ErrorEnvelope)
    )
)]
async fn get_shared_project(
    State(state): State<AppState>,
    Path(slug): Path<String>,
) -> Result<Json<Project>, AppError> {
    let project = state
        .repositories
        .get_by_share_slug(&slug)
        .await
        .map_err(map_repository_error)?;
    Ok(Json(project))
}

#[utoipa::path(
    get,
    path = "/api/v1/assets",
    params(("category" = Option<String>, Query, description = "Optional category filter")),
    responses(
        (status = 200, description = "Available assets", body = [Asset]),
        (status = 401, description = "Unauthorized", body = ErrorEnvelope)
    )
)]
async fn list_assets(
    State(state): State<AppState>,
    headers: HeaderMap,
    Query(query): Query<AssetQuery>,
) -> Result<Json<Vec<Asset>>, AppError> {
    let auth = extract_auth(&headers)?;
    Ok(Json(
        AssetRepository::list(
            &*state.repositories,
            &auth.workspace_id,
            query.category.as_deref(),
        )
        .await,
    ))
}

#[utoipa::path(
    post,
    path = "/api/v1/assets/presign-upload",
    request_body = PresignUploadRequest,
    responses(
        (status = 200, description = "Presigned upload URL issued", body = PresignUploadResponse),
        (status = 400, description = "Validation error", body = ErrorEnvelope),
        (status = 401, description = "Unauthorized", body = ErrorEnvelope),
        (status = 403, description = "Forbidden", body = ErrorEnvelope)
    )
)]
async fn presign_upload(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(payload): Json<PresignUploadRequest>,
) -> Result<Json<PresignUploadResponse>, AppError> {
    let auth = extract_auth(&headers)?;
    require_editor_role(&auth)?;
    let scope =
        validate_upload_request(&payload.filename, &payload.content_type, payload.size_bytes)?;
    let object_key = build_object_key(&auth.workspace_id, scope, &payload.filename);
    let presigned = state
        .storage
        .presign_upload(&object_key, &payload.content_type, 300)
        .await?;

    Ok(Json(PresignUploadResponse {
        upload_url: presigned.upload_url,
        object_key: presigned.object_key,
        expires_in_secs: presigned.expires_in_secs,
        public_url: presigned.public_url,
    }))
}

#[utoipa::path(
    post,
    path = "/api/v1/assets/complete-upload",
    request_body = CompleteUploadRequest,
    responses(
        (status = 201, description = "Asset registered", body = Asset),
        (status = 400, description = "Validation error", body = ErrorEnvelope),
        (status = 401, description = "Unauthorized", body = ErrorEnvelope),
        (status = 403, description = "Forbidden", body = ErrorEnvelope)
    )
)]
async fn complete_upload(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(payload): Json<CompleteUploadRequest>,
) -> Result<(StatusCode, Json<Asset>), AppError> {
    let auth = extract_auth(&headers)?;
    require_editor_role(&auth)?;

    let expected_prefix = format!("workspaces/{}/", auth.workspace_id);
    if !payload.object_key.starts_with(&expected_prefix) {
        return Err(AppError::forbidden(
            "Object key does not belong to your workspace.",
        ));
    }
    if payload.name.trim().is_empty() {
        return Err(AppError::bad_request("Asset name is required."));
    }
    if !matches!(payload.asset_type.as_str(), "model" | "material" | "hdr") {
        return Err(AppError::bad_request(
            "asset_type must be one of: model, material, hdr.",
        ));
    }

    let asset = state
        .repositories
        .register_asset(
            auth.workspace_id,
            payload.name.trim().to_string(),
            payload.asset_type,
            payload.category.trim().to_string(),
            payload.object_key,
        )
        .await;
    Ok((StatusCode::CREATED, Json(asset)))
}

fn map_repository_error(error: RepositoryError) -> AppError {
    match error {
        RepositoryError::NotFound => AppError::not_found("Resource not found."),
        RepositoryError::Conflict {
            current_version,
            updated_at,
        } => AppError::conflict(current_version, updated_at),
    }
}

#[tokio::main]
async fn main() {
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "info,api=debug,tower_http=info".into()),
        )
        .init();

    let port = std::env::var("API_PORT").unwrap_or_else(|_| "8080".to_string());
    let addr = format!("0.0.0.0:{port}");

    let state = AppState {
        repositories: Arc::new(repositories::MemoryRepositories::default()),
        storage: Arc::new(StubObjectStorage::default()),
    };

    let listener = tokio::net::TcpListener::bind(&addr)
        .await
        .expect("bind API listener");
    tracing::info!("API server listening on http://{addr}");
    axum::serve(listener, app(state)).await.expect("serve API");
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::{
        body::{Body, to_bytes},
        http::{Request, StatusCode},
    };
    use tower::util::ServiceExt;

    fn test_state() -> AppState {
        AppState {
            repositories: Arc::new(repositories::MemoryRepositories::default()),
            storage: Arc::new(StubObjectStorage::default()),
        }
    }

    fn auth_header(token: &str) -> String {
        format!("Bearer {token}")
    }

    #[tokio::test]
    async fn health_endpoint_is_available() {
        let response = app(test_state())
            .oneshot(
                Request::builder()
                    .uri("/health")
                    .body(Body::empty())
                    .expect("request"),
            )
            .await
            .expect("response");
        assert_eq!(response.status(), StatusCode::OK);
    }

    #[tokio::test]
    async fn projects_require_auth() {
        let response = app(test_state())
            .oneshot(
                Request::builder()
                    .uri("/api/v1/projects")
                    .body(Body::empty())
                    .expect("request"),
            )
            .await
            .expect("response");
        assert_eq!(response.status(), StatusCode::UNAUTHORIZED);
    }

    #[tokio::test]
    async fn viewer_cannot_create_project_and_cross_workspace_is_forbidden() {
        let state = test_state();
        let existing = state
            .repositories
            .create("Secret Home".into(), "ws-a".into())
            .await;

        let viewer_create = Request::builder()
            .method("POST")
            .uri("/api/v1/projects")
            .header("authorization", auth_header("u1:ws-a:viewer"))
            .header("content-type", "application/json")
            .body(Body::from(r#"{"title":"No Access","workspace_id":"ws-a"}"#))
            .expect("request");
        let res = app(state.clone())
            .oneshot(viewer_create)
            .await
            .expect("res");
        assert_eq!(res.status(), StatusCode::FORBIDDEN);

        let cross_ws = Request::builder()
            .uri(format!("/api/v1/projects/{}", existing.id))
            .header("cookie", "access_token=u2:ws-b:owner")
            .body(Body::empty())
            .expect("request");
        let res = app(state).oneshot(cross_ws).await.expect("res");
        assert_eq!(res.status(), StatusCode::FORBIDDEN);
    }

    #[tokio::test]
    async fn project_scene_update_rejects_stale_version_with_envelope() {
        let state = test_state();
        let project = state
            .repositories
            .create("Test".into(), "ws-1".into())
            .await;
        let request = Request::builder()
            .method("PATCH")
            .uri(format!("/api/v1/projects/{}/scene", project.id))
            .header("authorization", auth_header("u1:ws-1:editor"))
            .header("content-type", "application/json")
            .body(
                Body::from(
                    r#"{"expected_version":2,"scene":{"schemaVersion":1,"unit":"m","floors":[],"environment":{"hdrPreset":"daylight","exposure":1,"sunAzimuth":0}}}"#
                )
            )
            .expect("request");
        let response = app(state).oneshot(request).await.expect("response");
        assert_eq!(response.status(), StatusCode::CONFLICT);
        let bytes = to_bytes(response.into_body(), usize::MAX)
            .await
            .expect("body");
        let json: serde_json::Value = serde_json::from_slice(&bytes).expect("json");
        assert_eq!(json["error"]["code"], "VERSION_CONFLICT");
        assert_eq!(json["error"]["details"]["currentVersion"], 1);
    }

    #[tokio::test]
    async fn share_link_allows_public_read() {
        let state = test_state();
        let project = state
            .repositories
            .create("Showroom".into(), "ws-1".into())
            .await;
        let share_req = Request::builder()
            .method("POST")
            .uri(format!("/api/v1/projects/{}/share", project.id))
            .header("authorization", auth_header("u1:ws-1:owner"))
            .header("content-type", "application/json")
            .body(Body::from(r#"{"is_public":true}"#))
            .expect("request");
        let res = app(state.clone()).oneshot(share_req).await.expect("res");
        assert_eq!(res.status(), StatusCode::OK);
        let bytes = to_bytes(res.into_body(), usize::MAX).await.expect("body");
        let body: serde_json::Value = serde_json::from_slice(&bytes).expect("json");
        let slug = body["share_slug"].as_str().expect("slug");

        let public_get = Request::builder()
            .uri(format!("/api/v1/share/{slug}"))
            .body(Body::empty())
            .expect("request");
        let res = app(state).oneshot(public_get).await.expect("res");
        assert_eq!(res.status(), StatusCode::OK);
    }

    #[tokio::test]
    async fn presign_upload_validates_mime_and_registers_asset() {
        let state = test_state();
        let bad_req = Request::builder()
            .method("POST")
            .uri("/api/v1/assets/presign-upload")
            .header("authorization", auth_header("u1:ws-1:editor"))
            .header("content-type", "application/json")
            .body(
                Body::from(
                    r#"{"filename":"sofa.exe","content_type":"application/octet-stream","size_bytes":100}"#
                )
            )
            .expect("request");
        let res = app(state.clone()).oneshot(bad_req).await.expect("res");
        assert_eq!(res.status(), StatusCode::BAD_REQUEST);

        let good_req = Request::builder()
            .method("POST")
            .uri("/api/v1/assets/presign-upload")
            .header("authorization", auth_header("u1:ws-1:editor"))
            .header("content-type", "application/json")
            .body(Body::from(
                r#"{"filename":"sofa.glb","content_type":"model/gltf-binary","size_bytes":1024}"#,
            ))
            .expect("request");
        let res = app(state.clone()).oneshot(good_req).await.expect("res");
        assert_eq!(res.status(), StatusCode::OK);
        let bytes = to_bytes(res.into_body(), usize::MAX).await.expect("body");
        let body: serde_json::Value = serde_json::from_slice(&bytes).expect("json");
        let object_key = body["object_key"].as_str().expect("object_key");

        let complete_req = Request::builder()
            .method("POST")
            .uri("/api/v1/assets/complete-upload")
            .header("authorization", auth_header("u1:ws-1:editor"))
            .header("content-type", "application/json")
            .body(
                Body::from(
                    format!(
                        r#"{{"name":"Modern Sofa","asset_type":"model","category":"seating","object_key":"{object_key}"}}"#
                    )
                )
            )
            .expect("request");
        let res = app(state).oneshot(complete_req).await.expect("res");
        assert_eq!(res.status(), StatusCode::CREATED);
    }

    #[tokio::test]
    async fn openapi_spec_exposes_all_v1_paths() {
        let response = app(test_state())
            .oneshot(
                Request::builder()
                    .uri("/api/v1/openapi.json")
                    .body(Body::empty())
                    .expect("request"),
            )
            .await
            .expect("response");
        assert_eq!(response.status(), StatusCode::OK);
        let bytes = to_bytes(response.into_body(), usize::MAX)
            .await
            .expect("body");
        let doc: serde_json::Value = serde_json::from_slice(&bytes).expect("json");
        assert!(doc["paths"]["/api/v1/projects/{id}/share"].is_object());
        assert!(doc["paths"]["/api/v1/assets/presign-upload"].is_object());
    }
}
