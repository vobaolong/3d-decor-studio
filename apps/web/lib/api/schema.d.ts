import type { SceneDocument } from "@studio/scene-schema";

export interface HealthResponse {
  status: string;
}

export interface ErrorBody {
  code: string;
  message: string;
  details?: Record<string, unknown>;
  requestId: string;
}

export interface ErrorEnvelope {
  error: ErrorBody;
}

export interface ProjectDto {
  id: string;
  workspace_id: string;
  title: string;
  unit_system: "metric" | "imperial" | string;
  scene_version: number;
  scene: SceneDocument | null;
  share_slug: string | null;
  is_public: boolean;
  updated_at: number;
}

export interface AssetDto {
  id: string;
  workspace_id: string | null;
  name: string;
  asset_type: "model" | "material" | "hdr" | string;
  category: string;
  object_key: string | null;
}

export type RenderJobType = "image_hd" | "image_4k" | "panorama_360";
export type RenderLightingPreset = "daylight" | "golden_hour" | "evening";

export interface CreateRenderRequest {
  job_type: RenderJobType;
  lighting_preset?: RenderLightingPreset;
}

export interface RenderJobDto {
  id: string;
  project_id: string;
  workspace_id: string;
  requested_by: string;
  idempotency_key: string | null;
  job_type: RenderJobType | string;
  lighting_preset: RenderLightingPreset | string;
  status: "queued" | "rendering" | "completed" | "failed" | string;
  progress: number;
  cost_credits: number;
  output_url: string | null;
  created_at: number;
  finished_at: number | null;
}

export interface CreateProjectRequest {
  title: string;
  workspace_id: string;
}

export interface SceneUpdateRequest {
  expected_version: number;
  scene: SceneDocument;
}

export interface ShareProjectRequest {
  is_public: boolean;
}

export interface ShareProjectResponse {
  project_id: string;
  is_public: boolean;
  share_slug: string | null;
  share_url: string | null;
}

export interface PresignUploadRequest {
  filename: string;
  content_type: string;
  size_bytes: number;
}

export interface PresignUploadResponse {
  upload_url: string;
  object_key: string;
  expires_in_secs: number;
  public_url: string;
}

export interface CompleteUploadRequest {
  name: string;
  asset_type: "model" | "material" | "hdr";
  category: string;
  object_key: string;
}
