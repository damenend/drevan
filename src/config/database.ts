import "dotenv/config";
import path from "node:path";

/** Resolves the one game database path shared by runtime, migrations and seed. */
export function getGameDatabasePath(env = process.env) {
  const file = env.DATABASE_URL?.trim();
  if (env.NODE_ENV === "production" && (!file || !path.isAbsolute(file))) {
    throw new Error(
      "Set DATABASE_URL to the absolute path of the migrated game SQLite file.",
    );
  }
  if (file === ":memory:") {
    throw new Error("DATABASE_URL must point to a SQLite file on disk.");
  }
  return path.resolve(file || "./data/game.sqlite");
}
