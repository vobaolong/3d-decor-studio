# Project Execution Progress

**Current Phase:** Phase 4.2 Implemented (Render Job API + `RenderDialog` UI)
**Active Database Choice:** `Turso (libSQL)`
**Last Updated:** 2026-12-21

## Phase Status Summary

| Phase | Name | Status | Exit Gate Verified |
| :--- | :--- | :--- | :--- |
| **Phase 0** | Monorepo Foundation & Shared Contracts | `complete` | Yes |
| **Phase 1** | Rust Backend API, DB & R2 Storage | `complete` | Yes |
| **Phase 2** | 2D Floor Planner & 2D→3D Engine | `complete` | Yes (verified in browser) |
| **Phase 3** | Catalog, Furnish Gizmos, Materials & Share | `complete` | Pending final typecheck |
| **Phase 4** | Performance Hardening, BOM & Cloud Render API | `complete` (local/stub) | Pending final verify |

## Task Log

- `[x]` P0.1–P0.4 — Monorepo, Next.js/Tailwind v4/shadcn, `SceneDocument` v1 schema, CI workflow.
- `[x]` P1.1–P1.6 — SQL migrations, repo traits, Turso/libSQL bootstrap, Auth/RBAC, `AppError` envelope, Share API, R2 presign/stub, `utoipa` OpenAPI, TypeScript client, integration tests.
- `[x]` P2.1–P2.6 — Studio shell, `useSceneStore` + `zundo`, `FloorPlanner2D`, `Viewport3D` (`THREE.Path` holes, procedural furniture), local auto-save, verified live.
- `[x]` P3.1–P3.5 — 3D `TransformControls` gizmo on selected furniture, `Cmd+K` Command Palette, `/projects` template dashboard, `/share/[slug]` public read-only 3D viewer.
- `[x]` P4.1 — `Low Performance Mode` toggle (disables dynamic shadows & lowers DPR).
- `[x]` P4.2 — Cloud Render Job API (`POST /api/v1/projects/{id}/renders` with `Idempotency-Key`, `GET /api/v1/renders/{job_id}`, OpenAPI + test) and frontend `RenderDialog` (resolution/lighting selector, animated progress, live WebGL PNG snapshot download). Live Upstash Redis + GPU worker requires cloud credentials.
- `[x]` P4.3 — BOM calculation engine in both Rust (`services/api/src/bom.rs`) and frontend `BomDialog` with 1-click **CSV Export**.

## Decisions & Notes

- Database locked to **Turso (`libSQL`)**; repository traits remain portable for Neon PostgreSQL.
- `services/api` listens on port `8080`; `apps/web` listens on port `3000`.
- All Phase 0–4 local/stub features run cleanly with zero external cloud credentials needed during local dev.
