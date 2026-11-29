import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { getGameDatabasePath } from "../config/database";
import { inventory, items, users } from "./schema";

function openGameDatabase() {
  const file = getGameDatabasePath();
  try {
    return new Database(file, {
      fileMustExist: process.env.NODE_ENV === "production",
    });
  } catch (cause) {
    throw new Error(
      "Could not open DATABASE_URL. Check the path and permissions, then run yarn db:migrate.",
      { cause },
    );
  }
}

const sqlite = openGameDatabase();
sqlite.pragma("foreign_keys = ON");

export const db = drizzle(sqlite);

/** Verifies every runtime column against the migrated game database without reading rows. */
export function verifyGameSchema() {
  try {
    for (const table of [users, items, inventory]) {
      db.select().from(table).limit(0).prepare();
    }
  } catch (cause) {
    throw new Error(
      "Game database schema is unavailable. Run yarn db:migrate against DATABASE_URL.",
      { cause },
    );
  }
}
