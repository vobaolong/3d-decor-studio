import { create } from "zustand";
import { temporal } from "zundo";
import type { SceneDocument, Wall } from "@studio/scene-schema";
import {
  createStarterScene,
  createTemplateScene,
  wallLength,
} from "@/lib/geometry/floorplan";

interface SceneState {
  scene: SceneDocument;
  projectTitle: string;
  setProjectTitle: (title: string) => void;
  loadScene: (scene: SceneDocument) => void;
  loadTemplate: (templateId: string) => void;
  resetDemo: (templateId?: string) => void;
  addWall: (
    startX: number,
    startY: number,
    endX: number,
    endY: number,
    startNodeId?: string,
    endNodeId?: string,
  ) => string | null;
  addOpening: (wallId: string, type: "door" | "window", offset: number) => void;
  addObject: (assetId: string, position: [number, number, number]) => string;
  updateWall: (
    wallId: string,
    patch: Partial<
      Pick<Wall, "thickness" | "height" | "materialLeft" | "materialRight">
    >,
  ) => void;
  updateRoomFloor: (roomId: string, floorMaterialId: string) => void;
  updateObject: (
    objectId: string,
    patch: {
      position?: [number, number, number];
      rotationY?: number;
      scale?: [number, number, number];
      colorOverride?: string;
    },
  ) => void;
  duplicateObject: (objectId: string) => string | null;
  deleteElement: (kind: "wall" | "object", id: string) => void;
}

function makeId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
}

export const useSceneStore = create<SceneState>()(
  temporal(
    (set, get) => ({
      scene: createStarterScene(),
      projectTitle: "Nordic Living Room",
      setProjectTitle: (projectTitle) => set({ projectTitle }),
      loadScene: (scene) => set({ scene }),
      loadTemplate: (templateId) => {
        const tpl = createTemplateScene(templateId);
        set({ scene: tpl.scene, projectTitle: tpl.title });
      },
      resetDemo: (templateId) => {
        const tpl = createTemplateScene(templateId ?? "demo");
        set({ scene: tpl.scene, projectTitle: tpl.title });
      },

      addWall: (startX, startY, endX, endY, existingStartId, existingEndId) => {
        if (Math.hypot(endX - startX, endY - startY) < 0.2) return null;
        const wallId = makeId("w");
        set((state) => {
          const floor = state.scene.floors[0];
          if (!floor) return state;
          const nodes = { ...floor.nodes };
          const startId = existingStartId ?? makeId("n");
          const endId = existingEndId ?? makeId("n");
          if (!existingStartId) nodes[startId] = { x: startX, y: startY };
          if (!existingEndId) nodes[endId] = { x: endX, y: endY };

          const newWall: Wall = {
            id: wallId,
            start: startId,
            end: endId,
            thickness: 0.15,
            height: floor.ceilingHeight,
            materialLeft: "mat-paint-white",
            materialRight: "mat-paint-white",
            openings: [],
          };

          return {
            scene: {
              ...state.scene,
              floors: [
                { ...floor, nodes, walls: [...floor.walls, newWall] },
                ...state.scene.floors.slice(1),
              ],
            },
          };
        });
        return wallId;
      },

      addOpening: (wallId, type, offset) => {
        set((state) => {
          const floor = state.scene.floors[0];
          if (!floor) return state;
          const walls = floor.walls.map((w) => {
            if (w.id !== wallId) return w;
            const len = wallLength(w, floor.nodes);
            const width = type === "door" ? 0.95 : 1.4;
            const height = type === "door" ? 2.1 : 1.2;
            const sillHeight = type === "door" ? 0 : 0.9;
            if (len < width + 0.2) return w;
            const clampedOffset = Math.max(
              0.05,
              Math.min(len - width - 0.05, offset - width / 2),
            );
            return {
              ...w,
              openings: [
                ...w.openings,
                {
                  id: makeId(`op-${type}`),
                  type,
                  offset: clampedOffset,
                  width,
                  height,
                  sillHeight,
                },
              ],
            };
          });
          return {
            scene: {
              ...state.scene,
              floors: [{ ...floor, walls }, ...state.scene.floors.slice(1)],
            },
          };
        });
      },

      addObject: (assetId, position) => {
        const objId = makeId("obj");
        set((state) => {
          const floor = state.scene.floors[0];
          if (!floor) return state;
          return {
            scene: {
              ...state.scene,
              floors: [
                {
                  ...floor,
                  objects: [
                    ...floor.objects,
                    {
                      id: objId,
                      assetId,
                      position,
                      rotationY: 0,
                      scale: [1, 1, 1],
                      materialOverrides: {},
                    },
                  ],
                },
                ...state.scene.floors.slice(1),
              ],
            },
          };
        });
        return objId;
      },

      updateWall: (wallId, patch) => {
        set((state) => {
          const floor = state.scene.floors[0];
          if (!floor) return state;
          const walls = floor.walls.map((w) =>
            w.id === wallId ? { ...w, ...patch } : w,
          );
          return {
            scene: {
              ...state.scene,
              floors: [{ ...floor, walls }, ...state.scene.floors.slice(1)],
            },
          };
        });
      },

      updateRoomFloor: (roomId, floorMaterialId) => {
        set((state) => {
          const floor = state.scene.floors[0];
          if (!floor) return state;
          const rooms = floor.rooms.map((r) =>
            r.id === roomId ? { ...r, floorMaterialId } : r,
          );
          return {
            scene: {
              ...state.scene,
              floors: [{ ...floor, rooms }, ...state.scene.floors.slice(1)],
            },
          };
        });
      },

      updateObject: (objectId, patch) => {
        set((state) => {
          const floor = state.scene.floors[0];
          if (!floor) return state;
          const objects = floor.objects.map((o) => {
            if (o.id !== objectId) return o;
            const overrides = patch.colorOverride
              ? { ...o.materialOverrides, primary: patch.colorOverride }
              : o.materialOverrides;
            return {
              ...o,
              position: patch.position ?? o.position,
              rotationY: patch.rotationY ?? o.rotationY,
              scale: patch.scale ?? o.scale,
              materialOverrides: overrides,
            };
          });
          return {
            scene: {
              ...state.scene,
              floors: [{ ...floor, objects }, ...state.scene.floors.slice(1)],
            },
          };
        });
      },

      duplicateObject: (objectId) => {
        const floor = get().scene.floors[0];
        const orig = floor?.objects.find((o) => o.id === objectId);
        if (!orig) return null;
        const nextId = makeId("obj");
        set((state) => {
          const f = state.scene.floors[0];
          if (!f) return state;
          return {
            scene: {
              ...state.scene,
              floors: [
                {
                  ...f,
                  objects: [
                    ...f.objects,
                    {
                      ...orig,
                      id: nextId,
                      position: [
                        orig.position[0] + 0.5,
                        orig.position[1],
                        orig.position[2] + 0.4,
                      ],
                    },
                  ],
                },
                ...state.scene.floors.slice(1),
              ],
            },
          };
        });
        return nextId;
      },

      deleteElement: (kind, id) => {
        set((state) => {
          const floor = state.scene.floors[0];
          if (!floor) return state;
          if (kind === "wall") {
            return {
              scene: {
                ...state.scene,
                floors: [
                  { ...floor, walls: floor.walls.filter((w) => w.id !== id) },
                  ...state.scene.floors.slice(1),
                ],
              },
            };
          }
          return {
            scene: {
              ...state.scene,
              floors: [
                { ...floor, objects: floor.objects.filter((o) => o.id !== id) },
                ...state.scene.floors.slice(1),
              ],
            },
          };
        });
      },
    }),
    {
      limit: 50,
      partialize: (state) => ({ scene: state.scene }),
    },
  ),
);
