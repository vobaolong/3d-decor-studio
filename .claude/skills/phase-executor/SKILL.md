---
name: phase-executor
description: Use when asked to continue building the project, run the next task, or execute a phase autonomously from docs/PHASES.md and PROGRESS.md.
---

# Phase Executor Protocol

Act like a senior staff engineer shipping small, verified, production-quality slices.

## Execution Loop

1. **Orient:** Read `PROGRESS.md`, `CLAUDE.md`, and the active phase section in `docs/PHASES.md`.
2. **Scope one task:** Pick the next unchecked `[ ]` task. State the exact files you plan to create/edit before editing.
3. **Load domain skill:** Read the matching skill under `.claude/skills/` (`rust-axum-api` — legacy folder name, content covers the Node.js/Hono backend; `nextjs-shadcn-ui`, `threejs-floorplanner`, or `db-migration-and-r2`).
4. **Implement cleanly:** Write idiomatic, strictly typed code with zero dead code, placeholders, or unrelated refactors.
5. **Verify:** Execute `.claude/skills/qa-verify/SKILL.md` for the touched packages. Never mark a task complete without passing checks.
6. **Record & Handoff:** Check off the task in `PROGRESS.md`, log any new dependencies or gotchas, and summarize in 3–5 concise bullets (changed files, verification results, next task).

## Hard Stops

- Stop at the end of a Phase Exit Gate and summarize readiness before starting the next phase.
- Stop immediately if the same test/build fails twice after targeted fixes and report the exact error with options.
