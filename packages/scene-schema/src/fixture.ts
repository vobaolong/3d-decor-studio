import type { SceneDocument } from "./index";

export const fixtureSceneDocument = {
  schemaVersion: 1,
  unit: "m",
  floors: [
    {
      id: "floor-1",
      elevation: 0,
      ceilingHeight: 2.8,
      nodes: {
        n1: { x: 0, y: 0 },
        n2: { x: 5, y: 0 },
        n3: { x: 5, y: 4 },
        n4: { x: 0, y: 4 },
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
          openings: [
            {
              id: "op1",
              type: "door",
              assetId: "door-oak-01",
              offset: 1.2,
              width: 0.9,
              height: 2.1,
              sillHeight: 0,
            },
          ],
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
          id: "obj1",
          assetId: "sofa-l-01",
          position: [2.4, 0, 1.8],
          rotationY: 0,
          scale: [1, 1, 1],
          materialOverrides: { fabric: "mat-linen-beige" },
        },
      ],
    },
  ],
  environment: {
    hdrPreset: "daylight-neutral",
    exposure: 1,
    sunAzimuth: 45,
  },
} satisfies SceneDocument;
