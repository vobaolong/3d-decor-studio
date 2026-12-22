import { Hono } from "hono";
import { OpenAPIHono } from "@hono/zod-openapi";
import { cors } from "hono/cors";
import { compress } from "hono/compress";
import { v7 as uuidv7 } from "uuid";
import { AppError } from "./error.js";
import {
  extractAuth,
  nowUnixMs,
  requireEditorRole,
  requireWorkspaceAccess,
} from "./auth.js";
import {
  MemoryRepositories,
  RepositoryError,
  type StudioRepositories,
} from "./repositories.js";
import {
  StubObjectStorage,
  buildObjectKey,
  validateUploadRequest,
} from "./storage.js";
import { computeBom, type BomReport } from "./bom.js";
import {
  completeUploadRoute,
  createProjectRoute,
  createRenderJobRoute,
  getProjectBomRoute,
  getProjectRoute,
  getRenderJobRoute,
  getSharedProjectRoute,
  healthRoute,
  listAssetsRoute,
  listProjectsRoute,
  presignUploadRoute,
  shareProjectRoute,
  updateSceneRoute,
} from "./routes/definitions.js";
import { generateLayoutRoute, generateLayoutWithAi } from "./routes/ai.js";

export interface AppState {
  repositories: StudioRepositories;
  storage: StubObjectStorage;
}

const JOB_TYPE_COSTS: Record<string, number> = {
  image_hd: 1,
  image_4k: 3,
  panorama_360: 4,
};

const LIGHTING_PRESETS = new Set(["daylight", "golden_hour", "evening"]);

function mapRepositoryError(error: unknown): never {
  if (error instanceof RepositoryError) {
    if (
      error.kind === "conflict" &&
      error.currentVersion !== undefined &&
      error.updatedAt !== undefined
    ) {
      throw AppError.conflict(error.currentVersion, error.updatedAt);
    }
    throw AppError.notFound("Resource not found.");
  }
  throw error;
}

function guard<T>(fn: () => T | Promise<T>): T | Promise<T> {
  try {
    const result = fn();
    if (result instanceof Promise) {
      return result.catch((error: unknown) => mapRepositoryError(error));
    }
    return result;
  } catch (error) {
    return mapRepositoryError(error);
  }
}

export function createApp(state: AppState) {
  const app = new OpenAPIHono();

  // Mirror tower-http layers: compression, permissive CORS, request tracing.
  app.use("*", compress());
  app.use("*", cors());

  // Loosen the typed handler contract: handlers throw the shared AppError
  // envelope and return plain JSON responses.
  const openapiRoute = (
    app as unknown as {
      openapi: (
        route: Parameters<OpenAPIHono["openapi"]>[0],
        handler: (c: any) => Response | Promise<Response>,
      ) => void;
    }
  ).openapi.bind(app);

  openapiRoute(healthRoute, (c) => c.json({ status: "ok" }));

  openapiRoute(listProjectsRoute, async (c) => {
    const auth = extractAuth(c);
    const projects = await state.repositories.listForWorkspace(
      auth.workspaceId,
    );
    return c.json(projects);
  });

  openapiRoute(createProjectRoute, async (c) => {
    const auth = extractAuth(c);
    requireEditorRole(auth);
    const { title, workspace_id: workspaceId, scene } = c.req.valid("json");
    requireWorkspaceAccess(auth, workspaceId);

    const trimmed = title.trim();
    if (!trimmed || trimmed.length > 160) {
      throw AppError.badRequest(
        "Project title must be between 1 and 160 characters.",
      );
    }

    const project = await state.repositories.create(
      trimmed,
      workspaceId,
      scene,
    );
    return c.json(project, 201);
  });

  openapiRoute(getProjectRoute, async (c) => {
    const auth = extractAuth(c);
    const { id } = c.req.valid("param");
    const project = await guard(() => state.repositories.get(id));
    requireWorkspaceAccess(auth, project.workspace_id);
    return c.json(project);
  });

  openapiRoute(updateSceneRoute, async (c) => {
    const auth = extractAuth(c);
    requireEditorRole(auth);
    const { id } = c.req.valid("param");
    const { expected_version: expectedVersion, scene } = c.req.valid("json");

    const existing = await guard(() => state.repositories.get(id));
    requireWorkspaceAccess(auth, existing.workspace_id);

    const updated = await guard(() =>
      state.repositories.updateScene(id, expectedVersion, scene),
    );
    return c.json(updated);
  });

  openapiRoute(getProjectBomRoute, async (c) => {
    const auth = extractAuth(c);
    const { id } = c.req.valid("param");
    const project = await guard(() => state.repositories.get(id));
    requireWorkspaceAccess(auth, project.workspace_id);

    if (!project.scene) {
      const empty: BomReport = {
        project_id: project.id,
        floor_area_m2: 0,
        total_wall_length_m: 0,
        net_wall_area_m2: 0,
        opening_count: 0,
        furniture_items: [],
      };
      return c.json(empty);
    }
    return c.json(computeBom(project.id, project.scene));
  });

  openapiRoute(createRenderJobRoute, async (c) => {
    const auth = extractAuth(c);
    requireEditorRole(auth);
    const { id } = c.req.valid("param");
    const { job_type: jobType, lighting_preset: lightingPresetRaw } =
      c.req.valid("json");
    const project = await guard(() => state.repositories.get(id));
    requireWorkspaceAccess(auth, project.workspace_id);

    const costCredits = JOB_TYPE_COSTS[jobType];
    if (costCredits === undefined) {
      throw AppError.badRequest(
        "job_type must be one of: image_hd, image_4k, panorama_360.",
      );
    }

    const lightingPreset = lightingPresetRaw ?? "daylight";
    if (!LIGHTING_PRESETS.has(lightingPreset)) {
      throw AppError.badRequest(
        "lighting_preset must be one of: daylight, golden_hour, evening.",
      );
    }

    const rawKey = c.req.header("idempotency-key")?.trim();
    const idempotencyKey = rawKey ? rawKey : null;

    const candidate = {
      id: uuidv7(),
      project_id: project.id,
      workspace_id: project.workspace_id,
      requested_by: auth.userId,
      idempotency_key: idempotencyKey,
      job_type: jobType,
      lighting_preset: lightingPreset,
      status: "queued",
      progress: 0,
      cost_credits: costCredits,
      output_url: null,
      created_at: nowUnixMs(),
      finished_at: null,
    };

    const [job, createdNew] =
      await state.repositories.createOrGetByIdempotency(candidate);
    return c.json(job, createdNew ? 201 : 200);
  });

  openapiRoute(getRenderJobRoute, async (c) => {
    const auth = extractAuth(c);
    const { job_id: jobId } = c.req.valid("param");
    const job = await guard(() => state.repositories.getRenderJob(jobId));
    requireWorkspaceAccess(auth, job.workspace_id);
    return c.json(job);
  });

  openapiRoute(shareProjectRoute, async (c) => {
    const auth = extractAuth(c);
    requireEditorRole(auth);
    const { id } = c.req.valid("param");
    const { is_public: isPublic } = c.req.valid("json");

    const existing = await guard(() => state.repositories.get(id));
    requireWorkspaceAccess(auth, existing.workspace_id);

    const updated = await guard(() =>
      state.repositories.setShare(id, isPublic),
    );
    const shareUrl =
      updated.share_slug && updated.is_public
        ? `/share/${updated.share_slug}`
        : null;

    return c.json({
      project_id: updated.id,
      is_public: updated.is_public,
      share_slug: updated.share_slug,
      share_url: shareUrl,
    });
  });

  openapiRoute(getSharedProjectRoute, async (c) => {
    const { slug } = c.req.valid("param");
    const project = await guard(() => state.repositories.getByShareSlug(slug));
    return c.json(project);
  });

  openapiRoute(listAssetsRoute, async (c) => {
    const auth = extractAuth(c);
    const { category } = c.req.valid("query");
    return c.json(
      state.repositories.listAssets(auth.workspaceId, category ?? null),
    );
  });

  openapiRoute(presignUploadRoute, async (c) => {
    const auth = extractAuth(c);
    requireEditorRole(auth);
    const {
      filename,
      content_type: contentType,
      size_bytes: sizeBytes,
    } = c.req.valid("json");
    const scope = validateUploadRequest(filename, contentType, sizeBytes);
    const objectKey = buildObjectKey(auth.workspaceId, scope, filename);
    const presigned = await state.storage.presignUpload(
      objectKey,
      contentType,
      300,
    );
    return c.json(presigned);
  });

  openapiRoute(completeUploadRoute, async (c) => {
    const auth = extractAuth(c);
    requireEditorRole(auth);
    const {
      name,
      asset_type: assetType,
      category,
      object_key: objectKey,
    } = c.req.valid("json");

    const expectedPrefix = `workspaces/${auth.workspaceId}/`;
    if (!objectKey.startsWith(expectedPrefix)) {
      throw AppError.forbidden("Object key does not belong to your workspace.");
    }
    if (!name.trim()) {
      throw AppError.badRequest("Asset name is required.");
    }
    if (!["model", "material", "hdr"].includes(assetType)) {
      throw AppError.badRequest(
        "asset_type must be one of: model, material, hdr.",
      );
    }

    const asset = await state.repositories.registerAsset(
      auth.workspaceId,
      name.trim(),
      assetType,
      category.trim(),
      objectKey,
    );
    return c.json(asset, 201);
  });

  openapiRoute(generateLayoutRoute, async (c) => {
    const input = c.req.valid("json");
    const result = await generateLayoutWithAi(input);
    return c.json(result, 200);
  });

  // Error envelope: { error: { code, message, details?, requestId } }
  app.onError((err, c) => {
    if (err instanceof AppError) {
      return c.json(err.toEnvelope(), err.status);
    }
    const internal = AppError.internal("Unexpected server error.");
    console.error(err);
    return c.json(internal.toEnvelope(), internal.status);
  });

  app.doc("/api/v1/openapi.json", {
    openapi: "3.0.0",
    info: {
      title: "My 3D Studio API",
      version: "0.1.0",
      description: "Backend API for 2D/3D interior design platform",
    },
  });

  return app;
}

export function testState(): AppState {
  return {
    repositories: new MemoryRepositories(),
    storage: new StubObjectStorage("https://assets.local.example"),
  };
}

export function authHeader(token: string): Record<string, string> {
  return { authorization: `Bearer ${token}` };
}
