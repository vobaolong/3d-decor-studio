import type { Floor, SceneDocument, Wall } from "@studio/scene-schema";

export type UnitSystem = "m" | "cm" | "mm" | "ft";

export interface MaterialSwatch {
  id: string;
  name: string;
  category: "wall" | "floor" | "fabric";
  color: string;
  roughness: number;
  metalness: number;
}

export type CatalogCategory =
  | "seating"
  | "tables"
  | "storage"
  | "decor"
  | "bedroom"
  | "kitchen"
  | "lighting";

export interface CatalogItem {
  assetId: string;
  name: string;
  category: CatalogCategory;
  width: number;
  depth: number;
  height: number;
  color: string;
  accentColor: string;
  /** Ceiling-mounted fixture: hangs from the ceiling at obj.position[1]. */
  ceilingMounted?: boolean;
}

export const MATERIAL_SWATCHES: MaterialSwatch[] = [
  {
    id: "mat-paint-white",
    name: "Warm White",
    category: "wall",
    color: "#f4f1ea",
    roughness: 0.9,
    metalness: 0.0,
  },
  {
    id: "mat-paint-sage",
    name: "Soft Sage",
    category: "wall",
    color: "#cbd5cb",
    roughness: 0.88,
    metalness: 0.0,
  },
  {
    id: "mat-paint-sand",
    name: "Desert Sand",
    category: "wall",
    color: "#e5d7c5",
    roughness: 0.9,
    metalness: 0.0,
  },
  {
    id: "mat-paint-slate",
    name: "Studio Slate",
    category: "wall",
    color: "#64748b",
    roughness: 0.85,
    metalness: 0.0,
  },
  {
    id: "mat-oak-floor",
    name: "Nordic Oak",
    category: "floor",
    color: "#c8a982",
    roughness: 0.72,
    metalness: 0.02,
  },
  {
    id: "mat-walnut-floor",
    name: "Dark Walnut",
    category: "floor",
    color: "#6f4e37",
    roughness: 0.68,
    metalness: 0.03,
  },
  {
    id: "mat-terrazzo",
    name: "Light Concrete",
    category: "floor",
    color: "#d1d5db",
    roughness: 0.8,
    metalness: 0.05,
  },
  {
    id: "mat-marble",
    name: "Carrara Tile",
    category: "floor",
    color: "#e5e7eb",
    roughness: 0.3,
    metalness: 0.08,
  },
];

export const FURNITURE_CATALOG: CatalogItem[] = [
  {
    assetId: "sofa-l-01",
    name: "L-Shape Sofa",
    category: "seating",
    width: 2.4,
    depth: 1.0,
    height: 0.82,
    color: "#d6cfc2",
    accentColor: "#8c7f70",
  },
  {
    assetId: "armchair-01",
    name: "Lounge Chair",
    category: "seating",
    width: 0.82,
    depth: 0.84,
    height: 0.78,
    color: "#7b8c7d",
    accentColor: "#5c4a3c",
  },
  {
    assetId: "coffee-table-01",
    name: "Oak Coffee Table",
    category: "tables",
    width: 1.2,
    depth: 0.65,
    height: 0.42,
    color: "#b69168",
    accentColor: "#3f3f46",
  },
  {
    assetId: "tv-console-01",
    name: "TV Console",
    category: "storage",
    width: 1.8,
    depth: 0.42,
    height: 0.52,
    color: "#4b433b",
    accentColor: "#27272a",
  },
  {
    assetId: "rug-01",
    name: "Woven Area Rug",
    category: "decor",
    width: 2.6,
    depth: 1.8,
    height: 0.02,
    color: "#c7bdb0",
    accentColor: "#a89f93",
  },
  {
    assetId: "floor-lamp-01",
    name: "Arc Floor Lamp",
    category: "decor",
    width: 0.42,
    depth: 0.42,
    height: 1.68,
    color: "#f5e6c8",
    accentColor: "#27272a",
  },
  {
    assetId: "plant-01",
    name: "Fiddle Leaf Plant",
    category: "decor",
    width: 0.48,
    depth: 0.48,
    height: 1.35,
    color: "#4d7c52",
    accentColor: "#d6d3d1",
  },
  {
    assetId: "dining-table-01",
    name: "Dining Table",
    category: "tables",
    width: 1.6,
    depth: 0.9,
    height: 0.75,
    color: "#8b6844",
    accentColor: "#3f3f46",
  },
  {
    assetId: "dining-chair-01",
    name: "Dining Chair",
    category: "seating",
    width: 0.46,
    depth: 0.5,
    height: 0.92,
    color: "#a58a6f",
    accentColor: "#5c4a3c",
  },
  {
    assetId: "bed-01",
    name: "Double Bed",
    category: "bedroom",
    width: 1.6,
    depth: 2.05,
    height: 0.95,
    color: "#9aa5b1",
    accentColor: "#6b4c33",
  },
  {
    assetId: "nightstand-01",
    name: "Nightstand",
    category: "bedroom",
    width: 0.5,
    depth: 0.42,
    height: 0.55,
    color: "#8b6844",
    accentColor: "#5c4028",
  },
  {
    assetId: "wardrobe-01",
    name: "Wardrobe",
    category: "storage",
    width: 1.2,
    depth: 0.6,
    height: 2.1,
    color: "#7a6a58",
    accentColor: "#4b433b",
  },
  {
    assetId: "bookshelf-01",
    name: "Bookshelf",
    category: "storage",
    width: 0.9,
    depth: 0.32,
    height: 1.9,
    color: "#6f5b45",
    accentColor: "#3f3f46",
  },
  {
    assetId: "desk-01",
    name: "Work Desk",
    category: "tables",
    width: 1.4,
    depth: 0.65,
    height: 0.74,
    color: "#b69168",
    accentColor: "#4b433b",
  },
  {
    assetId: "sideboard-01",
    name: "Sideboard",
    category: "storage",
    width: 1.6,
    depth: 0.45,
    height: 0.82,
    color: "#4b433b",
    accentColor: "#6b4c33",
  },
  {
    assetId: "kitchen-counter-01",
    name: "Kitchen Counter",
    category: "kitchen",
    width: 1.8,
    depth: 0.62,
    height: 0.91,
    color: "#d1d5db",
    accentColor: "#64748b",
  },
  {
    assetId: "pendant-lamp-01",
    name: "Pendant Lamp",
    category: "lighting",
    width: 0.36,
    depth: 0.36,
    height: 0.32,
    color: "#2f2f33",
    accentColor: "#b08d57",
    ceilingMounted: true,
  },
  {
    assetId: "chandelier-01",
    name: "Chandelier",
    category: "lighting",
    width: 0.62,
    depth: 0.62,
    height: 0.78,
    color: "#b08d57",
    accentColor: "#fef3c7",
    ceilingMounted: true,
  },
  {
    assetId: "flush-mount-01",
    name: "Flush Mount Light",
    category: "lighting",
    width: 0.4,
    depth: 0.4,
    height: 0.22,
    color: "#e7e5e4",
    accentColor: "#fef3c7",
    ceilingMounted: true,
  },
];

export function getMaterialById(id?: string): MaterialSwatch {
  return (
    MATERIAL_SWATCHES.find((m) => m.id === id) ?? {
      id: "default",
      name: "Warm White",
      category: "wall",
      color: "#f4f1ea",
      roughness: 0.9,
      metalness: 0,
    }
  );
}

export function getCatalogItem(assetId: string): CatalogItem {
  return (
    FURNITURE_CATALOG.find((item) => item.assetId === assetId) ?? {
      assetId,
      name: assetId,
      category: "decor",
      width: 0.8,
      depth: 0.8,
      height: 0.8,
      color: "#a1a1aa",
      accentColor: "#52525b",
    }
  );
}

export function formatLength(meters: number, unit: UnitSystem): string {
  switch (unit) {
    case "mm":
      return `${Math.round(meters * 1000)} mm`;
    case "cm":
      return `${Math.round(meters * 100)} cm`;
    case "ft": {
      const totalInches = meters * 39.3701;
      const feet = Math.floor(totalInches / 12);
      const inches = Math.round(totalInches - feet * 12);
      return `${feet}' ${inches}"`;
    }
    case "m":
    default:
      return `${meters.toFixed(2)} m`;
  }
}

export function formatArea(areaM2: number, unit: UnitSystem): string {
  if (unit === "ft") {
    return `${(areaM2 * 10.7639).toFixed(1)} ft²`;
  }
  return `${areaM2.toFixed(1)} m²`;
}

export function wallLength(wall: Wall, nodes: Floor["nodes"]): number {
  const a = nodes[wall.start];
  const b = nodes[wall.end];
  if (!a || !b) return 0;
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function computePolygonArea(
  nodeIds: string[],
  nodes: Floor["nodes"],
): number {
  if (nodeIds.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < nodeIds.length; i += 1) {
    const a = nodes[nodeIds[i]];
    const b = nodes[nodeIds[(i + 1) % nodeIds.length]];
    if (!a || !b) continue;
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) / 2;
}

export function snapPoint(
  rawX: number,
  rawY: number,
  nodes: Floor["nodes"],
  snapEnabled: boolean,
  anchor?: { x: number; y: number },
): { x: number; y: number; snappedNodeId?: string } {
  if (!snapEnabled) {
    return { x: Number(rawX.toFixed(3)), y: Number(rawY.toFixed(3)) };
  }

  let nearestId: string | undefined;
  let nearestDist = 0.25;
  for (const [id, node] of Object.entries(nodes)) {
    const d = Math.hypot(node.x - rawX, node.y - rawY);
    if (d < nearestDist) {
      nearestDist = d;
      nearestId = id;
    }
  }
  if (nearestId) {
    return {
      x: nodes[nearestId].x,
      y: nodes[nearestId].y,
      snappedNodeId: nearestId,
    };
  }

  let x = Math.round(rawX * 10) / 10;
  let y = Math.round(rawY * 10) / 10;

  if (anchor) {
    const dx = x - anchor.x;
    const dy = y - anchor.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 0.15) {
      const angle = Math.atan2(dy, dx);
      const step = Math.PI / 4;
      const snappedAngle = Math.round(angle / step) * step;
      if (Math.abs(angle - snappedAngle) < 0.18) {
        x = Math.round((anchor.x + Math.cos(snappedAngle) * dist) * 10) / 10;
        y = Math.round((anchor.y + Math.sin(snappedAngle) * dist) * 10) / 10;
      }
    }
  }

  return { x, y };
}

export function createStarterScene(): SceneDocument {
  return {
    schemaVersion: 1,
    unit: "m",
    environment: {
      hdrPreset: "daylight-neutral",
      exposure: 1.0,
      sunAzimuth: 45,
    },
    floors: [
      {
        id: "floor-1",
        elevation: 0,
        ceilingHeight: 2.8,
        nodes: {
          n1: { x: 0, y: 0 },
          n2: { x: 6.0, y: 0 },
          n3: { x: 6.0, y: 4.5 },
          n4: { x: 0, y: 4.5 },
        },
        walls: [
          {
            id: "w1",
            start: "n1",
            end: "n2",
            thickness: 0.15,
            height: 2.8,
            materialLeft: "mat-paint-white",
            materialRight: "mat-paint-sand",
            openings: [
              {
                id: "op-win-1",
                type: "window",
                offset: 1.7,
                width: 2.4,
                height: 1.4,
                sillHeight: 0.9,
              },
            ],
          },
          {
            id: "w2",
            start: "n2",
            end: "n3",
            thickness: 0.15,
            height: 2.8,
            materialLeft: "mat-paint-sage",
            materialRight: "mat-paint-white",
            openings: [],
          },
          {
            id: "w3",
            start: "n3",
            end: "n4",
            thickness: 0.15,
            height: 2.8,
            materialLeft: "mat-paint-white",
            materialRight: "mat-paint-white",
            openings: [
              {
                id: "op-door-1",
                type: "door",
                offset: 0.9,
                width: 0.95,
                height: 2.1,
                sillHeight: 0,
              },
            ],
          },
          {
            id: "w4",
            start: "n4",
            end: "n1",
            thickness: 0.15,
            height: 2.8,
            materialLeft: "mat-paint-white",
            materialRight: "mat-paint-white",
            openings: [],
          },
        ],
        rooms: [
          {
            id: "r1",
            name: "Living Room",
            type: "living",
            nodeIds: ["n1", "n2", "n3", "n4"],
            floorMaterialId: "mat-oak-floor",
          },
        ],
        objects: [
          {
            id: "obj-rug-1",
            assetId: "rug-01",
            position: [3.0, 0, 2.2],
            rotationY: 0,
            scale: [1, 1, 1],
            materialOverrides: {},
          },
          {
            id: "obj-sofa-1",
            assetId: "sofa-l-01",
            position: [3.0, 0, 1.35],
            rotationY: 0,
            scale: [1, 1, 1],
            materialOverrides: {},
          },
          {
            id: "obj-table-1",
            assetId: "coffee-table-01",
            position: [3.0, 0, 2.35],
            rotationY: 0,
            scale: [1, 1, 1],
            materialOverrides: {},
          },
          {
            id: "obj-chair-1",
            assetId: "armchair-01",
            position: [1.3, 0, 2.45],
            rotationY: 0.85,
            scale: [1, 1, 1],
            materialOverrides: {},
          },
          {
            id: "obj-tv-1",
            assetId: "tv-console-01",
            position: [3.0, 0, 4.1],
            rotationY: Math.PI,
            scale: [1, 1, 1],
            materialOverrides: {},
          },
          {
            id: "obj-lamp-1",
            assetId: "floor-lamp-01",
            position: [4.7, 0, 1.1],
            rotationY: 0,
            scale: [1, 1, 1],
            materialOverrides: {},
          },
          {
            id: "obj-plant-1",
            assetId: "plant-01",
            position: [0.65, 0, 0.7],
            rotationY: 0,
            scale: [1, 1, 1],
            materialOverrides: {},
          },
        ],
      },
    ],
  };
}

export function createTemplateScene(templateId: string): {
  title: string;
  scene: SceneDocument;
} {
  if (templateId === "studio-loft") {
    return {
      title: "Minimalist Studio Loft",
      scene: {
        schemaVersion: 1,
        unit: "m",
        environment: {
          hdrPreset: "daylight-neutral",
          exposure: 1.0,
          sunAzimuth: 60,
        },
        floors: [
          {
            id: "floor-1",
            elevation: 0,
            ceilingHeight: 3.2,
            nodes: {
              n1: { x: 0, y: 0 },
              n2: { x: 7.5, y: 0 },
              n3: { x: 7.5, y: 5.0 },
              n4: { x: 0, y: 5.0 },
            },
            walls: [
              {
                id: "w1",
                start: "n1",
                end: "n2",
                thickness: 0.18,
                height: 3.2,
                materialLeft: "mat-paint-slate",
                materialRight: "mat-paint-white",
                openings: [
                  {
                    id: "op-loft-win-1",
                    type: "window",
                    offset: 1.0,
                    width: 2.2,
                    height: 1.8,
                    sillHeight: 0.7,
                  },
                  {
                    id: "op-loft-win-2",
                    type: "window",
                    offset: 4.3,
                    width: 2.2,
                    height: 1.8,
                    sillHeight: 0.7,
                  },
                ],
              },
              {
                id: "w2",
                start: "n2",
                end: "n3",
                thickness: 0.18,
                height: 3.2,
                materialLeft: "mat-paint-white",
                materialRight: "mat-paint-white",
                openings: [],
              },
              {
                id: "w3",
                start: "n3",
                end: "n4",
                thickness: 0.18,
                height: 3.2,
                materialLeft: "mat-paint-white",
                materialRight: "mat-paint-white",
                openings: [
                  {
                    id: "op-loft-door-1",
                    type: "door",
                    offset: 5.6,
                    width: 1.0,
                    height: 2.2,
                    sillHeight: 0,
                  },
                ],
              },
              {
                id: "w4",
                start: "n4",
                end: "n1",
                thickness: 0.18,
                height: 3.2,
                materialLeft: "mat-paint-sage",
                materialRight: "mat-paint-white",
                openings: [],
              },
            ],
            rooms: [
              {
                id: "r1",
                name: "Studio Loft",
                type: "living",
                nodeIds: ["n1", "n2", "n3", "n4"],
                floorMaterialId: "mat-terrazzo",
              },
            ],
            objects: [
              {
                id: "loft-rug-1",
                assetId: "rug-01",
                position: [2.5, 0, 2.5],
                rotationY: 0,
                scale: [1.15, 1, 1.1],
                materialOverrides: { primary: "#9ca3af" },
              },
              {
                id: "loft-sofa-1",
                assetId: "sofa-l-01",
                position: [2.5, 0, 1.45],
                rotationY: 0,
                scale: [1, 1, 1],
                materialOverrides: { primary: "#475569" },
              },
              {
                id: "loft-table-1",
                assetId: "coffee-table-01",
                position: [2.5, 0, 2.6],
                rotationY: 0,
                scale: [1, 1, 1],
                materialOverrides: { primary: "#6f4e37" },
              },
              {
                id: "loft-tv-1",
                assetId: "tv-console-01",
                position: [2.5, 0, 4.5],
                rotationY: Math.PI,
                scale: [1, 1, 1],
                materialOverrides: {},
              },
              {
                id: "loft-chair-1",
                assetId: "armchair-01",
                position: [5.4, 0, 1.8],
                rotationY: -0.65,
                scale: [1, 1, 1],
                materialOverrides: { primary: "#b45309" },
              },
              {
                id: "loft-lamp-1",
                assetId: "floor-lamp-01",
                position: [6.4, 0, 1.1],
                rotationY: 0,
                scale: [1, 1, 1],
                materialOverrides: {},
              },
              {
                id: "loft-plant-1",
                assetId: "plant-01",
                position: [0.7, 0, 4.2],
                rotationY: 0,
                scale: [1.1, 1.1, 1.1],
                materialOverrides: {},
              },
            ],
          },
        ],
      },
    };
  }

  if (templateId === "blank-room") {
    return {
      title: "New Custom Space",
      scene: {
        schemaVersion: 1,
        unit: "m",
        environment: {
          hdrPreset: "daylight-neutral",
          exposure: 1.0,
          sunAzimuth: 45,
        },
        floors: [
          {
            id: "floor-1",
            elevation: 0,
            ceilingHeight: 2.8,
            nodes: {
              n1: { x: 0, y: 0 },
              n2: { x: 5.0, y: 0 },
              n3: { x: 5.0, y: 4.0 },
              n4: { x: 0, y: 4.0 },
            },
            walls: [
              {
                id: "w1",
                start: "n1",
                end: "n2",
                thickness: 0.15,
                height: 2.8,
                materialLeft: "mat-paint-white",
                materialRight: "mat-paint-white",
                openings: [],
              },
              {
                id: "w2",
                start: "n2",
                end: "n3",
                thickness: 0.15,
                height: 2.8,
                materialLeft: "mat-paint-white",
                materialRight: "mat-paint-white",
                openings: [],
              },
              {
                id: "w3",
                start: "n3",
                end: "n4",
                thickness: 0.15,
                height: 2.8,
                materialLeft: "mat-paint-white",
                materialRight: "mat-paint-white",
                openings: [
                  {
                    id: "op-blank-door-1",
                    type: "door",
                    offset: 0.6,
                    width: 0.95,
                    height: 2.1,
                    sillHeight: 0,
                  },
                ],
              },
              {
                id: "w4",
                start: "n4",
                end: "n1",
                thickness: 0.15,
                height: 2.8,
                materialLeft: "mat-paint-white",
                materialRight: "mat-paint-white",
                openings: [],
              },
            ],
            rooms: [
              {
                id: "r1",
                name: "Custom Room",
                type: "living",
                nodeIds: ["n1", "n2", "n3", "n4"],
                floorMaterialId: "mat-oak-floor",
              },
            ],
            objects: [],
          },
        ],
      },
    };
  }

  return {
    title: "Nordic Living Room",
    scene: createStarterScene(),
  };
}
