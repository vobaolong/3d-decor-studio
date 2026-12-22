import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createApp, testState, authHeader, type AppState } from "./app.js";
import { computeBom } from "./bom.js";
import { SceneDocumentSchema } from "./domain/scene.js";
import { LibSqlRepositories } from "./libsql_repo.js";

const FIXTURE_PATH = new URL(
  "../../../packages/scene-schema/src/fixture.json",
  import.meta.url,
);

function fixtureScene() {
  const raw = JSON.parse(readFileSync(FIXTURE_PATH, "utf8"));
  return SceneDocumentSchema.parse(raw);
}

const MINIMAL_SCENE = {
  schemaVersion: 1,
  unit: "m",
  floors: [],
  environment: { hdrPreset: "daylight", exposure: 1, sunAzimuth: 0 },
};

async function seedProject(
  state: AppState,
  title = "Test",
  workspaceId = "ws-1",
) {
  const res = await state.repositories.create(title, workspaceId);
  return res;
}

describe("health", () => {
  it("health endpoint is available", async () => {
    const app = createApp(testState());
    const res = await app.request("/health");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "ok" });
  });
});

describe("auth", () => {
  it("projects require auth", async () => {
    const app = createApp(testState());
    const res = await app.request("/api/v1/projects");
    expect(res.status).toBe(401);
  });

  it("viewer cannot create project and cross workspace is forbidden", async () => {
    const state = testState();
    const existing = await seedProject(state, "Secret Home", "ws-a");

    const viewerCreate = await app(state).request("/api/v1/projects", {
      method: "POST",
      headers: {
        ...authHeader("u1:ws-a:viewer"),
        "content-type": "application/json",
      },
      body: JSON.stringify({ title: "No Access", workspace_id: "ws-a" }),
    });
    expect(viewerCreate.status).toBe(403);

    const crossWs = await app(state).request(
      `/api/v1/projects/${existing.id}`,
      {
        headers: { cookie: "access_token=u2:ws-b:owner" },
      },
    );
    expect(crossWs.status).toBe(403);
  });
});

function app(state: AppState) {
  return createApp(state);
}

describe("scene updates", () => {
  it("rejects stale version with envelope", async () => {
    const state = testState();
    const project = await seedProject(state);
    const res = await app(state).request(
      `/api/v1/projects/${project.id}/scene`,
      {
        method: "PATCH",
        headers: {
          ...authHeader("u1:ws-1:editor"),
          "content-type": "application/json",
        },
        body: JSON.stringify({ expected_version: 2, scene: MINIMAL_SCENE }),
      },
    );
    expect(res.status).toBe(409);
    const json = (await res.json()) as {
      error: { code: string; details?: { currentVersion?: number } };
    };
    expect(json.error.code).toBe("VERSION_CONFLICT");
    expect(json.error.details?.currentVersion).toBe(1);
  });
});

describe("render jobs", () => {
  it("honor idempotency key and validate job type", async () => {
    const state = testState();
    const project = await seedProject(state, "Render Room");
    const headers = {
      ...authHeader("u1:ws-1:editor"),
      "content-type": "application/json",
    };

    const bad = await app(state).request(
      `/api/v1/projects/${project.id}/renders`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({ job_type: "image_8k" }),
      },
    );
    expect(bad.status).toBe(400);

    const first = await app(state).request(
      `/api/v1/projects/${project.id}/renders`,
      {
        method: "POST",
        headers: { ...headers, "idempotency-key": "render-abc-123" },
        body: JSON.stringify({
          job_type: "image_4k",
          lighting_preset: "golden_hour",
        }),
      },
    );
    expect(first.status).toBe(201);
    const firstJob = (await first.json()) as {
      id: string;
      cost_credits: number;
    };
    expect(firstJob.cost_credits).toBe(3);

    const dup = await app(state).request(
      `/api/v1/projects/${project.id}/renders`,
      {
        method: "POST",
        headers: { ...headers, "idempotency-key": "render-abc-123" },
        body: JSON.stringify({
          job_type: "image_4k",
          lighting_preset: "golden_hour",
        }),
      },
    );
    expect(dup.status).toBe(200);
    const dupJob = (await dup.json()) as { id: string };
    expect(dupJob.id).toBe(firstJob.id);

    const get = await app(state).request(`/api/v1/renders/${firstJob.id}`, {
      headers: authHeader("u1:ws-1:viewer"),
    });
    expect(get.status).toBe(200);
  });
});

describe("project creation", () => {
  it("persists a submitted template scene", async () => {
    const state = testState();
    const scene = fixtureScene();
    const res = await app(state).request("/api/v1/projects", {
      method: "POST",
      headers: {
        ...authHeader("u1:ws-1:editor"),
        "content-type": "application/json",
      },
      body: JSON.stringify({
        title: "Template Home",
        workspace_id: "ws-1",
        scene,
      }),
    });

    expect(res.status).toBe(201);
    expect((await res.json()).scene).toEqual(scene);
  });
});

describe("share links", () => {
  it("do not expose projects while sharing is disabled", async () => {
    const state = testState();
    const project = await seedProject(state);
    const res = await app(state).request(`/api/v1/share/${project.id}`);
    expect(res.status).toBe(404);
  });

  it("allow public read", async () => {
    const state = testState();
    const project = await seedProject(state, "Showroom");
    const share = await app(state).request(
      `/api/v1/projects/${project.id}/share`,
      {
        method: "POST",
        headers: {
          ...authHeader("u1:ws-1:owner"),
          "content-type": "application/json",
        },
        body: JSON.stringify({ is_public: true }),
      },
    );
    expect(share.status).toBe(200);
    const body = (await share.json()) as { share_slug: string };

    const publicGet = await app(state).request(
      `/api/v1/share/${body.share_slug}`,
    );
    expect(publicGet.status).toBe(200);
  });
});

describe("assets", () => {
  it("presign upload validates mime and registers asset", async () => {
    const state = testState();
    const headers = {
      ...authHeader("u1:ws-1:editor"),
      "content-type": "application/json",
    };

    const bad = await app(state).request("/api/v1/assets/presign-upload", {
      method: "POST",
      headers,
      body: JSON.stringify({
        filename: "sofa.exe",
        content_type: "application/octet-stream",
        size_bytes: 100,
      }),
    });
    expect(bad.status).toBe(400);

    const good = await app(state).request("/api/v1/assets/presign-upload", {
      method: "POST",
      headers,
      body: JSON.stringify({
        filename: "sofa.glb",
        content_type: "model/gltf-binary",
        size_bytes: 1024,
      }),
    });
    expect(good.status).toBe(200);
    const body = (await good.json()) as { object_key: string };

    const complete = await app(state).request(
      "/api/v1/assets/complete-upload",
      {
        method: "POST",
        headers,
        body: JSON.stringify({
          name: "Modern Sofa",
          asset_type: "model",
          category: "seating",
          object_key: body.object_key,
        }),
      },
    );
    expect(complete.status).toBe(201);
  });
});

describe("bom", () => {
  it("computes bom from fixture scene", () => {
    const scene = fixtureScene();
    const report = computeBom("proj-1", scene);
    expect(report.floor_area_m2).toBeGreaterThan(0);
    expect(report.total_wall_length_m).toBeGreaterThan(0);
    expect(report.furniture_items.length).toBeGreaterThan(0);
  });

  it("returns zeroed report for project without scene", async () => {
    const state = testState();
    const project = await seedProject(state);
    const res = await app(state).request(`/api/v1/projects/${project.id}/bom`, {
      headers: authHeader("u1:ws-1:viewer"),
    });
    expect(res.status).toBe(200);
    const json = (await res.json()) as { floor_area_m2: number };
    expect(json.floor_area_m2).toBe(0);
  });
});

describe("openapi", () => {
  it("exposes all v1 paths", async () => {
    const res = await app(testState()).request("/api/v1/openapi.json");
    expect(res.status).toBe(200);
    const doc = (await res.json()) as { paths: Record<string, unknown> };
    expect(doc.paths["/api/v1/projects/{id}/share"]).toBeTruthy();
    expect(doc.paths["/api/v1/projects/{id}/bom"]).toBeTruthy();
    expect(doc.paths["/api/v1/projects/{id}/renders"]).toBeTruthy();
    expect(doc.paths["/api/v1/renders/{job_id}"]).toBeTruthy();
    expect(doc.paths["/api/v1/assets/presign-upload"]).toBeTruthy();
  });
});

describe("libsql repositories", () => {
  it("persist projects and idempotent renders", async () => {
    const repositories = await LibSqlRepositories.connectInMemory();
    const state: AppState = { repositories, storage: testState().storage };

    const create = await app(state).request("/api/v1/projects", {
      method: "POST",
      headers: {
        ...authHeader("u1:ws-sql:editor"),
        "content-type": "application/json",
      },
      body: JSON.stringify({ title: "Persisted Loft", workspace_id: "ws-sql" }),
    });
    expect(create.status).toBe(201);
    const project = (await create.json()) as { id: string };

    const list = await app(state).request("/api/v1/projects", {
      headers: authHeader("u1:ws-sql:viewer"),
    });
    expect(list.status).toBe(200);
    const listed = (await list.json()) as unknown[];
    expect(listed.length).toBe(1);

    const render = await app(state).request(
      `/api/v1/projects/${project.id}/renders`,
      {
        method: "POST",
        headers: {
          ...authHeader("u1:ws-sql:editor"),
          "idempotency-key": "sql-render-1",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          job_type: "panorama_360",
          lighting_preset: "evening",
        }),
      },
    );
    expect(render.status).toBe(201);
  });
});
