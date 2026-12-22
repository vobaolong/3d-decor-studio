---
name: rust-axum-api
description: Use when creating or modifying Node.js + Hono backend routes, domain schemas, repository interfaces, authentication middleware, error handling, or OpenAPI specs in services/api. (Legacy skill name; backend was ported from Rust/axum to Hono on 2026-12-22.)
---

# Node.js + Hono Backend Standards

## Architecture

- Layers: `src/routes/definitions.ts` (route definitions + zod schemas) → `src/app.ts` (handlers, auth guards) → `src/repositories.ts` / `src/libsql_repo.ts` (data access behind the `StudioRepositories` interface) → `src/storage.ts` (R2 presign stub).
- Keep all database queries inside the repository implementations; handlers never execute raw SQL.

## Required Patterns

- **Errors:** Throw the shared `AppError` class (`src/error.ts`) which emits the standard envelope from `docs/API_AND_SCHEMA_CONVENTIONS.md` via `app.onError`. Never leak raw errors to clients.
- **IDs & Time:** Generate `UUIDv7` IDs (`uuid` package `v7`) and store UTC Unix milliseconds (`Date.now()`).
- **Concurrency:** `PATCH /projects/{id}/scene` must compare `expected_version` atomically in the `UPDATE ... WHERE id = ? AND scene_version = ?` query and return `409 Conflict` with `VERSION_CONFLICT` details when 0 rows update.
- **Idempotency:** Honor `Idempotency-Key` on `POST /renders` (scoped per workspace) to prevent duplicate credit deductions.
- **Validation:** Validate every request payload with zod schemas (`@hono/zod-openapi`); bounds on dimensions, file sizes, MIME types.
- **OpenAPI:** Every public endpoint and DTO is defined with `createRoute` + zod in `src/routes/definitions.ts`; spec exports at `GET /api/v1/openapi.json`. Keep `src/domain/scene.ts` strictly aligned with `packages/scene-schema`.

## Testing

- Write unit tests for geometry/BOM/version logic and integration tests via `app.request(...)` (Hono's built-in fetch-based testing) covering happy path, `401`, `403`, `404`, and `409 Conflict`. Run with `npm test` (vitest) inside `services/api`.
