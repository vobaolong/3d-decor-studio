# API & Schema Conventions

## 1. Identifiers & Timestamps

- **Primary keys:** `UUIDv7` stored as `TEXT` (time-sortable across SQLite/Turso and PostgreSQL).
- **Timestamps:** Unix epoch milliseconds (`INTEGER` / `i64` UTC) in SQL; ISO-8601 strings allowed only in display DTOs if explicitly documented.
- **Slugs:** URL-safe lowercase alphanumeric + hyphen (`[a-z0-9-]+`), unique indexed.

## 2. REST Error Envelope (All Hono API Endpoints)

```json
{
  "error": {
    "code": "VERSION_CONFLICT",
    "message": "Scene version does not match current server version.",
    "details": { "currentVersion": 12, "updatedAt": 1766325600000 },
    "requestId": "req_0193..."
  }
}
```

Standard HTTP mapping:

- `400` Validation error (`VALIDATION_ERROR`)
- `401` Missing/invalid session (`UNAUTHORIZED`)
- `403` Workspace RBAC denial (`FORBIDDEN`)
- `404` Resource not found (`NOT_FOUND`)
- `409` Optimistic lock mismatch / duplicate (`VERSION_CONFLICT`, `CONFLICT`)
- `429` Quota/rate limit exceeded (`RATE_LIMITED`, `QUOTA_EXCEEDED`)

## 3. OpenAPI Type Sync

1. Define every handler route/DTO with `createRoute` + zod schemas (`@hono/zod-openapi`) in `services/api/src/routes/definitions.ts`.
2. Export `openapi.json` via `GET /api/v1/openapi.json`.
3. Generate frontend types into `apps/web/lib/api/schema.d.ts` — never hand-duplicate API response interfaces.

## 4. SQL Migration Rules

- Keep migrations forward-only, numbered sequentially (`0001_init.sql`, `0002_add_snapshots.sql`).
- Use standard types compatible with both SQLite/Turso and PostgreSQL (`TEXT`, `INTEGER`, `REAL`).
- Always add composite indexes aligned with primary query patterns (`(workspace_id, updated_at DESC)`).
