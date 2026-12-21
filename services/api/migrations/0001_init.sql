-- 0001_init.sql
-- Initial schema for the 3D interior design platform.
-- Portable across Turso (libSQL/SQLite) and PostgreSQL:
--   - UUIDv7 primary keys stored as TEXT
--   - UTC Unix epoch millisecond timestamps stored as INTEGER
--   - Booleans stored as INTEGER (0 = false, 1 = true)

CREATE TABLE IF NOT EXISTS workspaces (
  id           TEXT PRIMARY KEY,
  name         TEXT NOT NULL,
  plan_tier    TEXT NOT NULL DEFAULT 'free' CHECK (plan_tier IN ('free', 'pro', 'team', 'enterprise')),
  render_quota INTEGER NOT NULL DEFAULT 10,
  created_at   INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id         TEXT PRIMARY KEY,
  email      TEXT UNIQUE NOT NULL,
  full_name  TEXT NOT NULL,
  avatar_url TEXT,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS workspace_members (
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role         TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'editor', 'viewer')),
  PRIMARY KEY (workspace_id, user_id)
);

CREATE TABLE IF NOT EXISTS projects (
  id            TEXT PRIMARY KEY,
  workspace_id  TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  title         TEXT NOT NULL,
  unit_system   TEXT NOT NULL DEFAULT 'metric' CHECK (unit_system IN ('metric', 'imperial')),
  area_m2       REAL NOT NULL DEFAULT 0,
  thumbnail_url TEXT,
  scene_version INTEGER NOT NULL DEFAULT 1,
  scene_json    TEXT,
  scene_r2_key  TEXT,
  share_slug    TEXT UNIQUE,
  is_public     INTEGER NOT NULL DEFAULT 0 CHECK (is_public IN (0, 1)),
  updated_by    TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at    INTEGER NOT NULL,
  updated_at    INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS assets (
  id             TEXT PRIMARY KEY,
  workspace_id   TEXT REFERENCES workspaces(id) ON DELETE CASCADE,
  type           TEXT NOT NULL CHECK (type IN ('model', 'material', 'hdr')),
  name           TEXT NOT NULL,
  sku            TEXT,
  category       TEXT NOT NULL,
  style_tags     TEXT NOT NULL DEFAULT '[]',
  width_mm       INTEGER,
  depth_mm       INTEGER,
  height_mm      INTEGER,
  price_amount   REAL,
  price_currency TEXT NOT NULL DEFAULT 'USD',
  glb_r2_key     TEXT,
  thumb_r2_key   TEXT,
  triangle_count INTEGER,
  is_published   INTEGER NOT NULL DEFAULT 1 CHECK (is_published IN (0, 1)),
  created_at     INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS render_jobs (
  id              TEXT PRIMARY KEY,
  project_id      TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  workspace_id    TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  requested_by    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  idempotency_key TEXT UNIQUE,
  job_type        TEXT NOT NULL CHECK (job_type IN ('image_hd', 'image_4k', 'panorama_360')),
  camera_json     TEXT NOT NULL,
  lighting_json   TEXT NOT NULL,
  status          TEXT NOT NULL CHECK (status IN ('queued', 'processing', 'completed', 'failed', 'canceled')),
  progress        INTEGER NOT NULL DEFAULT 0 CHECK (progress >= 0 AND progress <= 100),
  output_r2_key   TEXT,
  error_message   TEXT,
  cost_credits    INTEGER NOT NULL DEFAULT 1,
  created_at      INTEGER NOT NULL,
  finished_at     INTEGER
);

CREATE INDEX IF NOT EXISTS idx_projects_workspace ON projects(workspace_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_assets_category ON assets(category, is_published);
CREATE INDEX IF NOT EXISTS idx_render_jobs_status ON render_jobs(status, created_at);
CREATE INDEX IF NOT EXISTS idx_render_jobs_project ON render_jobs(project_id, created_at DESC);
