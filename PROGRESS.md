# Project Execution Progress

**Current Phase:** Phase 0 — Monorepo Foundation & Contracts
**Active Database Choice:** `Turso (libSQL)`
**Last Updated:** 2026-12-21

## Phase Status Summary

| Phase       | Name                                              | Status        | Exit Gate Verified |
| :---------- | :------------------------------------------------ | :------------ | :----------------- |
| **Phase 0** | Monorepo Foundation & Shared Contracts            | `in_progress` | No                 |
| **Phase 1** | Rust Backend API, DB & R2 Storage                 | `pending`     | No                 |
| **Phase 2** | 2D Floor Planner & 2D→3D Engine                   | `pending`     | No                 |
| **Phase 3** | Catalog, Furnish Gizmos, Materials & Share        | `pending`     | No                 |
| **Phase 4** | Polish, Performance Hardening & Cloud Render (V1) | `pending`     | No                 |

## Task Log

- `[x]` P0.1 — Initialize `pnpm` monorepo (`apps/web`, `packages/scene-schema`) + Cargo workspace (`services/api`) + root `.gitignore`.
- `[ ]` P0.2 — Configure Next.js App Router, Tailwind CSS, `shadcn/ui`, Dark/Light Zinc theme tokens, ESLint/TS strict mode, and install 3D/state packages (`three`, `@react-three/fiber`, `@react-three/drei`, `zustand`, `zundo`, `zod`, `@studio/scene-schema`).
- `[ ]` P0.3 — Define canonical `SceneDocument` v1 schema in Zod (`packages/scene-schema`) and Rust `serde` (`services/api/src/domain/scene.rs`).
- `[ ]` P0.4 — Add CI workflow (`.github/workflows/ci.yml`) running `cargo fmt/clippy/test` + `pnpm lint/typecheck/build`.

## Decisions & Notes

- Database locked to **Turso (`libSQL`)** (`libsql = "0.10.0"` in `services/api/Cargo.toml`); repository traits remain abstracted for future Neon PostgreSQL portability.
- Initial SQL migration drafted at `services/api/migrations/0001_init.sql` (ready for Phase 1.1).
- Environment template added at `.env.example`.
- `apps/web` already has Next.js `16.5.3`, React `19.3.1`, Tailwind `4.3.3`, `radix-ui`, `shadcn`, `lucide-react`, and `typecheck` script.
