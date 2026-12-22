import { z } from "zod";

export const SceneNodeSchema = z
  .object({ x: z.number(), y: z.number() })
  .openapi("SceneNode");

export const OpeningTypeSchema = z
  .enum(["door", "window"])
  .openapi("OpeningType");

export const OpeningSchema = z
  .object({
    id: z.string(),
    type: OpeningTypeSchema,
    assetId: z.string().nullish(),
    offset: z.number(),
    width: z.number(),
    height: z.number(),
    sillHeight: z.number(),
  })
  .openapi("Opening");

export const WallSchema = z
  .object({
    id: z.string(),
    start: z.string(),
    end: z.string(),
    thickness: z.number(),
    height: z.number(),
    materialLeft: z.string().nullish(),
    materialRight: z.string().nullish(),
    openings: z.array(OpeningSchema),
  })
  .openapi("Wall");

export const RoomSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    type: z.string(),
    nodeIds: z.array(z.string()),
    floorMaterialId: z.string().nullish(),
  })
  .openapi("Room");

export const SceneObjectSchema = z
  .object({
    id: z.string(),
    assetId: z.string(),
    position: z.tuple([z.number(), z.number(), z.number()]),
    rotationY: z.number(),
    scale: z.tuple([z.number(), z.number(), z.number()]),
    materialOverrides: z.record(z.string(), z.string()).default({}),
  })
  .openapi("SceneObject");

export const FloorSchema = z
  .object({
    id: z.string(),
    elevation: z.number(),
    ceilingHeight: z.number(),
    nodes: z.record(z.string(), SceneNodeSchema),
    walls: z.array(WallSchema),
    rooms: z.array(RoomSchema),
    objects: z.array(SceneObjectSchema),
  })
  .openapi("Floor");

export const EnvironmentSchema = z
  .object({
    hdrPreset: z.string(),
    exposure: z.number(),
    sunAzimuth: z.number(),
  })
  .openapi("Environment");

export const SceneDocumentSchema = z
  .object({
    schemaVersion: z.number(),
    unit: z.string(),
    floors: z.array(FloorSchema),
    environment: EnvironmentSchema,
  })
  .openapi("SceneDocument");

export type SceneNode = z.infer<typeof SceneNodeSchema>;
export type Opening = z.infer<typeof OpeningSchema>;
export type Wall = z.infer<typeof WallSchema>;
export type Room = z.infer<typeof RoomSchema>;
export type SceneObject = z.infer<typeof SceneObjectSchema>;
export type Floor = z.infer<typeof FloorSchema>;
export type Environment = z.infer<typeof EnvironmentSchema>;
export type SceneDocument = z.infer<typeof SceneDocumentSchema>;
