import { createRoute, z } from "@hono/zod-openapi";
import {
  ProjectSchema,
  AssetSchema,
  RenderJobSchema,
} from "../repositories.js";
import { SceneDocumentSchema } from "../domain/scene.js";
import { BomReportSchema } from "../bom.js";
import { PresignedUploadSchema } from "../storage.js";
import { ErrorEnvelopeSchema } from "../error.js";

const envelope = (description: string) => ({
  description,
  content: { "application/json": { schema: ErrorEnvelopeSchema } },
});

export const healthRoute = createRoute({
  method: "get",
  path: "/health",
  tags: ["system"],
  responses: {
    200: {
      description: "Service is healthy",
      content: {
        "application/json": {
          schema: z.object({ status: z.string() }).openapi("HealthResponse"),
        },
      },
    },
  },
});

export const listProjectsRoute = createRoute({
  method: "get",
  path: "/api/v1/projects",
  tags: ["projects"],
  security: [{ bearerAuth: [] }],
  responses: {
    200: {
      description: "Workspace projects",
      content: { "application/json": { schema: z.array(ProjectSchema) } },
    },
    401: envelope("Unauthorized"),
  },
});

export const createProjectRoute = createRoute({
  method: "post",
  path: "/api/v1/projects",
  tags: ["projects"],
  security: [{ bearerAuth: [] }],
  request: {
    body: {
      content: {
        "application/json": {
          schema: z
            .object({
              title: z.string(),
              workspace_id: z.string(),
              scene: SceneDocumentSchema.optional(),
            })
            .openapi("CreateProjectRequest"),
        },
      },
    },
  },
  responses: {
    201: {
      description: "Project created",
      content: { "application/json": { schema: ProjectSchema } },
    },
    400: envelope("Validation error"),
    401: envelope("Unauthorized"),
    403: envelope("Forbidden"),
  },
});

const projectPath = z.object({ id: z.string().openapi("ProjectId") });

export const getProjectRoute = createRoute({
  method: "get",
  path: "/api/v1/projects/{id}",
  tags: ["projects"],
  security: [{ bearerAuth: [] }],
  request: { params: projectPath },
  responses: {
    200: {
      description: "Project details",
      content: { "application/json": { schema: ProjectSchema } },
    },
    401: envelope("Unauthorized"),
    403: envelope("Forbidden"),
    404: envelope("Not found"),
  },
});

export const updateSceneRoute = createRoute({
  method: "patch",
  path: "/api/v1/projects/{id}/scene",
  tags: ["projects"],
  security: [{ bearerAuth: [] }],
  request: {
    params: projectPath,
    body: {
      content: {
        "application/json": {
          schema: z
            .object({
              expected_version: z.number(),
              scene: SceneDocumentSchema,
            })
            .openapi("SceneUpdateRequest"),
        },
      },
    },
  },
  responses: {
    200: {
      description: "Scene updated",
      content: { "application/json": { schema: ProjectSchema } },
    },
    401: envelope("Unauthorized"),
    403: envelope("Forbidden"),
    404: envelope("Not found"),
    409: envelope("Version conflict"),
  },
});

export const getProjectBomRoute = createRoute({
  method: "get",
  path: "/api/v1/projects/{id}/bom",
  tags: ["projects"],
  security: [{ bearerAuth: [] }],
  request: { params: projectPath },
  responses: {
    200: {
      description: "Bill of Materials report",
      content: { "application/json": { schema: BomReportSchema } },
    },
    401: envelope("Unauthorized"),
    403: envelope("Forbidden"),
    404: envelope("Not found"),
  },
});

export const createRenderJobRoute = createRoute({
  method: "post",
  path: "/api/v1/projects/{id}/renders",
  tags: ["renders"],
  security: [{ bearerAuth: [] }],
  request: {
    params: projectPath,
    headers: z.object({
      "Idempotency-Key": z.string().optional().openapi("IdempotencyKey"),
    }),
    body: {
      content: {
        "application/json": {
          schema: z
            .object({
              job_type: z.string(),
              lighting_preset: z.string().nullish(),
            })
            .openapi("CreateRenderRequest"),
        },
      },
    },
  },
  responses: {
    201: {
      description: "Render job queued",
      content: { "application/json": { schema: RenderJobSchema } },
    },
    200: {
      description: "Existing render job returned via Idempotency-Key",
      content: { "application/json": { schema: RenderJobSchema } },
    },
    400: envelope("Validation error"),
    401: envelope("Unauthorized"),
    403: envelope("Forbidden"),
    404: envelope("Not found"),
  },
});

export const getRenderJobRoute = createRoute({
  method: "get",
  path: "/api/v1/renders/{job_id}",
  tags: ["renders"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({ job_id: z.string().openapi("RenderJobId") }),
  },
  responses: {
    200: {
      description: "Render job details",
      content: { "application/json": { schema: RenderJobSchema } },
    },
    401: envelope("Unauthorized"),
    403: envelope("Forbidden"),
    404: envelope("Not found"),
  },
});

export const shareProjectRoute = createRoute({
  method: "post",
  path: "/api/v1/projects/{id}/share",
  tags: ["projects"],
  security: [{ bearerAuth: [] }],
  request: {
    params: projectPath,
    body: {
      content: {
        "application/json": {
          schema: z
            .object({ is_public: z.boolean() })
            .openapi("ShareProjectRequest"),
        },
      },
    },
  },
  responses: {
    200: {
      description: "Share settings updated",
      content: {
        "application/json": {
          schema: z
            .object({
              project_id: z.string(),
              is_public: z.boolean(),
              share_slug: z.string().nullable(),
              share_url: z.string().nullable(),
            })
            .openapi("ShareProjectResponse"),
        },
      },
    },
    401: envelope("Unauthorized"),
    403: envelope("Forbidden"),
    404: envelope("Not found"),
  },
});

export const getSharedProjectRoute = createRoute({
  method: "get",
  path: "/api/v1/share/{slug}",
  tags: ["share"],
  request: {
    params: z.object({ slug: z.string().openapi("ShareSlug") }),
  },
  responses: {
    200: {
      description: "Public read-only project",
      content: { "application/json": { schema: ProjectSchema } },
    },
    404: envelope("Not found"),
  },
});

export const listAssetsRoute = createRoute({
  method: "get",
  path: "/api/v1/assets",
  tags: ["assets"],
  security: [{ bearerAuth: [] }],
  request: {
    query: z.object({
      category: z.string().optional().openapi("AssetCategory"),
    }),
  },
  responses: {
    200: {
      description: "Available assets",
      content: { "application/json": { schema: z.array(AssetSchema) } },
    },
    401: envelope("Unauthorized"),
  },
});

export const presignUploadRoute = createRoute({
  method: "post",
  path: "/api/v1/assets/presign-upload",
  tags: ["assets"],
  security: [{ bearerAuth: [] }],
  request: {
    body: {
      content: {
        "application/json": {
          schema: z
            .object({
              filename: z.string(),
              content_type: z.string(),
              size_bytes: z.number(),
            })
            .openapi("PresignUploadRequest"),
        },
      },
    },
  },
  responses: {
    200: {
      description: "Presigned upload URL issued",
      content: { "application/json": { schema: PresignedUploadSchema } },
    },
    400: envelope("Validation error"),
    401: envelope("Unauthorized"),
    403: envelope("Forbidden"),
  },
});

export const completeUploadRoute = createRoute({
  method: "post",
  path: "/api/v1/assets/complete-upload",
  tags: ["assets"],
  security: [{ bearerAuth: [] }],
  request: {
    body: {
      content: {
        "application/json": {
          schema: z
            .object({
              name: z.string(),
              asset_type: z.string(),
              category: z.string(),
              object_key: z.string(),
            })
            .openapi("CompleteUploadRequest"),
        },
      },
    },
  },
  responses: {
    201: {
      description: "Asset registered",
      content: { "application/json": { schema: AssetSchema } },
    },
    400: envelope("Validation error"),
    401: envelope("Unauthorized"),
    403: envelope("Forbidden"),
  },
});
