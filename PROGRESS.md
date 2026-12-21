# Project Execution Progress

**Current Phase:** Phase 1 — Rust Backend API, DB & R2 Storage (awaiting local verification)
**Active Database Choice:** `Turso (libSQL)`
**Last Updated:** 2026-12-21

## Phase Status Summary

| Phase | Name | Status | Exit Gate Verified |
| :--- | :--- | :--- | :--- |
| **Phase 0** | Monorepo Foundation & Shared Contracts | `complete` | Yes |
| **Phase 1** | Rust Backend API, DB & R2 Storage | `in_progress` | Pending local test run |
| **Phase 2** | 2D Floor Planner & 2D→3D Engine | `pending` | No |
| **Phase 3** | Catalog, Furnish Gizmos, Materials & Share | `pending` | No |
| **Phase 4** | Polish, Performance Hardening & Cloud Render (V1) | `pending` | No |

## Task Log

- `[x]` P0.1 — Initialize `pnpm` monorepo (`apps/web`, `packages/scene-schema`) + Cargo workspace (`services/api`) + root `.gitignore`.
- `[x]` P0.2 — Next.js App Router, Tailwind CSS v4, `shadcn/ui`, Zinc Dark/Light theme tokens, `tabular-nums`, 3D/state deps, `@studio/scene-schema`.
- `[x]` P0.3 — Canonical `SceneDocument` v1 schema in Zod (`packages/scene-schema`) and Rust `serde` (`services/api/src/domain/scene.rs`).
- `[x]` P0.4 — CI workflow (`.github/workflows/ci.yml`).
- `[x]` P1.1 — SQL migrations (`services/api/migrations/0001_init.sql`).
- `[x]` P1.2 — Repository traits, in-memory mocks, and Turso/libSQL bootstrap (`services/api/src/repositories.rs`, `services/api/src/infra.rs`).
- `[x]` P1.3 — Auth extractor (Bearer / HttpOnly cookie) and workspace RBAC guard (`services/api/src/auth.rs`).
- `[x]` P1.4 — Standard `AppError` envelope (`services/api/src/error.rs`), project CRUD, optimistic `409 Conflict`, share link (`POST /api/v1/projects/{id}/share`, `GET /api/v1/share/{slug}`).
- `[x]` P1.5 — ObjectStorage trait, stub R2 presigner, upload validator (`services/api/src/storage.rs`), `presign-upload` & `complete-upload` endpoints.
- `[x]` P1.6 — Full `utoipa` OpenAPI `/api/v1/openapi.json` + TypeScript API contract & client (`apps/web/lib/api/schema.d.ts`, `apps/web/lib/api/client.ts`).

## Decisions & Notes

- Database locked to **Turso (`libSQL`)**; repository traits remain portable for Neon PostgreSQL.
- `services/api` listens on `API_PORT` (default `8080`) so it does not collide with Next.js on `3000`.
- Next step: run `cargo fmt --all -- --check && cargo test --workspace && pnpm --filter web typecheck` locally to verify Phase 1 Exit Gate, then start Phase 2 (`2D Floor Planner & 2D→3D Engine`).
