use crate::error::AppError;
use async_trait::async_trait;
use std::sync::Arc;
use uuid::Uuid;

pub const MAX_GLB_BYTES: u64 = 25 * 1024 * 1024;
pub const MAX_IMAGE_BYTES: u64 = 15 * 1024 * 1024;

#[derive(Debug, Clone)]
pub struct PresignedUpload {
    pub upload_url: String,
    pub object_key: String,
    pub expires_in_secs: u64,
    pub public_url: String,
}

#[async_trait]
pub trait ObjectStorage: Send + Sync {
    async fn presign_upload(
        &self,
        object_key: &str,
        content_type: &str,
        expires_in_secs: u64,
    ) -> Result<PresignedUpload, AppError>;

    async fn presign_download(
        &self,
        object_key: &str,
        expires_in_secs: u64,
    ) -> Result<String, AppError>;
}

/// Deterministic stub storage used in local dev and automated tests when R2 credentials are absent.
#[derive(Debug, Clone)]
pub struct StubObjectStorage {
    pub public_base_url: String,
}

impl Default for StubObjectStorage {
    fn default() -> Self {
        Self {
            public_base_url: std::env::var("R2_PUBLIC_BASE_URL")
                .unwrap_or_else(|_| "https://assets.local.example".to_string()),
        }
    }
}

#[async_trait]
impl ObjectStorage for StubObjectStorage {
    async fn presign_upload(
        &self,
        object_key: &str,
        content_type: &str,
        expires_in_secs: u64,
    ) -> Result<PresignedUpload, AppError> {
        let base = self.public_base_url.trim_end_matches('/');
        let encoded_ct = content_type.replace('/', "%2F");
        Ok(PresignedUpload {
            upload_url: format!(
                "{base}/upload/{object_key}?contentType={encoded_ct}&expiresIn={expires_in_secs}"
            ),
            object_key: object_key.to_string(),
            expires_in_secs,
            public_url: format!("{base}/{object_key}"),
        })
    }

    async fn presign_download(
        &self,
        object_key: &str,
        expires_in_secs: u64,
    ) -> Result<String, AppError> {
        let base = self.public_base_url.trim_end_matches('/');
        Ok(format!("{base}/{object_key}?expiresIn={expires_in_secs}"))
    }
}

pub type SharedStorage = Arc<dyn ObjectStorage>;

pub fn validate_upload_request(
    filename: &str,
    content_type: &str,
    size_bytes: u64,
) -> Result<&'static str, AppError> {
    let lower = filename.trim().to_ascii_lowercase();
    if lower.is_empty() || lower.contains("..") || lower.contains('/') || lower.contains('\\') {
        return Err(AppError::bad_request("Invalid filename."));
    }

    if lower.ends_with(".glb") || lower.ends_with(".gltf") {
        let ok_mime = matches!(
            content_type,
            "model/gltf-binary" | "model/gltf+json" | "application/octet-stream"
        );
        if !ok_mime {
            return Err(AppError::bad_request(
                "3D model uploads must use model/gltf-binary, model/gltf+json, or application/octet-stream.",
            ));
        }
        if size_bytes == 0 || size_bytes > MAX_GLB_BYTES {
            return Err(AppError::bad_request(
                "3D model size must be between 1 byte and 25 MB.",
            ));
        }
        return Ok("models");
    }

    if lower.ends_with(".png")
        || lower.ends_with(".jpg")
        || lower.ends_with(".jpeg")
        || lower.ends_with(".webp")
    {
        let ok_mime = matches!(content_type, "image/png" | "image/jpeg" | "image/webp");
        if !ok_mime {
            return Err(AppError::bad_request(
                "Image uploads must use image/png, image/jpeg, or image/webp.",
            ));
        }
        if size_bytes == 0 || size_bytes > MAX_IMAGE_BYTES {
            return Err(AppError::bad_request(
                "Image size must be between 1 byte and 15 MB.",
            ));
        }
        return Ok("images");
    }

    Err(AppError::bad_request(
        "Unsupported file extension. Allowed: .glb, .gltf, .png, .jpg, .jpeg, .webp.",
    ))
}

pub fn build_object_key(workspace_id: &str, scope: &str, filename: &str) -> String {
    let id = Uuid::now_v7();
    let safe_name = filename
        .trim()
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || c == '.' || c == '-' || c == '_' {
                c.to_ascii_lowercase()
            } else {
                '_'
            }
        })
        .collect::<String>();
    format!("workspaces/{workspace_id}/{scope}/{id}/{safe_name}")
}
