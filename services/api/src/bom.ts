import { z } from "zod";
import { FloorSchema, type Floor, type SceneDocument } from "./domain/scene.js";

export const BomItemRowSchema = z
  .object({ asset_id: z.string(), quantity: z.number() })
  .openapi("BomItemRow");

export const BomReportSchema = z
  .object({
    project_id: z.string(),
    floor_area_m2: z.number(),
    total_wall_length_m: z.number(),
    net_wall_area_m2: z.number(),
    opening_count: z.number(),
    furniture_items: z.array(BomItemRowSchema),
  })
  .openapi("BomReport");

export type BomItemRow = z.infer<typeof BomItemRowSchema>;
export type BomReport = z.infer<typeof BomReportSchema>;

// Re-export so the BOM module owns its geometry helpers against Floor.
export type { Floor };

export function computeBom(projectId: string, scene: SceneDocument): BomReport {
  let floorAreaM2 = 0;
  let totalWallLengthM = 0;
  let netWallAreaM2 = 0;
  let openingCount = 0;
  const counts = new Map<string, number>();

  for (const floor of scene.floors) {
    for (const room of floor.rooms) {
      floorAreaM2 += polygonArea(room.nodeIds, floor);
    }
    for (const wall of floor.walls) {
      const a = floor.nodes[wall.start];
      const b = floor.nodes[wall.end];
      if (!a || !b) continue;
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      totalWallLengthM += len;
      const grossArea = len * wall.height;
      const openingArea = wall.openings.reduce(
        (sum, o) => sum + o.width * o.height,
        0,
      );
      openingCount += wall.openings.length;
      netWallAreaM2 += Math.max(0, grossArea - openingArea);
    }
    for (const obj of floor.objects) {
      counts.set(obj.assetId, (counts.get(obj.assetId) ?? 0) + 1);
    }
  }

  // BTreeMap ordering: keys sorted ascending.
  const furnitureItems = [...counts.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([assetId, quantity]) => ({ asset_id: assetId, quantity }));

  return {
    project_id: projectId,
    floor_area_m2: round2(floorAreaM2),
    total_wall_length_m: round2(totalWallLengthM),
    net_wall_area_m2: round2(netWallAreaM2),
    opening_count: openingCount,
    furniture_items: furnitureItems,
  };
}

function polygonArea(nodeIds: string[], floor: Floor): number {
  if (nodeIds.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < nodeIds.length; i++) {
    const a = floor.nodes[nodeIds[i]];
    const b = floor.nodes[nodeIds[(i + 1) % nodeIds.length]];
    if (!a || !b) continue;
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) / 2;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
