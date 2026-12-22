# Technical Specification (SRS) — 3D Interior Design Platform (Coohom-like)

**Version:** 1.0.0
**Date:** December 21, 2026
**Project Name (Placeholder):** `[Project Name — e.g., Ruang3D / HomeCraft]`
**Core Stack:** Next.js (App Router, TypeScript) · shadcn/ui · Three.js (`@react-three/fiber`) · Node.js + Hono · Turso (`libSQL`) / Neon PostgreSQL · Cloudflare R2 · Upstash Redis

---

## 1. Engineering Goals & Technical Scope

This document defines the system architecture, data model, API contracts, 2D/3D graphics pipeline, cloud rendering architecture, and non-functional requirements for a browser-based 3D interior design platform modeled after Coohom:

- **2D Floor Planner** with exact real-world dimensions in `mm` / `cm` / `m` (or `ft`/`in`).
- **Real-Time 3D Interactive Viewport** running in the browser via Three.js / WebGL2.
- **3D Asset & PBR Material Library** (`.glb`/`.gltf`, albedo/normal/roughness/metalness maps) with true-to-scale drag-and-drop placement.
- **Asynchronous Cloud Rendering** (HD/4K still images, 360° equirectangular panorama walkthroughs) via a job queue.
- **Exports & Sharing** including basic dimensioned floor plan exports (SVG/PDF), bill of materials (**BOM / Checkout List**), and public read-only interactive links.

### Out of Scope for MVP (P0)

- Native AutoCAD `.dwg`/`.dxf` parsing (deferred to P1/P2 via a dedicated conversion microservice).
- Deep parametric kitchen/closet cabinetry engines and AI Image-to-3D modeling (deferred to P2).
- Real-time multi-cursor CRDT collaboration (P0 uses Optimistic Locking + simple presence; P2 can upgrade to Yjs/CRDT).

---

## 2. Database Evaluation & Selection (Fast, Lightweight, Cloud-Native)

For a 3D design platform built on Rust and cloud infrastructure, storage workloads split cleanly into **two tiers**:

1. **Structured Metadata & Compact Scene Graphs:** Users, workspaces, projects, 3D asset metadata, render jobs, and scene JSON snapshots (~50 KB – 2 MB per project).
2. **Large Binary Assets:** `.glb` models, KTX2/WebP textures, HDR environments, and 4K rendered PNGs. **Never store binaries in the primary database** — offload them to Object Storage.

### Comparison of Fast, Lightweight Cloud Databases

| Criterion                    | Turso (`libSQL` / Distributed SQLite)                                     | Neon (Serverless PostgreSQL)                                              | SurrealDB Cloud                                         | SQLite + Litestream (Self-Hosted)         |
| :--------------------------- | :------------------------------------------------------------------------ | :------------------------------------------------------------------------ | :------------------------------------------------------ | :---------------------------------------- |
| **Footprint & Read Latency** | Ultra-lightweight, fast edge reads, database-per-tenant architecture      | Moderate, stable, brief cold starts on scale-to-zero                      | Relatively lightweight, multi-model (graph + doc + SQL) | Fastest local disk reads (< 1 ms latency) |
| **Write Concurrency**        | Limited under heavy concurrent writes to a single DB                      | Strong (full MVCC)                                                        | Good, Rust-native concurrency                           | Single-writer per DB file                 |
| **Scene JSON & Querying**    | SQLite JSON functions (great for whole-scene load/save)                   | Superior `JSONB` + `GIN` indexes (deep attribute filtering)               | Native document + graph queries                         | SQLite JSON functions                     |
| **Rust Ecosystem**           | Official lightweight `libsql` crate                                       | Mature `sqlx` crate with compile-time checked SQL                         | Official Rust SDK (written in Rust)                     | `rusqlite` / `sqlx`                       |
| **Cloud Starting Cost**      | Generous free tier (5 GB, 100 DBs); Developer from ~$4.99/mo              | Generous free tier (1 GB/project, Git-like branching); pay-as-you-go      | Managed cloud instance-based pricing                    | Lowest (disk + S3/R2 backups only)        |
| **Best Fit**                 | Prioritizing **speed, lightness, low cost, and tenant/project isolation** | Needing **complex relational + JSONB queries and high write concurrency** | Wanting a 100% Rust stack with graph relationships      | Simple single-node MVP on Fly.io / VPS    |

### Recommended Architecture (Lightweight Hybrid & Production-Ready)

- **Default Choice (MVP → Mid-Scale):** **Turso (`libSQL`)** if top priorities are _minimal overhead, ultra-low read latency, easy multi-region deployment, and low cost_ — ideal when scenes are saved as whole JSON snapshots with debounced auto-save (every 2–5 seconds).
- **Scale-Up / B2B Alternative:** **PostgreSQL (Neon Serverless)** — leverage `JSONB` + `GIN` indexing, Full-Text Search across large furniture catalogs, and `pg_trgm` without adding Elasticsearch early. Keep Rust repositories behind clean traits (`ProjectRepository`, `AssetRepository`, `RenderJobRepository`) so switching between `libsql` and `sqlx-postgres` stays low-friction.
- **Cache, Rate Limiting & Job Queue:** **Upstash Redis** (or self-hosted **Valkey**) for session caching, API rate limiting, render job queues, and Pub/Sub completion events.
- **Object Storage & CDN:** **Cloudflare R2** (S3-compatible, **$0 egress fees** — critical for serving heavy `.glb` meshes and 4K textures globally).

---

## 3. High-Level System Architecture

```mermaid
flowchart LR
    U["User Browser"] --> FE["Next.js App Router + shadcn/ui + Three.js (R3F)"]
    FE -- "HTTPS REST + SSE/WS" --> API["Backend API (Node.js + Hono)"]
    FE -- "Direct .glb / KTX2 / Render PNG (Presigned URL)" --> R2["Cloudflare R2 + CDN"]
    API --> DB["Turso (libSQL) or Neon PostgreSQL"]
    API --> KV["Upstash Redis / Valkey (Cache + Queue)"]
    API -- "Upload / Presign" --> R2
    KV --> RW["Render Worker (Rust Orchestrator + Headless Blender/Cycles GPU)"]
    RW --> R2
    RW -- "Webhook / Redis PubSub" --> API
```

### Layer Responsibilities

| Layer                       | Recommended Tech                                                              | Core Responsibilities                                                                                        |
| :-------------------------- | :---------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------- |
| **Frontend Web & Shell**    | Next.js 15+ (App Router), TypeScript, Tailwind CSS, `shadcn/ui`, Lucide Icons | Marketing, dashboard, templates, catalog UI, auth flows, billing/quota UI, SSR/SEO                           |
| **2D/3D Editor Engine**     | Three.js, `@react-three/fiber`, `@react-three/drei`, `zustand` + `zundo`      | 2D drafting overlay (SVG/Konva or orthographic R3F), wall extrusion, gizmos, raycasting, snapping, undo/redo |
| **Core Backend API**        | Node.js + Hono (`@hono/zod-openapi`, `@libsql/client`, `zod`, `uuid` v7)      | Auth/JWT, RBAC, CRUD for projects/scenes/snapshots, catalog search, R2 presigned URLs, quota enforcement     |
| **Realtime Layer**          | Hono SSE / WebSocket                                                          | Push cloud render progress, AI job status, and auto-save conflict notifications                              |
| **Compute / Render Worker** | Rust job consumer + GPU container (Blender Cycles / headless WebGPU)          | Load scene JSON + `.glb` assets, render 4K/360° equirectangular panoramas, upload outputs to R2              |
| **Storage & Cloud Infra**   | Cloudflare R2, Turso/Neon, Upstash Redis, Fly.io / Railway / AWS              | Zero-egress asset storage, persistence, caching/queues, autoscaling compute                                  |

---

## 4. Frontend Specification (Next.js + shadcn/ui + Three.js)

### 4.1. Suggested Monorepo Structure

```text
apps/
  web/                  # Next.js App Router + shadcn/ui + R3F Editor
    app/
      (marketing)/      # Landing page, templates, pricing (SSR/SSG)
      (dashboard)/      # Projects manager, personal library, billing
      editor/[id]/      # Fullscreen 2D/3D Studio (client-only dynamic import)
      share/[slug]/     # Public read-only 3D / 360° Panorama viewer
    components/
      ui/               # shadcn/ui components
      editor/           # Toolbar, PropertyInspector, AssetDrawer, LayerTree
      canvas2d/         # 2D floorplan drafting overlay & live dimension lines
      viewport3d/       # R3F Scene, WallMesh, Openings, ModelLoader, Lighting
    stores/
      useSceneStore.ts  # Zustand + zundo (command history for Undo/Redo)
      useEditorStore.ts # Active mode (2d/3d/split), tool, unit, grid snap
    lib/
      geometry/         # Wall graph solver, polygon triangulation, AABB/OBB collision
      api/              # OpenAPI typed client generated from @hono/zod-openapi spec
services/
  api/                  # Node.js + Hono API server
  render-worker/        # Rust job consumer + headless render runner
packages/
  scene-schema/         # Shared JSON Schema / Zod contracts (frontend + backend)
```

### 4.2. 2D ↔ 3D Sync & Three.js Performance Pipeline

1. **Single Source of Truth (`SceneDocument`):** Both the 2D Floor Planner and 3D Viewport read and mutate a single unified JSON state tree — never two separate geometry states.
2. **Wall Graph & Room Detection:**
   - Walls are stored as edges connecting `(startNodeId, endNodeId)` with `thickness` and `height`.
   - When walls form a closed cycle, _planar cycle detection_ automatically generates a `Room` polygon used to extrude floor and ceiling meshes via `THREE.Shape` + `ExtrudeGeometry`.
3. **Door & Window Openings:**
   - Cut openings as `THREE.Path` holes directly inside the wall's 2D `THREE.Shape` prior to extrusion rather than running expensive runtime CSG booleans every frame. Rebuild wall geometry only when a dirty flag marks an opening change.
4. **WebGL Optimization Strategy:**
   - **Asset Compression:** Automatically process uploaded `.glb` files through Draco/Meshopt and compress textures to **KTX2/Basis Universal** (with WebP fallback).
   - **LOD & Frustum Culling:** Assets exceeding 50k triangles require two LOD levels (`lod0` close-up/render, `lod1` zoomed out).
   - **InstancedMesh:** Batch repeated items such as dining chairs, recessed downlights, and cabinet handles.
   - **Lighting & Shadows:** Default edit mode uses 1 Directional Light + Hemisphere Light + lightweight HDR environment (`PMREMGenerator`); enable high-quality soft shadows only after user interaction pauses (300 ms debounce) or in Preview mode.
   - **SSR-Safe Lazy Loading:** Disable SSR on the R3F canvas inside `/editor/[id]` using `next/dynamic(..., { ssr: false })` to keep marketing and dashboard bundles lean.
5. **Undo/Redo:** Wrap `useSceneStore` with `zundo` (or diff-based Command Pattern). Ignore intermediate drag frames and commit a single snapshot strictly on `pointerup`.

---

## 5. Backend Specification (Node.js + Hono)

> 2026-12-22: Backend ported from Rust (axum) to Node.js + Hono. Routes, error envelope, and OpenAPI contract are unchanged.

### 5.1. Core Dependencies

- **HTTP & Runtime:** `hono` + `@hono/node-server` on Node 22; `hono/cors`, `hono/compress` middleware (replaces `tower-http`).
- **Database:** `@libsql/client` (Turso) abstracted behind a `StudioRepositories` interface (memory + libSQL implementations; Neon PostgreSQL can be added later).
- **Validation & Serialization:** `zod` + `@hono/zod-openapi` (request/response schemas), `uuid` (UUIDv7 for time-sortable primary keys).
- **Auth & Security:** JWT via `jose` (planned; currently dev token format), OAuth2/OIDC provider.
- **Object Storage:** `@aws-sdk/client-s3` configured for Cloudflare R2 to issue Presigned PUT/GET URLs (stub implementation in dev).
- **OpenAPI Codegen:** `@hono/zod-openapi` exporting `openapi.json` at `/api/v1/openapi.json` to auto-generate TypeScript client types for Next.js.
- **Observability:** structured logs; OpenTelemetry when the realtime layer lands.

### 5.2. Core API Endpoints

| Group        | Method  | Endpoint                          | Description                                                                |
| :----------- | :------ | :-------------------------------- | :------------------------------------------------------------------------- |
| **Auth**     | `POST`  | `/api/v1/auth/session`            | Sign in or exchange OAuth token for access + refresh tokens                |
| **Projects** | `GET`   | `/api/v1/projects`                | List workspace projects (cursor pagination, status filter)                 |
| **Projects** | `POST`  | `/api/v1/projects`                | Create a new project (blank, from template, or duplicate)                  |
| **Projects** | `GET`   | `/api/v1/projects/{id}`           | Fetch metadata + inline scene JSON or `scene_r2_key` URL                   |
| **Projects** | `PATCH` | `/api/v1/projects/{id}/scene`     | Auto-save scene (requires `expected_version` / `If-Match`)                 |
| **Projects** | `POST`  | `/api/v1/projects/{id}/snapshots` | Save a manual or pre-render version snapshot                               |
| **Projects** | `GET`   | `/api/v1/projects/{id}/bom`       | Calculate Bill of Materials / furniture checkout list                      |
| **Projects** | `POST`  | `/api/v1/projects/{id}/share`     | Generate or update public share link (`read-only` or password)             |
| **Catalog**  | `GET`   | `/api/v1/assets`                  | Search/filter 3D models and materials (category, style, dimensions)        |
| **Catalog**  | `POST`  | `/api/v1/assets/presign-upload`   | Issue presigned upload URL for `.glb` or floorplan image to R2             |
| **Catalog**  | `POST`  | `/api/v1/assets/complete-upload`  | Confirm upload and trigger validation, thumbnailing, and Draco compression |
| **Render**   | `POST`  | `/api/v1/projects/{id}/renders`   | Queue Cloud Render job (HD/4K/360°) and deduct credits                     |
| **Render**   | `GET`   | `/api/v1/renders/{job_id}`        | Poll render job status (`queued`, `processing`, `completed`, `failed`)     |
| **Realtime** | `GET`   | `/api/v1/events/stream`           | SSE/WebSocket stream for render and AI job progress                        |

### 5.3. Concurrency Control & Idempotency

- Every `PATCH /scene` request must include `expected_version: u64`. On mismatch, return **`409 Conflict`** with `current_version` and `updated_at` so the client prompts the user to keep local changes or reload the latest version.
- Every `POST /renders` request supports an `Idempotency-Key` header to prevent double-charging credits on retries or double-clicks.

---

## 6. Data Model & Scene Graph Contract

### 6.1. Core Relational Schema (Compatible with Turso/SQLite & PostgreSQL)

```sql
CREATE TABLE workspaces (
  id           TEXT PRIMARY KEY,              -- UUIDv7
  name         TEXT NOT NULL,
  plan_tier    TEXT NOT NULL DEFAULT 'free',  -- free | pro | team | enterprise
  render_quota INTEGER NOT NULL DEFAULT 10,
  created_at   INTEGER NOT NULL               -- Unix ms
);

CREATE TABLE users (
  id          TEXT PRIMARY KEY,
  email       TEXT UNIQUE NOT NULL,
  full_name   TEXT NOT NULL,
  avatar_url  TEXT,
  created_at  INTEGER NOT NULL
);

CREATE TABLE workspace_members (
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role         TEXT NOT NULL CHECK (role IN ('owner','admin','editor','viewer')),
  PRIMARY KEY (workspace_id, user_id)
);

CREATE TABLE projects (
  id            TEXT PRIMARY KEY,
  workspace_id  TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  title         TEXT NOT NULL,
  unit_system   TEXT NOT NULL DEFAULT 'metric', -- metric | imperial
  area_m2       REAL DEFAULT 0,
  thumbnail_url TEXT,
  scene_version INTEGER NOT NULL DEFAULT 1,
  scene_json    TEXT,                           -- Inline snapshot if < 1MB
  scene_r2_key  TEXT,                           -- Offloaded to R2 if >= 1MB
  share_slug    TEXT UNIQUE,
  is_public     INTEGER NOT NULL DEFAULT 0,
  updated_by    TEXT REFERENCES users(id),
  created_at    INTEGER NOT NULL,
  updated_at    INTEGER NOT NULL
);

CREATE TABLE assets (
  id             TEXT PRIMARY KEY,
  workspace_id   TEXT REFERENCES workspaces(id), -- NULL = global catalog
  type           TEXT NOT NULL CHECK (type IN ('model','material','hdr')),
  name           TEXT NOT NULL,
  sku            TEXT,
  category       TEXT NOT NULL,
  style_tags     TEXT NOT NULL DEFAULT '[]',     -- JSON array
  width_mm       INTEGER,
  depth_mm       INTEGER,
  height_mm      INTEGER,
  price_amount   REAL,
  price_currency TEXT DEFAULT 'USD',
  glb_r2_key     TEXT,
  thumb_r2_key   TEXT,
  triangle_count INTEGER,
  is_published   INTEGER NOT NULL DEFAULT 1,
  created_at     INTEGER NOT NULL
);

CREATE TABLE render_jobs (
  id            TEXT PRIMARY KEY,
  project_id    TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  workspace_id  TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  requested_by  TEXT NOT NULL REFERENCES users(id),
  job_type      TEXT NOT NULL CHECK (job_type IN ('image_hd','image_4k','panorama_360')),
  camera_json   TEXT NOT NULL,
  lighting_json TEXT NOT NULL,
  status        TEXT NOT NULL CHECK (status IN ('queued','processing','completed','failed','canceled')),
  progress      INTEGER NOT NULL DEFAULT 0,
  output_r2_key TEXT,
  error_message TEXT,
  cost_credits  INTEGER NOT NULL DEFAULT 1,
  created_at    INTEGER NOT NULL,
  finished_at   INTEGER
);

CREATE INDEX idx_projects_workspace ON projects(workspace_id, updated_at DESC);
CREATE INDEX idx_assets_category ON assets(category, is_published);
CREATE INDEX idx_render_jobs_status ON render_jobs(status, created_at);
```

### 6.2. `SceneDocument` JSON Contract (v1)

Store all internal geometry coordinates in **meters (`m`)** as `f32` to align directly with Three.js PBR lighting physics; convert to `mm`, `cm`, `ft`, or `in` exclusively in the UI layer:

```json
{
  "schemaVersion": 1,
  "unit": "m",
  "floors": [
    {
      "id": "floor-1",
      "elevation": 0,
      "ceilingHeight": 2.8,
      "nodes": {
        "n1": { "x": 0, "y": 0 },
        "n2": { "x": 5.0, "y": 0 },
        "n3": { "x": 5.0, "y": 4.0 },
        "n4": { "x": 0, "y": 4.0 }
      },
      "walls": [
        {
          "id": "w1",
          "start": "n1",
          "end": "n2",
          "thickness": 0.15,
          "height": 2.8,
          "materialLeft": "mat-paint-white",
          "materialRight": "mat-paint-white",
          "openings": [
            {
              "id": "op1",
              "type": "door",
              "assetId": "door-oak-01",
              "offset": 1.2,
              "width": 0.9,
              "height": 2.1,
              "sillHeight": 0
            }
          ]
        }
      ],
      "rooms": [
        {
          "id": "r1",
          "name": "Living Room",
          "type": "living",
          "nodeIds": ["n1", "n2", "n3", "n4"],
          "floorMaterialId": "mat-oak-floor"
        }
      ],
      "objects": [
        {
          "id": "obj1",
          "assetId": "sofa-l-01",
          "position": [2.4, 0, 1.8],
          "rotationY": 0,
          "scale": [1, 1, 1],
          "materialOverrides": { "fabric": "mat-linen-beige" }
        }
      ]
    }
  ],
  "environment": {
    "hdrPreset": "daylight-neutral",
    "exposure": 1.0,
    "sunAzimuth": 45
  }
}
```

---

## 7. Cloud Rendering Pipeline

1. User frames one or more cameras, chooses resolution (`HD 1080p`, `4K`, or `360° Equirectangular`), and selects a lighting preset.
2. The API (`POST /renders`) checks workspace credits, inserts a `render_jobs` record (`queued`), and enqueues a message in **Redis Streams / Queue**.
3. **Render Worker** (serverless GPU containers such as RunPod, Modal, or AWS EC2 G5 Spot):
   - Fetches scene JSON plus required `.glb` and HDR files from Cloudflare R2 (with a local LRU disk cache for shared catalog models).
   - Generates a ray-tracing scene via **headless Blender Cycles** (Docker) — optionally evolving to a Rust/WGPU path tracer in P2.
   - Uploads output PNG/WebP + thumbnail to Cloudflare R2.
   - Fires a webhook/PubSub event to update DB state and stream progress to the browser over SSE.
4. **Fault Tolerance:** Hard 180s timeout per job; up to 2 automatic retries on transient infra errors; automatic credit refund on terminal `failed` status.

---

## 8. Non-Functional Requirements (NFR)

| Category              | Target SLO                                                                                   | Technical Enforcement                                                                                   |
| :-------------------- | :------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------ |
| **3D Viewport FPS**   | ≥ 60 FPS (≤ 50 items on integrated GPU); ≥ 30 FPS (≤ 200 items)                              | Draco/KTX2, `InstancedMesh`, disable dynamic shadows while dragging, LOD                                |
| **Editor Load Time**  | Initial JS < 350 KB gzip (excluding Three.js chunk); interactive < 3.0s on broadband/good 4G | Dynamic imports, parallel asset streaming, HTTP/3 + CDN                                                 |
| **API Latency**       | p95 < 80 ms for CRUD/Catalog; p95 < 150 ms for `PATCH /scene`                                | Rust Axum async runtime, connection pooling, Redis catalog cache                                        |
| **Data Durability**   | Zero lost edits during brief network drops                                                   | 3s debounced auto-save + IndexedDB offline draft queue                                                  |
| **Security**          | OWASP Top 10 compliance; strict workspace isolation                                          | Short-lived JWT + HttpOnly cookies, RBAC checks per route, MIME/size validation on uploads, CSP headers |
| **Backup & Recovery** | RPO ≤ 24h (or PITR on managed Neon/Turso paid tiers); RTO ≤ 1h                               | Automated daily DB backups + R2 bucket versioning                                                       |

---

## 9. Cloud Deployment & CI/CD (Cost-Optimized)

- **Frontend (`apps/web`):** Deploy to **Vercel** or **Cloudflare Pages** (global edge CDN).
- **Backend API (`services/api`):** Multi-stage Docker build (static Rust release binary ~15–25 MB on `distroless`/`alpine`), deployed on **Fly.io** or **Railway** in the primary region nearest your users (e.g., `sin` Singapore for Southeast Asia).
- **Database:** **Turso** (primary in the same region as the API) or **Neon PostgreSQL**.
- **Cache/Queue:** **Upstash Redis** (co-located region).
- **Object Storage:** **Cloudflare R2** + custom CDN domain with `immutable` cache headers on content-hashed assets.
- **Render Workers:** Scale-to-zero serverless GPUs (pay strictly per render second).
- **CI/CD:** GitHub Actions running backend `npm run typecheck` + `npm test` (services/api), `pnpm lint`, `pnpm typecheck`, and OpenAPI schema drift checks between Rust and TypeScript on every PR.
