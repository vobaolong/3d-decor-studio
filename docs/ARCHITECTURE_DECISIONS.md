# Architecture Decision Records (ADRs)

## ADR-001: Primary Database Strategy (Turso `libSQL` Default, Neon Postgres Scale-Up)

- **Status:** Accepted
- **Context:** We need the fastest, lightest cloud-ready DB for a Rust backend while avoiding lock-in if B2B workloads later need complex `JSONB` queries and high write concurrency.
- **Decision:** Default to **Turso (`libSQL`)** for minimal footprint, low edge read latency, and cost-efficient tenant isolation. Abstract all persistence behind Rust repository traits (`ProjectRepository`, `AssetRepository`, `RenderJobRepository`) so migrating to **Neon PostgreSQL (`sqlx`)** requires only implementing the trait adapter.
- **Consequence:** Never leak DB-specific SQL syntax into domain/handler layers.

## ADR-002: Single Source of Truth (`SceneDocument` in Meters)

- **Status:** Accepted
- **Context:** Dual 2D/3D state trees cause desynchronization bugs and floating-point drift when users toggle metric/imperial units.
- **Decision:** Store one canonical `SceneDocument` JSON tree with all coordinates in **meters (`m`, `f32`)**. Convert to `mm`/`cm`/`ft`/`in` exclusively in UI formatting and input parsing.
- **Consequence:** Switching units never mutates stored geometry.

## ADR-003: Zero Binaries in DB — Cloudflare R2 + Presigned URLs

- **Status:** Accepted
- **Context:** `.glb` models, KTX2 textures, HDR maps, and 4K renders generate high egress traffic.
- **Decision:** Store only object keys and metadata in the database. Upload and serve all binary assets directly via **Cloudflare R2** ($0 egress) with content-hashed `immutable` cache headers.

## ADR-004: Shape Holes over Runtime CSG for Wall Openings

- **Status:** Accepted
- **Context:** Running 3D CSG booleans per frame stalls integrated-GPU laptops.
- **Decision:** Build each wall's 2D `THREE.Shape`, add `THREE.Path` holes for doors/windows, and extrude only when a dirty flag signals geometry changes.

## ADR-005: Optimistic Locking & Render Idempotency

- **Status:** Accepted
- **Context:** Multi-tab auto-save overwrites work silently; retried render calls double-charge credits.
- **Decision:** Require `expected_version` on `PATCH /scene` (returning `409 Conflict` on mismatch) and support `Idempotency-Key` headers on `POST /renders`.
