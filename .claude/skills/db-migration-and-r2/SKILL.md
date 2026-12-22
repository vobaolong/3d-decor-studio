---
name: db-migration-and-r2
description: Use when writing SQL schema migrations, configuring Turso libSQL or Neon PostgreSQL adapters, or implementing Cloudflare R2 presigned uploads/downloads.
---

# Database Migration & Cloudflare R2 Standards

## SQL Migrations

- Number migrations sequentially (`0001_init.sql`, `0002_...sql`). Never edit an already-applied migration.
- Use portable column types across SQLite/Turso and PostgreSQL (`TEXT` for UUIDv7, `INTEGER` for Unix ms timestamps/booleans, `REAL` for floats).
- Include explicit foreign keys (`ON DELETE CASCADE` where appropriate) and indexes for hot filters (`workspace_id`, `category`, `status`).
- Keep scene snapshots inline (`scene_json`) only below **1 MB**; larger scenes offload to `scene_r2_key`.

## Cloudflare R2 Rules

- Never proxy large `.glb`/texture/render binaries through the API server memory. Always issue short-lived Presigned PUT/GET URLs via `aws-sdk-s3`.
- Validate extension, MIME type, and maximum file size before issuing a presigned upload URL (e.g., `.glb` ≤ 25 MB raw pre-compression, floorplan image ≤ 15 MB).
- Prefix keys cleanly by scope: `catalog/models/{id}/lod0.glb`, `workspaces/{ws_id}/projects/{proj_id}/scene_v{n}.json`, `renders/{job_id}/output.png`.
- Apply `Cache-Control: public, max-age=31536000, immutable` on content-hashed public catalog assets.
