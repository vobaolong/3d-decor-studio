---
name: threejs-floorplanner
description: Use when implementing or debugging the 2D floor planner, wall graph solver, room polygon detection, Three.js / React Three Fiber 3D viewport, openings, asset loading, or Undo/Redo in apps/web.
---

# Three.js & 2D/3D Floor Planner Standards

## Geometry & State Rules

- **Canonical State:** Read and mutate only `useSceneStore` (`SceneDocument` in meters, `f32`). Never maintain duplicate 2D/3D geometry arrays.
- **Undo/Redo Hygiene:** Record history via `zundo` only on completed actions (`pointerup`, confirm input). Exclude intermediate hover/drag frames.
- **Wall Cutouts:** Never run runtime 3D CSG booleans on every frame. Build each wall face as a `THREE.Shape`, add `THREE.Path` holes for openings (clamped `>= 0.05m` from corners), and rebuild only when its dirty flag flips.
- **Unit Conversion:** Keep math in meters (`m`). Convert to `mm`/`cm`/`ft`/`in` only inside display/input formatters.

## WebGL Performance & Memory Safety

- Load `.glb` assets with Draco/Meshopt and KTX2/WebP support; display clean fallback bounds while streaming.
- Use `InstancedMesh` for repeated items (chairs, downlights, hardware).
- Keep shadows lightweight during active dragging; debounce high-quality soft shadow updates by 300 ms after interaction ends.
- **Mandatory Cleanup:** Dispose manually created `BufferGeometry`, `Material`, and `Texture` instances in `useEffect` cleanup hooks. Listen for `webglcontextlost` and show a graceful recovery banner.
