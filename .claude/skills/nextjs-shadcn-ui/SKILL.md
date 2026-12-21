---
name: nextjs-shadcn-ui
description: Use when building or editing Next.js App Router pages, shadcn/ui components, forms, Zustand stores, or styling inside apps/web.
---

# Next.js + shadcn/ui Frontend Standards

## Component & Routing Rules

- Default to **Server Components** for marketing, templates, and shell metadata; add `"use client"` only on interactive leaves.
- Always load the Three.js / R3F Studio Canvas inside `/editor/[id]` via `next/dynamic(..., { ssr: false })` to protect SSR and keep initial JS small.
- Use `shadcn/ui` primitives (`Button`, `Tooltip`, `Tabs`, `Slider`, `Input`, `Select`, `Command`, `Dialog`, `Sheet`, `Popover`, `Sonner`) consistently. Do not hand-roll accessible dialogs or popovers.

## Studio UX Standards

- Keep `/editor/[id]` locked to `h-screen w-screen overflow-hidden` with ≥ 70% area dedicated to the 2D/3D viewport.
- Apply `tabular-nums` to all numeric inputs and readouts (lengths, areas, coordinates, angles, prices).
- Support `Cmd+K` / `Ctrl+K` Command Palette and core shortcuts (`V` select, `W` wall, `Ctrl+Z` undo, `Ctrl+Shift+Z` redo, `Delete` remove selected).
- Handle loading, empty, offline, and `409 Conflict` states explicitly with clear recovery actions.

## Data & API Typing

- Import generated API types from `apps/web/lib/api/schema.d.ts` and validate `SceneDocument` payloads with `packages/scene-schema` Zod schemas.
