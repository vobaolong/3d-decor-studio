import type {
  AssetDto,
  CompleteUploadRequest,
  CreateProjectRequest,
  CreateRenderRequest,
  ErrorEnvelope,
  HealthResponse,
  PresignUploadRequest,
  PresignUploadResponse,
  ProjectDto,
  RenderJobDto,
  SceneUpdateRequest,
  ShareProjectRequest,
  ShareProjectResponse,
} from "./schema";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";

export class ApiError extends Error {
  status: number;
  code: string;
  details?: Record<string, unknown>;
  requestId?: string;

  constructor(status: number, envelope?: ErrorEnvelope) {
    super(envelope?.error.message ?? `Request failed with status ${status}`);
    this.name = "ApiError";
    this.status = status;
    this.code = envelope?.error.code ?? "UNKNOWN_ERROR";
    this.details = envelope?.error.details;
    this.requestId = envelope?.error.requestId;
  }
}

async function request<T>(
  path: string,
  options: RequestInit & { token?: string } = {},
): Promise<T> {
  const { token, headers, ...init } = options;
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
  });

  if (!res.ok) {
    let envelope: ErrorEnvelope | undefined;
    try {
      envelope = (await res.json()) as ErrorEnvelope;
    } catch {
      envelope = undefined;
    }
    throw new ApiError(res.status, envelope);
  }

  return (await res.json()) as T;
}

export const apiClient = {
  health: () => request<HealthResponse>("/health"),

  listProjects: (token?: string) =>
    request<ProjectDto[]>("/api/v1/projects", { token }),

  createProject: (body: CreateProjectRequest, token?: string) =>
    request<ProjectDto>("/api/v1/projects", {
      method: "POST",
      body: JSON.stringify(body),
      token,
    }),

  getProject: (id: string, token?: string) =>
    request<ProjectDto>(`/api/v1/projects/${id}`, { token }),

  updateScene: (id: string, body: SceneUpdateRequest, token?: string) =>
    request<ProjectDto>(`/api/v1/projects/${id}/scene`, {
      method: "PATCH",
      body: JSON.stringify(body),
      token,
    }),

  createRender: (
    projectId: string,
    body: CreateRenderRequest,
    idempotencyKey?: string,
    token?: string,
  ) =>
    request<RenderJobDto>(`/api/v1/projects/${projectId}/renders`, {
      method: "POST",
      body: JSON.stringify(body),
      headers: idempotencyKey
        ? { "Idempotency-Key": idempotencyKey }
        : undefined,
      token,
    }),

  getRender: (jobId: string, token?: string) =>
    request<RenderJobDto>(`/api/v1/renders/${jobId}`, { token }),

  shareProject: (id: string, body: ShareProjectRequest, token?: string) =>
    request<ShareProjectResponse>(`/api/v1/projects/${id}/share`, {
      method: "POST",
      body: JSON.stringify(body),
      token,
    }),

  getSharedProject: (slug: string) =>
    request<ProjectDto>(`/api/v1/share/${slug}`),

  listAssets: (category?: string, token?: string) => {
    const query = category ? `?category=${encodeURIComponent(category)}` : "";
    return request<AssetDto[]>(`/api/v1/assets${query}`, { token });
  },

  presignUpload: (body: PresignUploadRequest, token?: string) =>
    request<PresignUploadResponse>("/api/v1/assets/presign-upload", {
      method: "POST",
      body: JSON.stringify(body),
      token,
    }),

  completeUpload: (body: CompleteUploadRequest, token?: string) =>
    request<AssetDto>("/api/v1/assets/complete-upload", {
      method: "POST",
      body: JSON.stringify(body),
      token,
    }),
};
