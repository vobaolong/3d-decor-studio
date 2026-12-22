import {
  createClient,
  type Client,
  type InArgs,
  type Row,
} from "@libsql/client";
import { readFileSync } from "node:fs";
import { v7 as uuidv7 } from "uuid";
import { nowUnixMs } from "./auth.js";
import type { SceneDocument } from "./domain/scene.js";
import {
  type Asset,
  type Project,
  type RenderJob,
  RepositoryError,
  type StudioRepositories,
} from "./repositories.js";

/**
 * libSQL/Turso-backed repositories via @libsql/client.
 * Falls back behavior matches the Rust original: Turso when TURSO_DATABASE_URL
 * is set, otherwise a local `local_dev.db` file (in-memory when :memory:).
 */
export class LibSqlRepositories implements StudioRepositories {
  private readonly conn: Client;

  private constructor(conn: Client) {
    this.conn = conn;
  }

  static async connect(
    url?: string,
    authToken?: string,
  ): Promise<LibSqlRepositories> {
    const tursoUrl = url ?? process.env.TURSO_DATABASE_URL ?? "";
    const conn = tursoUrl
      ? createClient({
          url: tursoUrl,
          authToken: process.env.TURSO_AUTH_TOKEN ?? "",
        })
      : createClient({
          url: process.env.LIBSQL_LOCAL_URL ?? "file:local_dev.db",
        });
    const repo = new LibSqlRepositories(conn);
    const migration = readFileSync(
      new URL("../migrations/0001_init.sql", import.meta.url),
      "utf8",
    );
    await repo.applyMigrations(migration);
    return repo;
  }

  static async connectInMemory(): Promise<LibSqlRepositories> {
    const conn = createClient({ url: ":memory:" });
    const repo = new LibSqlRepositories(conn);
    const migration = readFileSync(
      new URL("../migrations/0001_init.sql", import.meta.url),
      "utf8",
    );
    await repo.applyMigrations(migration);
    return repo;
  }

  private async applyMigrations(sql: string): Promise<void> {
    // @libsql/client's batch API handles full multi-statement SQL natively,
    // including comments.
    await this.conn.executeMultiple(sql);
  }

  private async ensureWorkspace(workspaceId: string): Promise<void> {
    await this.conn.execute({
      sql: "INSERT OR IGNORE INTO workspaces (id, name, plan_tier, render_quota, created_at) VALUES (?, ?, 'free', 10, ?)",
      args: [workspaceId, workspaceId, nowUnixMs()],
    });
  }

  private async ensureUser(userId: string): Promise<void> {
    const email = `${userId}@local.studio`;
    await this.conn.execute({
      sql: "INSERT OR IGNORE INTO users (id, email, full_name, created_at) VALUES (?, ?, ?, ?)",
      args: [userId, email, userId, nowUnixMs()],
    });
  }

  private static rowToProject(row: Row): Project {
    let scene: SceneDocument | null = null;
    const rawScene = row.scene_json as string | null | undefined;
    if (rawScene) {
      try {
        scene = JSON.parse(rawScene) as SceneDocument;
      } catch {
        scene = null;
      }
    }
    return {
      id: row.id as string,
      workspace_id: row.workspace_id as string,
      title: row.title as string,
      unit_system: row.unit_system as string,
      scene_version: Math.max(1, Number(row.scene_version)),
      scene,
      share_slug: (row.share_slug as string | null | undefined) ?? null,
      is_public: Number(row.is_public) !== 0,
      updated_at: Number(row.updated_at),
    };
  }

  private static readonly RENDER_COLUMNS =
    "id, project_id, workspace_id, requested_by, idempotency_key, job_type, lighting_json, status, progress, output_r2_key, cost_credits, created_at, finished_at";

  private static rowToRenderJob(row: Row): RenderJob {
    let lightingPreset = "daylight";
    try {
      const parsed = JSON.parse(String(row.lighting_json)) as {
        preset?: unknown;
      };
      if (typeof parsed.preset === "string") lightingPreset = parsed.preset;
    } catch {
      /* default */
    }
    return {
      id: row.id as string,
      project_id: row.project_id as string,
      workspace_id: row.workspace_id as string,
      requested_by: row.requested_by as string,
      idempotency_key:
        (row.idempotency_key as string | null | undefined) ?? null,
      job_type: row.job_type as string,
      lighting_preset: lightingPreset,
      status: row.status as string,
      progress: Math.min(100, Math.max(0, Number(row.progress))),
      cost_credits: Math.max(0, Number(row.cost_credits)),
      output_url: (row.output_r2_key as string | null | undefined) ?? null,
      created_at: Number(row.created_at),
      finished_at:
        row.finished_at === null || row.finished_at === undefined
          ? null
          : Number(row.finished_at),
    };
  }

  private static readonly PROJECT_COLUMNS =
    "id, workspace_id, title, unit_system, scene_version, scene_json, share_slug, is_public, updated_at";

  async listForWorkspace(workspaceId: string): Promise<Project[]> {
    const result = await this.conn.execute({
      sql: `SELECT ${LibSqlRepositories.PROJECT_COLUMNS} FROM projects WHERE workspace_id = ? ORDER BY updated_at DESC`,
      args: [workspaceId],
    });
    return result.rows.map((row) => LibSqlRepositories.rowToProject(row));
  }

  async get(id: string): Promise<Project> {
    const result = await this.conn.execute({
      sql: `SELECT ${LibSqlRepositories.PROJECT_COLUMNS} FROM projects WHERE id = ? LIMIT 1`,
      args: [id],
    });
    const row = result.rows[0];
    if (!row) throw RepositoryError.notFound();
    return LibSqlRepositories.rowToProject(row);
  }

  async getByShareSlug(slug: string): Promise<Project> {
    const result = await this.conn.execute({
      sql: `SELECT ${LibSqlRepositories.PROJECT_COLUMNS} FROM projects WHERE share_slug = ? AND is_public = 1 LIMIT 1`,
      args: [slug],
    });
    const row = result.rows[0];
    if (!row) throw RepositoryError.notFound();
    return LibSqlRepositories.rowToProject(row);
  }

  async create(
    title: string,
    workspaceId: string,
    scene?: SceneDocument,
  ): Promise<Project> {
    await this.ensureWorkspace(workspaceId);
    const now = nowUnixMs();
    const id = uuidv7();
    await this.conn.execute({
      sql: "INSERT INTO projects (id, workspace_id, title, unit_system, scene_version, scene_json, is_public, created_at, updated_at) VALUES (?, ?, ?, 'metric', 1, ?, 0, ?, ?)",
      args: [
        id,
        workspaceId,
        title,
        scene ? JSON.stringify(scene) : null,
        now,
        now,
      ],
    });
    return {
      id,
      workspace_id: workspaceId,
      title,
      unit_system: "metric",
      scene_version: 1,
      scene: scene ?? null,
      share_slug: null,
      is_public: false,
      updated_at: now,
    };
  }

  async updateScene(
    id: string,
    expectedVersion: number,
    scene: SceneDocument,
  ): Promise<Project> {
    const current = await this.get(id);
    if (current.scene_version !== expectedVersion) {
      throw RepositoryError.conflict(current.scene_version, current.updated_at);
    }
    const sceneJson = JSON.stringify(scene);
    const nextVersion = expectedVersion + 1;
    const now = nowUnixMs();

    const result = await this.conn.execute({
      sql: "UPDATE projects SET scene_version = ?, scene_json = ?, updated_at = ? WHERE id = ? AND scene_version = ?",
      args: [nextVersion, sceneJson, now, id, expectedVersion],
    });

    if (Number(result.rowsAffected) === 0) {
      const latest = await this.get(id);
      throw RepositoryError.conflict(latest.scene_version, latest.updated_at);
    }

    return { ...current, scene_version: nextVersion, scene, updated_at: now };
  }

  async setShare(id: string, isPublic: boolean): Promise<Project> {
    const current = await this.get(id);
    const shareSlug = isPublic
      ? (current.share_slug ?? shareSlugFrom())
      : current.share_slug;
    const now = nowUnixMs();
    await this.conn.execute({
      sql: "UPDATE projects SET is_public = ?, share_slug = ?, updated_at = ? WHERE id = ?",
      args: [isPublic ? 1 : 0, shareSlug, now, id],
    });
    return {
      ...current,
      share_slug: shareSlug,
      is_public: isPublic,
      updated_at: now,
    };
  }

  async listAssets(
    workspaceId: string,
    category?: string | null,
  ): Promise<Asset[]> {
    const base =
      "SELECT id, workspace_id, name, type, category, glb_r2_key FROM assets WHERE (workspace_id IS NULL OR workspace_id = ?";
    const tail = " ORDER BY created_at DESC";
    const { sql, args }: { sql: string; args: InArgs } = category
      ? {
          sql: `${base} AND category = ?)${tail}`,
          args: [workspaceId, category],
        }
      : { sql: `${base})${tail}`, args: [workspaceId] };
    const result = await this.conn.execute({ sql, args });
    return result.rows.map((row) => ({
      id: row.id as string,
      workspace_id: (row.workspace_id as string | null | undefined) ?? null,
      name: row.name as string,
      asset_type: row.type as string,
      category: row.category as string,
      object_key: (row.glb_r2_key as string | null | undefined) ?? null,
    }));
  }

  async registerAsset(
    workspaceId: string,
    name: string,
    assetType: string,
    category: string,
    objectKey: string,
  ): Promise<Asset> {
    await this.ensureWorkspace(workspaceId);
    const id = uuidv7();
    await this.conn.execute({
      sql: "INSERT INTO assets (id, workspace_id, type, name, category, glb_r2_key, is_published, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?)",
      args: [
        id,
        workspaceId,
        assetType,
        name,
        category,
        objectKey,
        nowUnixMs(),
      ],
    });
    return {
      id,
      workspace_id: workspaceId,
      name,
      asset_type: assetType,
      category,
      object_key: objectKey,
    };
  }

  async createOrGetByIdempotency(
    job: RenderJob,
  ): Promise<[RenderJob, boolean]> {
    await this.ensureWorkspace(job.workspace_id);
    await this.ensureUser(job.requested_by);

    if (job.idempotency_key) {
      const result = await this.conn.execute({
        sql: `SELECT ${LibSqlRepositories.RENDER_COLUMNS} FROM render_jobs WHERE workspace_id = ? AND idempotency_key = ? LIMIT 1`,
        args: [job.workspace_id, job.idempotency_key],
      });
      const row = result.rows[0];
      if (row) return [LibSqlRepositories.rowToRenderJob(row), false];
    }

    const lightingJson = JSON.stringify({ preset: job.lighting_preset });
    await this.conn.execute({
      sql: "INSERT INTO render_jobs (id, project_id, workspace_id, requested_by, idempotency_key, job_type, camera_json, lighting_json, status, progress, output_r2_key, cost_credits, created_at, finished_at) VALUES (?, ?, ?, ?, ?, ?, '{}', ?, ?, ?, ?, ?, ?, ?)",
      args: [
        job.id,
        job.project_id,
        job.workspace_id,
        job.requested_by,
        job.idempotency_key,
        job.job_type,
        lightingJson,
        job.status,
        job.progress,
        job.output_url,
        job.cost_credits,
        job.created_at,
        job.finished_at,
      ],
    });
    return [{ ...job }, true];
  }

  async getRenderJob(id: string): Promise<RenderJob> {
    const result = await this.conn.execute({
      sql: `SELECT ${LibSqlRepositories.RENDER_COLUMNS} FROM render_jobs WHERE id = ? LIMIT 1`,
      args: [id],
    });
    const row = result.rows[0];
    if (!row) throw RepositoryError.notFound();
    return LibSqlRepositories.rowToRenderJob(row);
  }
}

function shareSlugFrom(): string {
  const short = uuidv7().replace(/-/g, "");
  return `p-${short.slice(short.length - 10)}`;
}
