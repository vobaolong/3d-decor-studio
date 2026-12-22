import { z } from "zod";
import { v7 as uuidv7 } from "uuid";
import { nowUnixMs } from "./auth.js";
import { SceneDocumentSchema, type SceneDocument } from "./domain/scene.js";

export const ProjectSchema = z
  .object({
    id: z.string(),
    workspace_id: z.string(),
    title: z.string(),
    unit_system: z.string(),
    scene_version: z.number(),
    scene: SceneDocumentSchema.nullable(),
    share_slug: z.string().nullable(),
    is_public: z.boolean(),
    updated_at: z.number(),
  })
  .openapi("Project");

export const AssetSchema = z
  .object({
    id: z.string(),
    workspace_id: z.string().nullable(),
    name: z.string(),
    asset_type: z.string(),
    category: z.string(),
    object_key: z.string().nullable(),
  })
  .openapi("Asset");

export const RenderJobSchema = z
  .object({
    id: z.string(),
    project_id: z.string(),
    workspace_id: z.string(),
    requested_by: z.string(),
    idempotency_key: z.string().nullable(),
    job_type: z.string(),
    lighting_preset: z.string(),
    status: z.string(),
    progress: z.number(),
    cost_credits: z.number(),
    output_url: z.string().nullable(),
    created_at: z.number(),
    finished_at: z.number().nullable(),
  })
  .openapi("RenderJob");

export type Project = z.infer<typeof ProjectSchema>;
export type Asset = z.infer<typeof AssetSchema>;
export type RenderJob = z.infer<typeof RenderJobSchema>;

export class RepositoryError extends Error {
  readonly kind: "not_found" | "conflict";
  readonly currentVersion?: number;
  readonly updatedAt?: number;

  private constructor(
    kind: "not_found" | "conflict",
    message: string,
    currentVersion?: number,
    updatedAt?: number,
  ) {
    super(message);
    this.name = "RepositoryError";
    this.kind = kind;
    this.currentVersion = currentVersion;
    this.updatedAt = updatedAt;
  }

  static notFound(): RepositoryError {
    return new RepositoryError("not_found", "Resource not found.");
  }

  static conflict(currentVersion: number, updatedAt: number): RepositoryError {
    return new RepositoryError(
      "conflict",
      "Scene version does not match current server version.",
      currentVersion,
      updatedAt,
    );
  }
}

/**
 * Repository interface kept swappable: MemoryRepositories (default) and
 * LibSqlRepositories (@libsql/client) both implement it, mirroring the Rust
 * StudioRepositories trait so Neon PostgreSQL can be added later.
 */
export interface StudioRepositories {
  listForWorkspace(workspaceId: string): Promise<Project[]>;
  get(id: string): Promise<Project>;
  getByShareSlug(slug: string): Promise<Project>;
  create(
    title: string,
    workspaceId: string,
    scene?: SceneDocument,
  ): Promise<Project>;
  updateScene(
    id: string,
    expectedVersion: number,
    scene: SceneDocument,
  ): Promise<Project>;
  setShare(id: string, isPublic: boolean): Promise<Project>;
  listAssets(workspaceId: string, category?: string | null): Promise<Asset[]>;
  registerAsset(
    workspaceId: string,
    name: string,
    assetType: string,
    category: string,
    objectKey: string,
  ): Promise<Asset>;
  createOrGetByIdempotency(job: RenderJob): Promise<[RenderJob, boolean]>;
  getRenderJob(id: string): Promise<RenderJob>;
}

function shareSlugFrom(): string {
  const short = uuidv7().replace(/-/g, "");
  return `p-${short.slice(short.length - 10)}`;
}

export class MemoryRepositories implements StudioRepositories {
  readonly projects = new Map<string, Project>();
  readonly assets: Asset[] = [];
  readonly renderJobs = new Map<string, RenderJob>();
  readonly renderIdempotency = new Map<string, string>();

  async listForWorkspace(workspaceId: string): Promise<Project[]> {
    return [...this.projects.values()]
      .filter((p) => p.workspace_id === workspaceId)
      .sort((a, b) => b.updated_at - a.updated_at);
  }

  async get(id: string): Promise<Project> {
    const project = this.projects.get(id);
    if (!project) throw RepositoryError.notFound();
    return { ...project };
  }

  async getByShareSlug(slug: string): Promise<Project> {
    const project = [...this.projects.values()].find(
      (p) => p.is_public && p.share_slug === slug,
    );
    if (!project) throw RepositoryError.notFound();
    return { ...project };
  }

  async create(
    title: string,
    workspaceId: string,
    scene?: SceneDocument,
  ): Promise<Project> {
    const project: Project = {
      id: uuidv7(),
      workspace_id: workspaceId,
      title,
      unit_system: "metric",
      scene_version: 1,
      scene: scene ?? null,
      share_slug: null,
      is_public: false,
      updated_at: nowUnixMs(),
    };
    this.projects.set(project.id, project);
    return { ...project };
  }

  async updateScene(
    id: string,
    expectedVersion: number,
    scene: SceneDocument,
  ): Promise<Project> {
    const project = this.projects.get(id);
    if (!project) throw RepositoryError.notFound();
    if (project.scene_version !== expectedVersion) {
      throw RepositoryError.conflict(project.scene_version, project.updated_at);
    }
    project.scene_version += 1;
    project.scene = scene;
    project.updated_at = nowUnixMs();
    return { ...project };
  }

  async setShare(id: string, isPublic: boolean): Promise<Project> {
    const project = this.projects.get(id);
    if (!project) throw RepositoryError.notFound();
    if (isPublic && !project.share_slug) {
      project.share_slug = shareSlugFrom();
    }
    project.is_public = isPublic;
    project.updated_at = nowUnixMs();
    return { ...project };
  }

  async listAssets(
    workspaceId: string,
    category?: string | null,
  ): Promise<Asset[]> {
    return this.assets.filter(
      (a) =>
        (a.workspace_id === null || a.workspace_id === workspaceId) &&
        (category == null || a.category === category),
    );
  }

  async registerAsset(
    workspaceId: string,
    name: string,
    assetType: string,
    category: string,
    objectKey: string,
  ): Promise<Asset> {
    const asset: Asset = {
      id: uuidv7(),
      workspace_id: workspaceId,
      name,
      asset_type: assetType,
      category,
      object_key: objectKey,
    };
    this.assets.push(asset);
    return { ...asset };
  }

  async createOrGetByIdempotency(
    job: RenderJob,
  ): Promise<[RenderJob, boolean]> {
    if (job.idempotency_key) {
      const scopedKey = `${job.workspace_id}:${job.idempotency_key}`;
      const existingId = this.renderIdempotency.get(scopedKey);
      if (existingId) {
        const existing = this.renderJobs.get(existingId);
        if (existing) return [{ ...existing }, false];
      }
      this.renderIdempotency.set(scopedKey, job.id);
    }
    this.renderJobs.set(job.id, job);
    return [{ ...job }, true];
  }

  async getRenderJob(id: string): Promise<RenderJob> {
    const job = this.renderJobs.get(id);
    if (!job) throw RepositoryError.notFound();
    return { ...job };
  }
}
