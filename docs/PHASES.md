# Phased Autonomous Execution Plan

Execute strictly one phase at a time. Do not begin the next phase until every exit gate check passes and `PROGRESS.md` is updated.

---

## Phase 0 — Monorepo Foundation & Shared Contracts

**Goal:** Establish a compiling, linted monorepo with shared `SceneDocument` contracts.

- **P0.1** Initialize `pnpm` workspace (`apps/web`, `packages/scene-schema`) and Cargo workspace (`services/api`).
- **P0.2** Scaffold Next.js App Router (TypeScript strict), Tailwind CSS, `shadcn/ui`, Zinc Dark/Light tokens, and `tabular-nums` utilities.
- **P0.3** Implement canonical `SceneDocument` v1 contract in both Zod (`packages/scene-schema`) and Rust `serde` (`services/api/src/domain/scene.rs`) with matching fixture JSON tests.
- **P0.4** Add `.github/workflows/ci.yml` checking Rust format/clippy/test and Web lint/typecheck/build.

**Exit Gate:** `cargo test --workspace`, `cargo clippy`, `pnpm --filter web typecheck`, and `pnpm --filter web build` all pass cleanly.

---

## Phase 1 — Rust Backend API, DB & R2 Storage

**Goal:** Working API server with auth/RBAC, project CRUD, optimistic auto-save, catalog search, and R2 presigned URLs.

- **P1.1** Create SQL migrations (`0001_init.sql`) for `workspaces`, `users`, `workspace_members`, `projects`, `assets`, and `render_jobs`.
- **P1.2** Implement async repository traits (`ProjectRepository`, `AssetRepository`, `RenderJobRepository`) + default adapter (`libsql` or `sqlx-postgres`) + in-memory mock for fast unit tests.
- **P1.3** Build Auth middleware (JWT + HttpOnly cookie extraction, workspace RBAC guard).
- **P1.4** Implement project endpoints (`GET/POST /projects`, `GET /projects/{id}`, `PATCH /projects/{id}/scene` with `expected_version`, `POST /share`).
- **P1.5** Implement catalog endpoints (`GET /assets`, `POST /assets/presign-upload`, `POST /assets/complete-upload`) using `aws-sdk-s3` configured for Cloudflare R2.
- **P1.6** Expose `utoipa` OpenAPI JSON and generate TypeScript client types in `apps/web/lib/api/`.

**Exit Gate:** Integration tests verify CRUD, `409 Conflict` on stale `expected_version`, RBAC rejection (`403`), and OpenAPI schema generation.

---

## Phase 2 — 2D Floor Planner & 2D ↔ 3D Engine

**Goal:** Interactive studio shell (`/editor/[id]`) with wall drafting, room auto-detection, door/window cutouts, and live 3D sync.

- **P2.1** Build Studio Editor layout shell with `shadcn/ui`: 48px header, collapsible left dock, center viewport (≥ 70% area), right contextual inspector (280px), and bottom pill bar.
- **P2.2** Create `useSceneStore` (Zustand + `zundo`) and `useEditorStore` (mode, active tool, unit, snapping).
- **P2.3** Implement 2D Floor Planner (`canvas2d/`): draw wall & rectangle room tools, 90°/45° + node snap (10 cm), live dimension labels, unit converter (`mm`/`cm`/`m`/`ft`).
- **P2.4** Build wall graph cycle detection (`lib/geometry/`) to auto-generate room polygons (floor + ceiling) and area calculations.
- **P2.5** Implement 3D Viewport (`viewport3d/`, `ssr: false`): extrude walls with `THREE.Path` holes for doors/windows, floor/ceiling meshes, `OrbitControls`, lightweight daylight HDR environment.
- **P2.6** Wire 3s debounced auto-save to `PATCH /scene`, offline IndexedDB draft fallback, and `409 Conflict` modal.

**Exit Gate:** Closing 4 walls generates a room with accurate area in both 2D and 3D; placing a door cuts cleanly through the wall; Undo/Redo restores cleanly; reload preserves state.

---

## Phase 3 — Catalog, Furnish Gizmos, Materials & Share

**Goal:** Users can furnish rooms end-to-end, customize finishes, and share a public read-only 3D link.

- **P3.1** Build `Catalog` and `Materials` drawer tabs with debounced search, category filters, and drag-and-drop onto viewport raycast ground plane.
- **P3.2** Implement `.glb` loader with Draco/KTX2 support, `TransformControls` (15° snap, `Shift` free), bounding-box collision soft-warning, and proper disposal on unmount.
- **P3.3** Implement `PropertyInspector` for walls (dimensions, left/right materials) and furniture (`X/Y/Z`, rotation, scale, overrides, duplicate, lock, delete).
- **P3.4** Add `Cmd+K` Command Palette (`shadcn/ui` `Command`) for fast tool/asset/unit actions.
- **P3.5** Build `/share/[slug]` read-only mobile-friendly 3D viewer and `/projects` dashboard with template cloning.

**Exit Gate:** User completes full MVP flow (blank/template → walls → door → 3+ furniture items → material swap → share link) with 0 console/WebGL errors.

---

## Phase 4 — Performance Hardening & V1 Cloud Render

**Goal:** Production readiness, performance budgets, BOM export, and asynchronous cloud rendering pipeline.

- **P4.1** Implement `InstancedMesh` batching for repeated props, shadow idle-debounce (300 ms), and `Low Performance Mode` toggle.
- **P4.2** Implement `POST /projects/{id}/renders` with `Idempotency-Key`, Redis queue dispatch, `GET /renders/{job_id}`, SSE progress stream, and credit refund on failure.
- **P4.3** Build `GET /projects/{id}/bom` aggregation endpoint and CSV/printable view in frontend.
- **P4.4** Verify NFRs: initial JS budget, FPS on integrated GPU, RBAC security audit, and Docker release build for Rust API.

**Exit Gate:** Production build passes all CI gates, Docker image builds cleanly, and render job lifecycle handles success, timeout, and credit refund.
