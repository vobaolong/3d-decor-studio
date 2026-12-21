# Product Design Document (PDD) — 3D Interior Design Platform (Coohom-like)

**Version:** 1.0.0
**Date:** December 21, 2026
**Product Name (Placeholder):** `[Project Name — e.g., Ruang3D / HomeCraft]`
**Product Benchmark:** Coohom (`coohom.com`)

---

## 1. Product Vision & Problem Statement

### 1.1. The Problem

Traditional 3D interior design tools (3ds Max, SketchUp, AutoCAD) come with steep learning curves, heavy hardware requirements, and hours of rendering time per image. Homeowners, furniture sales teams, and independent designers need a **browser-native tool** that goes from floor plan to furnished 3D space in minutes and produces client-ready visuals instantly.

### 1.2. Product Vision

Deliver a **fast, lightweight, minimalist 2D/3D interior design platform** combining clean SaaS ergonomics (`shadcn/ui`) with smooth real-time WebGL performance (Three.js + Rust backend).

### 1.3. Target User Personas

| Persona                              | Core Goal                                                                 | Current Pain Point                                                               | Value Delivered                                                             |
| :----------------------------------- | :------------------------------------------------------------------------ | :------------------------------------------------------------------------------- | :-------------------------------------------------------------------------- |
| **Homeowner (DIY)**                  | Visualize apartment or room layouts before buying furniture or renovating | CAD tools are intimidating; hard to judge real-world scale from 2D blueprints    | Start from templates, drag true-scale sofas/beds, inspect immediately in 3D |
| **Interior Designer / Freelancer**   | Rapidly iterate concepts and pitch HD / 360° visuals to clients           | Slow local rendering; awkward file sharing with mobile clients                   | Fast 2D→3D drafting, one-click interactive share links + auto-generated BOM |
| **Furniture Brand / Showroom (B2B)** | Upload proprietary SKU catalogs with pricing for in-store consultations   | Manual quoting slows down deals; buyers hesitate without seeing items in context | Private brand 3D library and one-click checkout/quote exports               |

---

## 2. Positioning vs. Coohom

| Dimension                | Coohom (Benchmark)                          | Our Product Strategy (MVP → V1)                                                               |
| :----------------------- | :------------------------------------------ | :-------------------------------------------------------------------------------------------- |
| **Editor Speed & UX**    | Feature-rich but dense for first-time users | Streamlined toolbar, modern SaaS layout, instant browser startup                              |
| **Localization & Units** | Global catalog, multi-language              | Seamless `mm`/`cm`/`m` and `ft`/`in` switching; flexible multi-currency BOM pricing           |
| **3D Asset Catalog**     | 600,000+ models                             | Curated **150–300 high-craft models** (Draco/KTX2 compressed) for MVP + custom `.glb` uploads |
| **Rendering & AI**       | 4K/16K cloud renders, AI Layout/Modeling    | MVP focuses on smooth real-time 3D + Cloud Render HD/360°; P2 introduces AI Layout & Restyle  |

---

## 3. Core End-to-End User Journey

1. **Create Project:** Sign in → Click `New Project` (start blank, choose a room template, or upload a blueprint image to trace to scale).
2. **Draft Space (2D Mode):** Draw single walls or rectangle rooms, insert doors/windows/columns, label rooms, and type exact measurements.
3. **Furnish & Style (Split / 3D Mode):** Drag furniture from the Asset Drawer (auto-snaps to floors/walls); swap flooring, wall paints, and upholstery materials.
4. **Review & Frame Cameras:** Orbit smoothly in 3D or switch to first-person walkthrough; save camera angles and adjust sun/HDR lighting presets.
5. **Render, Export & Share:** Trigger asynchronous Cloud Rendering (HD/360°), export a Bill of Materials (BOM) or basic dimensioned PDF, and share a public `/share/[slug]` link.

---

## 4. Feature Specifications by Phase

### 4.1. Phase 0 — MVP (Launch-Ready Core)

| ID       | Feature                        | User Story & Acceptance Criteria (AC)                                                                                                                                                                                                                         | Priority |
| :------- | :----------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :------- |
| **F-01** | **Auth & Workspaces**          | _As a user_, I can sign in with Google/Email and manage my projects.<br>**AC:** Create, rename, duplicate, and soft-delete projects with auto-generated thumbnails.                                                                                           | P0       |
| **F-02** | **2D Floor Planner**           | _As a user_, I can draw straight walls and rectangular rooms with exact lengths/thicknesses.<br>**AC:** Auto-snaps to 90°/45° angles and nearby wall nodes (10 cm threshold); displays live dimensions; auto-creates floor/ceiling polygons when walls close. | P0       |
| **F-03** | **Doors, Windows & Columns**   | _As a user_, I can drop doors and windows onto walls with automatic cutouts in 2D and 3D.<br>**AC:** Constrained within wall segment bounds; editable width, height, and sill height.                                                                         | P0       |
| **F-04** | **Live 2D ↔ 3D Sync**          | _As a user_, I can switch instantaneously between `2D`, `3D`, and `Split` modes.<br>**AC:** Edits reflect across views in < 100 ms; smooth `Orbit`, `Pan`, and `Zoom` controls.                                                                               | P0       |
| **F-05** | **3D Catalog & Drag-and-Drop** | _As a user_, I can search/filter furniture by category and drag items into the scene.<br>**AC:** Move/rotate gizmo with 15° snap (hold `Shift` for free rotation); auto-grounds to floor/tabletop; reliable `Undo/Redo` (`Ctrl+Z` / `Ctrl+Shift+Z`).          | P0       |
| **F-06** | **Materials & Finishes**       | _As a user_, I can swap floor finishes, wall paints, and basic furniture fabrics.<br>**AC:** Instant 3D preview; apply to a single wall face or an entire room.                                                                                               | P0       |
| **F-07** | **Auto-Save & Recovery**       | _As a user_, I never lose work if I close my browser tab.<br>**AC:** 3s debounced auto-save with clear status indicator (`Saving...` / `Saved`); conflict prompt on stale version mismatches.                                                                 | P0       |
| **F-08** | **Public 3D Share Link**       | _As a user_, I can send clients a view-only interactive link.<br>**AC:** `/share/[slug]` opens without login on desktop/mobile, hides editing chrome, and supports orbit/zoom.                                                                                | P0       |

### 4.2. Phase 1 — V1.0 (Monetization & Pro Workflows)

- **Floor Plan Underlay Tracing** with 2-point `Scale Calibration`.
- **Asynchronous Cloud Rendering:** HD 1080p, 4K, and 360° Panorama Walkthroughs (credit/quota metered).
- **Bill of Materials (BOM / Checkout List):** Auto-aggregate furniture quantities, floor/wall areas, and export CSV/PDF.
- **Custom Workspace `.glb` Uploads** with automated compression and thumbnail generation.
- **2D Construction Drawings (Basic):** Dimensioned SVG/PDF export with room labels and area calculations.
- **Version History (Snapshots):** Restore any prior design checkpoint.

### 4.3. Phase 2 — V2.0 (Expansion & Differentiation)

- **AI Studio:** Automated furniture layout suggestions (AI Layout), style transfer renders from 3D views (AI Restyle), and photo-to-3D asset generation.
- **CAD Import (`.dxf`/`.dwg`)** with automatic wall/opening recognition.
- **Parametric Cabinetry** for modular kitchens and closets.
- **Real-Time Collaboration:** Live multi-cursor editing and pinned 3D comments.

---

## 5. Information Architecture (IA) & UI Design (`shadcn/ui`)

### 5.1. Key Routes

- `/` — Marketing landing page (lightweight interactive demo, featured templates, pricing).
- `/projects` — Project dashboard (Grid/List toggle, search, create from template).
- `/templates` — Room/apartment template gallery (filtered by area and style).
- `/editor/[id]` — Fullscreen Studio Editor (`h-screen w-screen overflow-hidden`).
- `/share/[slug]` — Public read-only 3D / 360° Panorama viewer.
- `/settings` — Workspace, team members, default unit system, render quota, and billing.

### 5.2. Studio Editor Layout (`/editor/[id]`)

Designed around a **Viewport First** principle — dedicating at least **70% of screen real estate** to the 2D/3D canvas:

1. **Top Header Bar (48px):** Back/Logo · Inline project title · Auto-save indicator · View mode toggle (`2D` | `Split` | `3D`) · Undo/Redo · `Render` button · Primary `Share` button.
2. **Left Collapsible Dock / Drawer:**
   - `Build` tab (Wall, Rectangle Room, Door, Window, Column).
   - `Catalog` tab (Search + category filters built with `shadcn/ui` `Input`, `Badge`, `ScrollArea`).
   - `Materials` tab (Wood, Stone, Paint, Fabric).
   - `Layers` tab (Floors, toggle ceiling/furniture/dimensions visibility).
3. **Center Viewport:**
   - Subtle drafting grid with live measurement labels.
   - Floating Bottom Pill bar: Select · Orbit/Walk · Snap Toggle · Unit (`mm`/`cm`/`m`/`ft`) · Zoom Reset.
4. **Right Property Inspector (280px, contextual):**
   - Renders only relevant fields for the active selection (Wall: length, thickness, height, left/right materials; Furniture: `X/Y/Z`, rotation, scale, material overrides, duplicate, lock, delete).
5. **Command Palette (`Cmd+K` / `Ctrl+K`):** Powered by `shadcn/ui` `Command` to switch tools, jump to assets, toggle snapping, change units, or start a render.

### 5.3. Design System & Tokens

- **Palette:** Neutral Zinc/Slate UI chrome so the interface never competes visually with interior lighting and textures. Supports both **Dark Mode** (default for designers) and **Light Mode**.
- **Typography:** `Inter` or `Geist Sans`; enforce `tabular-nums` on every dimension, coordinate, and area field to prevent jitter while dragging.
- **Core `shadcn/ui` Primitives:** `Button`, `Tooltip`, `Tabs`, `Slider`, `Input`, `Select`, `Command`, `Dialog`, `Sheet`, `Popover`, `DropdownMenu`, `Toast (Sonner)`, `Skeleton`, `Badge`.

---

## 6. Business Rules & Edge-Case Handling

| Scenario                                  | Handling Rule                                                                                                                  |
| :---------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------- |
| **Intersecting / overlapping walls**      | Automatically split segments at intersection nodes, or show a subtle warning if a wall segment drops below 10 cm.              |
| **Furniture collision / out-of-bounds**   | Soft-warning highlight (subtle red bounding box when AABB overlaps or exits room bounds); users can override by holding `Alt`. |
| **Door placed near wall corner**          | Clamp minimum corner offset to `≥ 0.05m` from wall endpoints to prevent broken extrusion meshes.                               |
| **Unit toggling (`m` ↔ `ft/in`)**         | Convert display labels and snap increments only; canonical JSON always stores meters (`m`) to avoid rounding drift.            |
| **Offline during editing**                | Switch status badge to `Offline — saved locally`, store draft snapshots in IndexedDB, and sync automatically on reconnect.     |
| **Two browser tabs editing same project** | API returns `409 Conflict` via `scene_version`; prompt user to `Save as Copy` or `Reload Latest`.                              |
| **Render worker failure**                 | Refund workspace credits automatically and surface a concise retry toast.                                                      |

---

## 7. Success Metrics (KPIs)

| Metric                              | Definition                                                                          | 90-Day Post-Launch Target |
| :---------------------------------- | :---------------------------------------------------------------------------------- | :------------------------ |
| **Activation Rate**                 | % of new users who close at least 1 room and place ≥ 3 furniture items in session 1 | ≥ 40%                     |
| **Time to First 3D View**           | Median elapsed time from opening a project to viewing a complete furnished 3D room  | < 3 minutes               |
| **Editor Crash / WebGL Error Rate** | % of Studio sessions encountering a runtime error or WebGL context loss             | < 1.5%                    |
| **Share / Export Rate**             | % of completed projects generating a share link or render job                       | ≥ 25%                     |
| **D7 Retention**                    | % of users returning to open or edit a project 7 days after signup                  | ≥ 20%                     |

---

## 8. Product Risks & Mitigations

| Risk                                                        | Severity | Mitigation                                                                                                                           |
| :---------------------------------------------------------- | :------- | :----------------------------------------------------------------------------------------------------------------------------------- |
| **3D lag on integrated-GPU laptops**                        | High     | Enforce Draco + KTX2 compression from day one; cap `.glb` asset size (< 5 MB); include a `Low Performance Mode` toggle.              |
| **Small/inconsistent 3D catalog hurting perceived quality** | High     | Curate 150–200 cohesive Modern/Minimalist/Scandinavian models with consistent PBR scale for MVP; showcase furnished templates first. |
| **Runaway cloud GPU rendering costs**                       | Medium   | Gate HD/4K behind strict credit quotas; use scale-to-zero serverless GPUs; encourage low-res preview framing before 4K renders.      |
| **2D wall drafting feels clunky to non-experts**            | High     | Run usability testing with 5–10 non-designers before locking Phase 0; rely on smart snapping and ready-made room templates.          |

---

## 9. Release Plan (Rollout)

1. **Milestone 1 (Weeks 1–3) — Foundation & Core 2D/3D:** Monorepo setup (Next.js + Rust + Turso/Neon + R2), 2D→3D wall graph extrusion, door/window cutouts, auto-save.
2. **Milestone 2 (Weeks 4–6) — Furnish & Material Studio:** Asset drawer, 100+ optimized models, transform gizmos, material swapping, Undo/Redo, `/share/[slug]` viewer.
3. **Milestone 3 (Weeks 7–8) — Polish & Closed Beta:** Starter templates, mid-range laptop profiling, `Cmd+K` Command Palette, closed beta with 20–50 homeowners and designers.
4. **Milestone 4 (Post-Beta) — V1.0 Monetization:** Cloud Render HD/360°, blueprint underlay tracing, BOM exports, Pro/Team plans.
