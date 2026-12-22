import { z } from "zod";
import { describe, expect, it } from "vitest";
import { SceneDocumentSchema } from "../../packages/scene-schema/src/index";
import { GenerateLayoutRequestSchema } from "./routes/ai.js";

describe("scene contract consistency", () => {
  it("accepts nullable fields allowed by backend", () => {
    const scene = {
      schemaVersion: 1,
      unit: "m",
      environment: { hdrPreset: "daylight", exposure: 1, sunAzimuth: 0 },
      floors: [
        {
          id: "f1",
          elevation: 0,
          ceilingHeight: 2.8,
          nodes: {},
          walls: [
            {
              id: "w1",
              start: "n1",
              end: "n2",
              thickness: 0.15,
              height: 2.8,
              materialLeft: null,
              materialRight: null,
              openings: [
                {
                  id: "o1",
                  type: "door",
                  assetId: null,
                  offset: 0.2,
                  width: 0.8,
                  height: 2,
                  sillHeight: 0,
                },
              ],
            },
          ],
          rooms: [],
          objects: [],
        },
      ],
    };
    expect(SceneDocumentSchema.parse(scene)).toEqual(scene);
  });
});

describe("AI layout request", () => {
  it("accepts dimensions in UI-supported bounds", () => {
    expect(
      GenerateLayoutRequestSchema.parse({
        prompt: "Room",
        width_m: 3.5,
        depth_m: 16,
      }).width_m,
    ).toBe(3.5);
  });
  it("rejects non-finite dimensions", () => {
    expect(
      GenerateLayoutRequestSchema.safeParse({ prompt: "Room", width_m: NaN })
        .success,
    ).toBe(false);
  });
});
