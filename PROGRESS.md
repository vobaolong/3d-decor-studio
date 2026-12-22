# Project Execution Progress

**Current Phase:** Phase 7 Completed (Real `.glb` / `.gltf` Importer + HDRI IBL Lighting)
**Active Database Choice:** `Turso (libSQL)`
**Backend Stack:** `Node.js + Hono (@hono/zod-openapi, @libsql/client)` — ported from Rust/axum on 2026-12-22
**Last Updated:** 2026-12-22

## Phase Status Summary

| Phase       | Name                                              | Status     | Exit Gate Verified        |
| :---------- | :------------------------------------------------ | :--------- | :------------------------ |
| **Phase 0** | Monorepo Foundation & Shared Contracts            | `complete` | Yes                       |
| **Phase 1** | Rust Backend API, DB & R2 Storage                 | `complete` | Yes                       |
| **Phase 2** | 2D Floor Planner & 2D→3D Engine                   | `complete` | Yes (verified in browser) |
| **Phase 3** | Catalog, Furnish Gizmos, Materials & Share        | `complete` | Yes                       |
| **Phase 4** | Performance Hardening, BOM & Cloud Render API     | `complete` | Yes                       |
| **Phase 5** | Live Lighting, Cloud DB Persistence & Polish      | `complete` | Yes                       |
| **Phase 6** | Multi-Room Starter Templates                      | `complete` | Yes                       |
| **Phase 7** | Procedural PBR Textures, `.glb` Loader & HDRI IBL | `complete` | Pending final typecheck   |

## Task Log

- `[x]` P0.1–P0.4 — Monorepo, Next.js/Tailwind v4/shadcn, `SceneDocument` v1 schema, CI workflow.
- `[x]` P1.1–P1.6 — SQL migrations, repo traits, Turso/libSQL bootstrap, Auth/RBAC, `AppError` envelope, Share API, R2 presign/stub, `utoipa` OpenAPI, TypeScript client, integration tests.
- `[x]` P2.1–P2.6 — Studio shell, `useSceneStore` + `zundo`, `FloorPlanner2D`, `Viewport3D` (`THREE.Path` holes), local auto-save.
- `[x]` P3.1–P3.5 — 3D `TransformControls` gizmo, `Cmd+K` Command Palette, `/projects` template dashboard, `/share/[slug]` public viewer.
- `[x]` P4.1–P4.3 — `Low Performance Mode`, Render Job API (`Idempotency-Key`) + `RenderDialog`, BOM engine (Rust + `BomDialog` CSV export).
- `[x]` P5.1–P5.3 — Zero-warning Cargo build, live `daylight` / `golden_hour` / `evening` lighting rigs (`preserveDrawingBuffer: true`), `LibSqlRepositories` persisted to `local_dev.db` / Turso DB.
- `[x]` P6.1 — Distinct starter layouts for `/editor/demo` (27.0 m²), `/editor/studio-loft` (37.5 m²), `/editor/blank-room` (20.0 m²).
- `[x]` P7.1 — Procedural PBR textures (`textures.ts`), upgraded `RoundedBox` furniture + baseboards + window mullions + ajar door + ACES tone mapping.
- `[x]` P7.2 — Real `.glb`/`.gltf` loader (`GltfModel.tsx` with auto-scale/grounding + `ErrorBoundary` + `Suspense`), `useAssetStore`, drag-and-drop local `.glb` importer in Catalog sidebar, and `<Environment>` HDRI IBL reflections.

## Tooling

- 2026-12-22: Added Prettier 3.10.3 as workspace-root dev dependency (exact). `.prettierrc.json` (semi, double quotes, tab 2, trailing comma all) + `.prettierignore` (node_modules, builds, DB, lock files). Scripts `pnpm format` / `pnpm format:check` added to root `package.json`. `pnpm format:check` passes — all matched files, including the 38 files you currently have modified, already match Prettier style. Did not run format-wide to avoid bloating your in-progress diff.

## Decisions & Notes

- Database locked to **Turso (`libSQL`)**; `StudioRepositories` trait keeps Neon PostgreSQL swappable.
- `services/api` listens on port `8080`; `apps/web` listens on port `3000`.
- 2026-12-22: Backend ported from Rust (axum) to Node.js + Hono. All 12 v1 routes, error envelope, optimistic locking, idempotency, BOM, share, assets, and OpenAPI spec ported 1:1. Rust sources (`*.rs`, `Cargo.toml`) removed. Verified: `npx vitest run` 11/11 pass, `tsc --noEmit` clean, live smoke test on :8080. `pnpm dev` for the API now runs `tsx watch src/index.ts` inside `services/api` (installed via npm; `services/api` is intentionally outside the pnpm workspace).
