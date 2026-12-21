---
name: qa-verify
description: Use before declaring any task or phase complete to run formatting, linting, typechecking, tests, and OpenAPI consistency checks.
---

# QA & Verification Checklist

Run only the checks relevant to the touched packages — run **both** when touching shared schemas or API contracts.

## Backend (`services/api`)

```bash
cargo fmt --all -- --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
```

## Frontend (`apps/web`)

```bash
pnpm --filter web lint
pnpm --filter web typecheck
pnpm --filter web build
```

## Contract & Manual Sanity Checks

- Confirm `SceneDocument` changes updated both `packages/scene-schema` (Zod) and `services/api/src/domain/scene.rs` (`serde`).
- Confirm no `unwrap()`, `console.log` debug leftovers, hardcoded secrets, or unguarded `ssr` WebGL imports remain in `git diff`.
- Confirm all new 3D geometries/materials are disposed cleanly on unmount.
- Report exact commands run and their pass/fail status in your summary.
