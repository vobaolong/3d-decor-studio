# CLAUDE.md

Autonomous engineering guide for this 3D interior design platform (Coohom-like): **Next.js (App Router, TypeScript)**, **shadcn/ui**, **Three.js (`@react-three/fiber`)**, **Node.js + Hono (`@hono/zod-openapi`)**, **Turso (`libSQL`) / Neon PostgreSQL**, **Cloudflare R2**, and **Upstash Redis**.

## 1. Source of Truth Docs (Read Before Editing)

- `docs/TECHNICAL_SPEC.md` — System architecture, DB rationale, API contracts, 2D/3D pipeline, NFRs.
- `docs/PDD.md` — Product scope, user stories, acceptance criteria, UI/UX layout, edge cases.
- `docs/PHASES.md` — Phased autonomous roadmap (Phase 0 → Phase 4) with tasks and exit gates.
- `docs/ARCHITECTURE_DECISIONS.md` — Non-negotiable ADRs. Never contradict an accepted ADR without asking.
- `docs/API_AND_SCHEMA_CONVENTIONS.md` — Naming, error format, OpenAPI sync, and migration rules.
- `PROGRESS.md` — Current phase status, completed tasks, blockers, and next step.

## 2. How to Execute Tasks Autonomously

Always follow the `phase-executor` skill (`.claude/skills/phase-executor/SKILL.md`):

1. Read `PROGRESS.md` and the active phase in `docs/PHASES.md`.
2. Pick the **single next unblocked task** and keep changes minimal and strictly scoped to it.
3. Load the relevant domain skill before writing code:
   - Node.js/Hono API / auth / jobs → `.claude/skills/rust-axum-api/SKILL.md` (folder name is legacy; content covers the Hono backend)
   - Next.js / shadcn/ui → `.claude/skills/nextjs-shadcn-ui/SKILL.md`
   - 2D Floor Planner / Three.js / R3F → `.claude/skills/threejs-floorplanner/SKILL.md`
   - DB migrations / R2 uploads → `.claude/skills/db-migration-and-r2/SKILL.md`
4. Implement in clean, typed, testable vertical slices.
5. Run `.claude/skills/qa-verify/SKILL.md` checks before finishing.
6. Update `PROGRESS.md` (status, verification command output summary, next task) and stop cleanly at phase exit gates.

## 3. Non-Negotiable Engineering Rules

- **Single Source of Truth (`SceneDocument`):** 2D Floor Planner and 3D Viewport read/write the exact same canonical scene JSON stored in **meters (`m`)** as `f32`. Convert to `mm`/`cm`/`ft`/`in` only in UI display/input layers.
- **Zero Binaries in DB:** Never store `.glb`, textures, HDRs, or render outputs in Turso/PostgreSQL. Always use Cloudflare R2 presigned URLs.
- **No Runtime CSG Booleans for Wall Cutouts:** Use `THREE.Path` holes on 2D `THREE.Shape` before extrusion; rebuild only when dirty flags change.
- **SSR Isolation for WebGL:** Keep `/editor/[id]` Three.js canvas loaded via `next/dynamic(..., { ssr: false })`.
- **Optimistic Locking & Idempotency:** `PATCH /api/v1/projects/{id}/scene` must enforce `expected_version` (`409 Conflict` on mismatch). `POST /api/v1/projects/{id}/renders` must honor `Idempotency-Key`.
- **Swappable Repository Interface:** Keep DB access behind the `StudioRepositories` interface so `@libsql/client` (Turso) and a future Neon Postgres driver remain swappable.
- **UI Precision:** Use `tabular-nums` on every dimension, coordinate, and area input. Dedicate ≥ 70% of `/editor/[id]` to the viewport.
- **No Speculative Dependencies:** Do not add new crates/npm packages unless strictly required by the active task; justify them briefly in `PROGRESS.md`.
- **Strict Cleanup:** Dispose custom Three.js geometries, materials, and textures on unmount to prevent WebGL memory leaks.

## 4. Standard Commands

```bash
# Frontend (apps/web)
pnpm install
pnpm --filter web dev
pnpm --filter web lint
pnpm --filter web typecheck
pnpm --filter web build

# Backend (services/api)
cd services/api
npm install
npm run typecheck
npm test
npm run dev
```

## 5. Escalation / Stop Conditions

Stop and ask the user (do not guess) when:

- A task requires choosing between production credentials, external paid services, or destructive migrations on existing data.
- An acceptance criterion in `docs/PDD.md` contradicts `docs/TECHNICAL_SPEC.md`.
- Verification fails twice on the same root cause after a focused fix attempt.
