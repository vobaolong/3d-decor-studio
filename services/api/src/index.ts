import { serve } from "@hono/node-server";
import { createApp } from "./app.js";
import { MemoryRepositories } from "./repositories.js";
import { LibSqlRepositories } from "./libsql_repo.js";
import { StubObjectStorage } from "./storage.js";

const port = Number(process.env.API_PORT ?? "8080");

async function main() {
  let repositories;
  try {
    repositories = await LibSqlRepositories.connect();
    console.log("Connected to Turso/libSQL repository backend");
  } catch (err) {
    console.warn(
      "Failed to initialize Turso/libSQL; falling back to in-memory repository:",
      err instanceof Error ? err.message : err,
    );
    repositories = new MemoryRepositories();
  }

  const app = createApp({
    repositories,
    storage: new StubObjectStorage(),
  });

  serve({ fetch: app.fetch, port }, (info) => {
    console.log(`API server listening on http://0.0.0.0:${info.port}`);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
