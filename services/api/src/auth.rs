use crate::error::AppError;
use axum::http::{HeaderMap, header};
use serde::{Deserialize, Serialize};
use std::time::{SystemTime, UNIX_EPOCH};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum WorkspaceRole {
    Owner,
    Admin,
    Editor,
    Viewer,
}

impl WorkspaceRole {
    pub fn can_edit(self) -> bool {
        matches!(self, Self::Owner | Self::Admin | Self::Editor)
    }

    pub fn can_manage(self) -> bool {
        matches!(self, Self::Owner | Self::Admin)
    }

    pub fn parse(raw: &str) -> Option<Self> {
        match raw.trim().to_ascii_lowercase().as_str() {
            "owner" => Some(Self::Owner),
            "admin" => Some(Self::Admin),
            "editor" => Some(Self::Editor),
            "viewer" => Some(Self::Viewer),
            _ => None,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AuthContext {
    pub user_id: String,
    pub workspace_id: String,
    pub role: WorkspaceRole,
}

pub fn now_unix_ms() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0)
}

/// Extracts auth context from either:
/// 1. `Authorization: Bearer <user_id>:<workspace_id>:<role>` (dev/integration token format)
/// 2. HttpOnly `Cookie: access_token=<user_id>:<workspace_id>:<role>`
///
/// NOTE: Replace `parse_token` with HS256/EdDSA JWT verification (`jsonwebtoken`)
/// using `JWT_SECRET` before enabling production traffic.
pub fn extract_auth(headers: &HeaderMap) -> Result<AuthContext, AppError> {
    let raw_token = extract_bearer(headers)
        .or_else(|| extract_cookie(headers, "access_token"))
        .ok_or_else(|| AppError::unauthorized("Missing authentication token."))?;

    parse_token(raw_token)
}

fn extract_bearer(headers: &HeaderMap) -> Option<&str> {
    let value = headers.get(header::AUTHORIZATION)?.to_str().ok()?;
    value
        .strip_prefix("Bearer ")
        .or_else(|| value.strip_prefix("bearer "))
        .map(str::trim)
        .filter(|s| !s.is_empty())
}

fn extract_cookie<'a>(headers: &'a HeaderMap, name: &str) -> Option<&'a str> {
    for value in headers.get_all(header::COOKIE).iter() {
        let Ok(cookie_header) = value.to_str() else {
            continue;
        };
        for part in cookie_header.split(';') {
            let trimmed = part.trim();
            if let Some((k, v)) = trimmed.split_once('=')
                && k.trim() == name
                && !v.trim().is_empty()
            {
                return Some(v.trim());
            }
        }
    }
    None
}

fn parse_token(token: &str) -> Result<AuthContext, AppError> {
    let mut parts = token.split(':');
    let user_id = parts
        .next()
        .filter(|s| !s.is_empty())
        .ok_or_else(|| AppError::unauthorized("Invalid token format."))?;
    let workspace_id = parts
        .next()
        .filter(|s| !s.is_empty())
        .ok_or_else(|| AppError::unauthorized("Invalid token format."))?;
    let role_str = parts
        .next()
        .filter(|s| !s.is_empty())
        .ok_or_else(|| AppError::unauthorized("Invalid token format."))?;
    if parts.next().is_some() {
        return Err(AppError::unauthorized("Invalid token format."));
    }
    let role = WorkspaceRole::parse(role_str)
        .ok_or_else(|| AppError::unauthorized("Invalid workspace role in token."))?;

    Ok(AuthContext {
        user_id: user_id.to_string(),
        workspace_id: workspace_id.to_string(),
        role,
    })
}

pub fn require_workspace_access(auth: &AuthContext, workspace_id: &str) -> Result<(), AppError> {
    if auth.workspace_id != workspace_id {
        return Err(AppError::forbidden(
            "You do not have access to this workspace.",
        ));
    }
    Ok(())
}

pub fn require_editor_role(auth: &AuthContext) -> Result<(), AppError> {
    if !auth.role.can_edit() {
        return Err(AppError::forbidden(
            "Editor, admin, or owner role is required.",
        ));
    }
    Ok(())
}
