---
name: rust-axum-api
description: Use when creating or modifying Rust Axum backend routes, domain types, repository traits, authentication middleware, error handling, or OpenAPI specs in services/api.
---

# Rust Axum Backend Standards

## Architecture

- Separate layers cleanly: `routes/` (HTTP + extractors) → `services/` (business rules, quota, version checks) → `repositories/` (async traits) → `infra/` (Turso `libsql`, Neon `sqlx`, R2 `aws-sdk-s3`, Redis).
- Keep all database queries inside `repositories/` or `infra/`; handlers never execute raw SQL.

## Required Patterns

- **Errors:** Define a single `AppError` enum implementing `IntoResponse` that emits the standard envelope from `docs/API_AND_SCHEMA_CONVENTIONS.md`. Never use `.unwrap()` or `.expect()` in request paths.
- **IDs & Time:** Generate `UUIDv7` IDs and store UTC Unix milliseconds (`i64`).
- **Concurrency:** `PATCH /projects/{id}/scene` must compare `expected_version` atomically in the `UPDATE ... WHERE id = ? AND scene_version = ?` query and return `409 Conflict` when 0 rows update.
- **Idempotency:** Support `Idempotency-Key` on `POST /renders` to prevent duplicate credit deductions.
- **Validation:** Validate request payloads with `validator` (bounds on dimensions, file sizes, MIME types, pagination limits).
- **OpenAPI:** Annotate every public endpoint and DTO with `utoipa`. Keep `scene.rs` strictly aligned with `packages/scene-schema`.

## Testing

- Write unit tests for geometry/BOM/version logic and Axum integration tests (`tower::ServiceExt::oneshot`) covering happy path, `401`, `403`, `404`, and `409 Conflict`.
