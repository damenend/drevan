import "dotenv/config";
import { statSync } from "node:fs";
import path from "node:path";
import { getGameDatabasePath } from "./database";

export function getSessionSecret(env = process.env) {
  const secret = env.SESSION_SECRET?.trim();
  if (env.NODE_ENV === "production" && !secret) {
    throw new Error("Set SESSION_SECRET to a nonempty secret for production.");
  }
  return secret || "drevan-local-development";
}

export function getRuntimeConfig(env = process.env) {
  const mode = env.NODE_ENV ?? "development";
  if (!["development", "test", "production"].includes(mode)) {
    throw new Error("NODE_ENV must be development, test, or production.");
  }
  const production = mode === "production";
  const host = env.HOST ?? "127.0.0.1";
  if (host !== "127.0.0.1" && host !== "::1") {
    throw new Error("HOST must be a loopback address (127.0.0.1 or ::1).");
  }

  const rawPort = env.PORT ?? "3000";
  const port = Number(rawPort);
  if (!/^\d+$/.test(rawPort) || port < 1 || port > 65535) {
    throw new Error("PORT must be a whole number from 1 to 65535.");
  }

  const sessionSecret = getSessionSecret(env);

  const gameFile = getGameDatabasePath(env);
  const sessionFile = env.SESSION_DB_PATH?.trim();
  if (production && (!sessionFile || !path.isAbsolute(sessionFile))) {
    throw new Error(
      "Set SESSION_DB_PATH to an absolute path in a writable private directory.",
    );
  }
  if (sessionFile === ":memory:") {
    throw new Error("SESSION_DB_PATH must point to a SQLite file on disk.");
  }
  const sessionPath = sessionFile ? path.resolve(sessionFile) : undefined;
  if (sessionPath) {
    const game = statSync(gameFile, { throwIfNoEntry: false });
    const sessions = statSync(sessionPath, { throwIfNoEntry: false });
    if (
      sessionPath === gameFile ||
      (game &&
        sessions &&
        game.dev === sessions.dev &&
        game.ino === sessions.ino)
    ) {
      throw new Error(
        "SESSION_DB_PATH must be a different file from DATABASE_URL.",
      );
    }
  }

  return {
    host,
    port,
    production,
    sessionPath,
    sessionSecret,
  };
}
