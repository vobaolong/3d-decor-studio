import { createRoute, z } from "@hono/zod-openapi";
import { SceneDocumentSchema, type SceneDocument } from "../domain/scene.js";

export const GenerateLayoutRequestSchema = z
  .object({
    prompt: z.string().min(3).max(500),
    width_m: z.number().min(3.5).max(16).optional(),
    depth_m: z.number().min(3.5).max(16).optional(),
    style: z
      .enum(["nordic", "japandi", "industrial", "luxury-hotel"])
      .optional(),
  })
  .openapi("GenerateLayoutRequest");

export const GenerateLayoutResponseSchema = z
  .object({
    source: z.enum(["gemini", "fallback"]),
    style: z.string(),
    summary: z.string(),
    scene: SceneDocumentSchema,
  })
  .openapi("GenerateLayoutResponse");

export const generateLayoutRoute = createRoute({
  method: "post",
  path: "/api/v1/ai/generate-layout",
  request: {
    body: {
      content: { "application/json": { schema: GenerateLayoutRequestSchema } },
    },
  },
  responses: {
    200: {
      description: "Generated SceneDocument v1 layout",
      content: { "application/json": { schema: GenerateLayoutResponseSchema } },
    },
  },
});

function pickStyleFromPrompt(prompt: string, explicit?: string): string {
  if (explicit) return explicit;
  const p = prompt.toLowerCase();
  if (
    p.includes("hotel") ||
    p.includes("kh?ch s?n") ||
    p.includes("luxury") ||
    p.includes("sang tr?ng")
  )
    return "luxury-hotel";
  if (p.includes("industrial") || p.includes("b? t?ng") || p.includes("t?i"))
    return "industrial";
  if (p.includes("japandi") || p.includes("?m") || p.includes("g?"))
    return "japandi";
  return "nordic";
}

const STYLE_MAP: Record<string, { wall: string; floor: string; hdr: string }> =
  {
    nordic: {
      wall: "mat-paint-white",
      floor: "mat-oak-floor",
      hdr: "daylight",
    },
    japandi: {
      wall: "mat-paint-sand",
      floor: "mat-oak-floor",
      hdr: "golden_hour",
    },
    industrial: {
      wall: "mat-paint-slate",
      floor: "mat-terrazzo",
      hdr: "evening",
    },
    "luxury-hotel": {
      wall: "mat-paint-sand",
      floor: "mat-marble",
      hdr: "golden_hour",
    },
  };

function buildFallbackScene(
  prompt: string,
  W: number,
  D: number,
  styleKey: string,
): SceneDocument {
  const mat = STYLE_MAP[styleKey] ?? STYLE_MAP.nordic!;
  const H = styleKey === "luxury-hotel" ? 3.1 : 2.8;
  const p = prompt.toLowerCase();
  const manyPlants =
    p.includes("c?y") || p.includes("plant") || p.includes("xanh");
  const cx = Number((W / 2).toFixed(2));
  const cz = Number((D / 2).toFixed(2));

  const objects: SceneDocument["floors"][0]["objects"] = [
    {
      id: "ai-rug-1",
      assetId: "rug-01",
      position: [cx, 0.01, cz],
      rotationY: 0,
      scale: [1, 1, 1],
      materialOverrides: {},
    },
    {
      id: "ai-sofa-1",
      assetId: "sofa-l-01",
      position: [cx, 0, Math.max(1.2, cz - 1.25)],
      rotationY: 0,
      scale: [1, 1, 1],
      materialOverrides: {},
    },
    {
      id: "ai-table-1",
      assetId: "coffee-table-01",
      position: [cx, 0, cz],
      rotationY: 0,
      scale: [1, 1, 1],
      materialOverrides: {},
    },
    {
      id: "ai-tv-1",
      assetId: "tv-console-01",
      position: [cx, 0, D - 0.55],
      rotationY: Math.PI,
      scale: [1, 1, 1],
      materialOverrides: {},
    },
    {
      id: "ai-chair-1",
      assetId: "armchair-01",
      position: [Math.max(1.0, cx - 1.85), 0, cz],
      rotationY: Math.PI * 0.45,
      scale: [1, 1, 1],
      materialOverrides: {},
    },
    {
      id: "ai-lamp-1",
      assetId: "floor-lamp-01",
      position: [Math.max(0.85, cx - 2.1), 0, Math.max(0.9, cz - 1.45)],
      rotationY: 0,
      scale: [1, 1, 1],
      materialOverrides: {},
    },
    {
      id: "ai-plant-1",
      assetId: "plant-01",
      position: [W - 0.85, 0, 0.95],
      rotationY: 0,
      scale: [1, 1, 1],
      materialOverrides: {},
    },
  ];

  if (manyPlants || W >= 7) {
    objects.push(
      {
        id: "ai-plant-2",
        assetId: "plant-01",
        position: [0.85, 0, D - 0.9],
        rotationY: 0,
        scale: [0.95, 0.95, 0.95],
        materialOverrides: {},
      },
      {
        id: "ai-chair-2",
        assetId: "armchair-01",
        position: [Math.min(W - 1.0, cx + 1.85), 0, cz],
        rotationY: -Math.PI * 0.45,
        scale: [1, 1, 1],
        materialOverrides: {},
      },
    );
  }

  return {
    schemaVersion: 1,
    unit: "m",
    environment: { hdrPreset: mat.hdr, exposure: 1.0, sunAzimuth: 135 },
    floors: [
      {
        id: "floor-1",
        elevation: 0,
        ceilingHeight: H,
        nodes: {
          n1: { x: 0, y: 0 },
          n2: { x: W, y: 0 },
          n3: { x: W, y: D },
          n4: { x: 0, y: D },
        },
        walls: [
          {
            id: "w-north",
            start: "n1",
            end: "n2",
            thickness: 0.16,
            height: H,
            materialLeft: mat.wall,
            materialRight: mat.wall,
            openings: [
              {
                id: "win-1",
                type: "window",
                offset: Math.max(0.6, (W - 2.4) / 2),
                width: Math.min(2.4, W - 1.2),
                height: 1.4,
                sillHeight: 0.9,
              },
            ],
          },
          {
            id: "w-east",
            start: "n2",
            end: "n3",
            thickness: 0.16,
            height: H,
            materialLeft: mat.wall,
            materialRight: mat.wall,
            openings: [],
          },
          {
            id: "w-south",
            start: "n3",
            end: "n4",
            thickness: 0.16,
            height: H,
            materialLeft: mat.wall,
            materialRight: mat.wall,
            openings: [
              {
                id: "door-1",
                type: "door",
                offset: 0.65,
                width: 0.95,
                height: 2.1,
                sillHeight: 0,
              },
            ],
          },
          {
            id: "w-west",
            start: "n4",
            end: "n1",
            thickness: 0.16,
            height: H,
            materialLeft: mat.wall,
            materialRight: mat.wall,
            openings: [],
          },
        ],
        rooms: [
          {
            id: "ai-room-1",
            name: "AI Generated Room",
            type: "living",
            nodeIds: ["n1", "n2", "n3", "n4"],
            floorMaterialId: mat.floor,
          },
        ],
        objects,
      },
    ],
  };
}

export async function generateLayoutWithAi(
  input: z.infer<typeof GenerateLayoutRequestSchema>,
) {
  const W = input.width_m ?? 7.0;
  const D = input.depth_m ?? 5.5;
  const styleKey = pickStyleFromPrompt(input.prompt, input.style);
  const apiKey = process.env.GEMINI_API_KEY;

  if (apiKey) {
    try {
      const sysPrompt =
        `Return ONLY valid JSON matching SceneDocument v1 (unit:"m", schemaVersion:1). ` +
        `Room size: ${W}m x ${D}m. Style: ${styleKey}. ` +
        `Allowed wall materials: mat-paint-white, mat-paint-sage, mat-paint-sand, mat-paint-slate. ` +
        `Allowed floor materials: mat-oak-floor, mat-walnut-floor, mat-terrazzo, mat-marble. ` +
        `Allowed assetId: sofa-l-01, armchair-01, coffee-table-01, tv-console-01, rug-01, floor-lamp-01, plant-01. ` +
        `Allowed hdrPreset: daylight, golden_hour, evening. Keep all objects inside [0.6, ${W - 0.6}] x [0.6, ${D - 0.6}]. ` +
        `User request: ${input.prompt}`;

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: sysPrompt }] }],
            generationConfig: { responseMimeType: "application/json" },
          }),
        },
      );

      if (res.ok) {
        const data = (await res.json()) as {
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string }> };
          }>;
        };
        const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (rawText) {
          const parsed = SceneDocumentSchema.safeParse(JSON.parse(rawText));
          if (parsed.success) {
            return {
              source: "gemini" as const,
              style: styleKey,
              summary: `?? t?o b? c?c ${W}?${D}m phong c?ch ${styleKey} b?ng Gemini AI.`,
              scene: parsed.data,
            };
          }
        }
      }
    } catch {
      // Fallback below if network or JSON parse fails
    }
  }

  return {
    source: "fallback" as const,
    style: styleKey,
    summary: `?? t?o b? c?c ${W}?${D}m phong c?ch ${styleKey} (m?u th?ng minh ? th?m GEMINI_API_KEY ?? d?ng Gemini tr?c ti?p).`,
    scene: buildFallbackScene(input.prompt, W, D, styleKey),
  };
}
