import { once } from "node:events";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, "../..");

export async function startGame(cleanup) {
  const directory = mkdtempSync(path.join(tmpdir(), "drevan-accessibility-"));
  cleanup.defer(() => rmSync(directory, { recursive: true, force: true }));
  mkdirSync(path.join(directory, "data"));

  // The app opens SQLite on import. Isolate the working directory and
  // environment before loading any game module, including the seed.
  const originalDirectory = process.cwd();
  process.chdir(directory);
  cleanup.defer(() => process.chdir(originalDirectory));
  const originalEnv = process.env;
  process.env = {
    ...originalEnv,
    NODE_ENV: "test",
    HOST: "127.0.0.1",
    PORT: "3000",
    SESSION_SECRET: "disposable-accessibility-test",
    DATABASE_URL: path.join(directory, "data/game.sqlite"),
    SESSION_DB_PATH: "",
  };
  cleanup.defer(() => {
    process.env = originalEnv;
  });

  const database = new Database("data/game.sqlite");
  try {
    migrate(drizzle(database), {
      migrationsFolder: path.join(root, "drizzle"),
    });
  } finally {
    database.close();
  }

  const applicationDatabase = require("../../src/db/index.ts").db.$client;
  cleanup.defer(() => applicationDatabase.close());
  require("../../src/db/seed.ts");
  const { app } = require("../../src/app.ts");
  const server = cleanup.use(app.listen(0, "127.0.0.1"));
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}`;
  return { base, applicationDatabase };
}
