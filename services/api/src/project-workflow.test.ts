import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createApp, testState, type AppState } from "./app.js";
import { LibSqlRepositories } from "./libsql_repo.js";
import { SceneDocumentSchema } from "./domain/scene.js";
import { createProjectSession } from "../../../apps/web/lib/api/project-session";

const fixture = () =>
  SceneDocumentSchema.parse(
    JSON.parse(
      readFileSync(
        new URL(
          "../../../packages/scene-schema/src/fixture.json",
          import.meta.url,
        ),
        "utf8",
      ),
    ),
  );

for (const adapter of ["memory", "libsql"] as const) {
  describe(`${adapter} template-to-share`, () => {
    async function setup() {
      const state: AppState = testState();
      if (adapter === "libsql")
        state.repositories = await LibSqlRepositories.connectInMemory();
      const app = createApp(state);
      const request = async (
        path: string,
        method = "GET",
        body?: unknown,
        authenticated = true,
      ) => {
        const res = await app.request(`/api/v1${path}`, {
          method,
          headers: {
            ...(authenticated
              ? { authorization: "Bearer local:ws-demo:editor" }
              : {}),
            ...(body !== undefined
              ? { "content-type": "application/json" }
              : {}),
          },
          ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
        });
        const json = (await res.json()) as Record<string, any>;
        if (!res.ok)
          throw Object.assign(
            new Error(json.error?.message ?? "Request failed"),
            {
              status: res.status,
            },
          );
        return json as any;
      };
      const api = {
        getProject: (id: string) => request(`/projects/${id}`),
        createProject: (body: unknown) => request("/projects", "POST", body),
        updateScene: (id: string, body: unknown) =>
          request(`/projects/${id}/scene`, "PATCH", body),
        shareProject: (id: string, body: unknown) =>
          request(`/projects/${id}/share`, "POST", body),
      };
      return { app, api, request };
    }

    it("creates template, saves edit, reloads and reads identical public scene without auth", async () => {
      const { api, request } = await setup();
      const scene = fixture();
      const project = await api.createProject({
        title: "Template Home",
        workspace_id: "ws-demo",
        scene,
      });
      expect(project.scene_version).toBe(1);
      expect((await api.getProject(project.id)).scene).toEqual(scene);
      const session = createProjectSession(
        api,
        project.id,
        () => {},
        undefined,
        10000,
      );
      try {
        await session.load();
        const edited = fixture();
        edited.floors[0]!.objects[0]!.position[0] = 3.25;
        session.edit(edited);
        const path = await session.share();
        expect(path).not.toBe(`/share/${project.id}`);
        expect((await api.getProject(project.id)).scene_version).toBe(2);
        expect((await request(path, "GET", undefined, false)).scene).toEqual(
          edited,
        );
        const reopened = createProjectSession(api, project.id, () => {});
        await reopened.load();
        expect(reopened.state.scene).toEqual(edited);
        reopened.dispose();
        await api.shareProject(project.id, { is_public: false });
        await expect(
          request(path, "GET", undefined, false),
        ).rejects.toMatchObject({ status: 404 });
      } finally {
        session.dispose();
      }
    });

    it("keeps concurrent server edits and recovers local edits as separate project", async () => {
      const { api } = await setup();
      const project = await api.createProject({
        title: "Room",
        workspace_id: "ws-demo",
        scene: fixture(),
      });
      const session = createProjectSession(
        api,
        project.id,
        () => {},
        undefined,
        10000,
      );
      try {
        await session.load();
        const remote = fixture();
        remote.environment.exposure = 2;
        await api.updateScene(project.id, {
          expected_version: 1,
          scene: remote,
        });
        const local = fixture();
        local.environment.exposure = 3;
        session.edit(local);
        await expect(session.flush()).rejects.toMatchObject({ status: 409 });
        await expect(session.share()).rejects.toThrow(/conflict/i);
        const copy = await session.saveCopy();
        expect(copy.id).not.toBe(project.id);
        expect((await api.getProject(copy.id)).scene).toEqual(local);
        expect((await api.getProject(project.id)).scene).toEqual(remote);
      } finally {
        session.dispose();
      }
    });

    it("rejects malformed template scene before creating project", async () => {
      const { app, request } = await setup();
      const response = await app.request("/api/v1/projects", {
        method: "POST",
        headers: {
          authorization: "Bearer local:ws-demo:editor",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          title: "Invalid",
          workspace_id: "ws-demo",
          scene: { unit: "cm" },
        }),
      });
      expect(response.status).toBe(400);
      expect(await request("/projects")).toEqual([]);
    });
  });
}
