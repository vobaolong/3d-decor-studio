# Project Execution Progress

**Current Phase:** Phase 0 — Monorepo Foundation & Contracts
**Active Database Choice:** `[TBD — Turso (libSQL) | Neon (PostgreSQL)]`
**Last Updated:** 2026-12-21

## Phase Status Summary

| Phase       | Name                                              | Status    | Exit Gate Verified |
| :---------- | :------------------------------------------------ | :-------- | :----------------- |
| **Phase 0** | Monorepo Foundation & Shared Contracts            | `pending` | No                 |
| **Phase 1** | Rust Backend API, DB & R2 Storage                 | `pending` | No                 |
| **Phase 2** | 2D Floor Planner & 2D→3D Engine                   | `pending` | No                 |
| **Phase 3** | Catalog, Furnish Gizmos, Materials & Share        | `pending` | No                 |
| **Phase 4** | Polish, Performance Hardening & Cloud Render (V1) | `pending` | No                 |

## Task Log

- `[ ]` P0.1 — Initialize `pnpm` monorepo (`apps/web`, `packages/scene-schema`) + Cargo workspace (`services/api`).
- `[ ]` P0.2 — Configure Next.js App Router, Tailwind CSS, `shadcn/ui`, Dark/Light Zinc theme tokens, and ESLint/TS strict mode.
- `[ ]` P0.3 — Define canonical `SceneDocument` v1 schema in Zod (`packages/scene-schema`) and Rust `serde` (`services/api/src/domain/scene.rs`).
- `[ ]` P0.4 — Add CI workflow (`.github/workflows/ci.yml`) running `cargo fmt/clippy/test` + `pnpm lint/typecheck/build`.

## Decisions & Notes

- Record any newly added dependencies, schema deviations, or blockers here.
