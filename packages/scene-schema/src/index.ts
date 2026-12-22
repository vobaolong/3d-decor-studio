import { z } from "zod";

const meter = z.number().finite();
const id = z.string().min(1);

export const SceneNodeSchema = z.object({
  x: meter,
  y: meter,
});

export const OpeningSchema = z.object({
  id,
  type: z.enum(["door", "window"]),
  assetId: id.optional(),
  offset: meter.nonnegative(),
  width: meter.positive(),
  height: meter.positive(),
  sillHeight: meter.nonnegative(),
});

export const WallSchema = z.object({
  id,
  start: id,
  end: id,
  thickness: meter.positive(),
  height: meter.positive(),
  materialLeft: id.optional(),
  materialRight: id.optional(),
  openings: z.array(OpeningSchema),
});

export const RoomSchema = z.object({
  id,
  name: z.string().min(1),
  type: z.string().min(1),
  nodeIds: z.array(id).min(3),
  floorMaterialId: id.optional(),
});

export const SceneObjectSchema = z.object({
  id,
  assetId: id,
  position: z.tuple([meter, meter, meter]),
  rotationY: meter,
  scale: z.tuple([meter.positive(), meter.positive(), meter.positive()]),
  materialOverrides: z.record(id, id),
});

export const FloorSchema = z.object({
  id,
  elevation: meter,
  ceilingHeight: meter.positive(),
  nodes: z.record(id, SceneNodeSchema),
  walls: z.array(WallSchema),
  rooms: z.array(RoomSchema),
  objects: z.array(SceneObjectSchema),
});

export const EnvironmentSchema = z.object({
  hdrPreset: id,
  exposure: meter,
  sunAzimuth: meter,
});

export const SceneDocumentSchema = z.object({
  schemaVersion: z.literal(1),
  unit: z.literal("m"),
  floors: z.array(FloorSchema),
  environment: EnvironmentSchema,
});

export type SceneDocument = z.infer<typeof SceneDocumentSchema>;
export type Floor = z.infer<typeof FloorSchema>;
export type Wall = z.infer<typeof WallSchema>;
export type Opening = z.infer<typeof OpeningSchema>;
export type Room = z.infer<typeof RoomSchema>;
export type SceneObject = z.infer<typeof SceneObjectSchema>;

export { fixtureSceneDocument } from "./fixture";
