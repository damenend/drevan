import Database from "better-sqlite3";
import type { Request } from "express";
import session, { type SessionData } from "express-session";

export const SESSION_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

/** Stores Express sessions in a private SQLite file with server-side idle expiry. */
export class SqliteSessionStore extends session.Store {
  private readonly sqlite: Database.Database;
  private readonly cleanup: ReturnType<typeof setInterval>;
  private readonly persistedSessions = new WeakSet<SessionData>();
  private readonly find;
  private readonly insert;
  private readonly update;
  private readonly extend;
  private readonly remove;

  constructor(filename: string) {
    super();
    const sqlite = new Database(filename);
    this.sqlite = sqlite;
    try {
      sqlite.exec(`
        CREATE TABLE IF NOT EXISTS sessions (
          id TEXT PRIMARY KEY NOT NULL,
          expires_at INTEGER NOT NULL,
          data TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS sessions_expires_at ON sessions (expires_at);
      `);
      this.find = sqlite.prepare<[string, number], { data: string }>(
        "SELECT data FROM sessions WHERE id = ? AND expires_at > ?",
      );
      this.insert = sqlite.prepare(
        "INSERT INTO sessions (id, expires_at, data) VALUES (?, ?, ?)",
      );
      this.update = sqlite.prepare(
        "UPDATE sessions SET expires_at = ?, data = ? WHERE id = ? AND expires_at > ?",
      );
      this.extend = sqlite.prepare(
        "UPDATE sessions SET expires_at = ? WHERE id = ? AND expires_at > ?",
      );
      this.remove = sqlite.prepare("DELETE FROM sessions WHERE id = ?");
      const prune = sqlite.prepare(
        "DELETE FROM sessions WHERE expires_at <= ?",
      );
      prune.run(Date.now());
      this.cleanup = setInterval(
        () => {
          try {
            prune.run(Date.now());
          } catch (error) {
            console.error("Could not clean up expired sessions", error);
          }
        },
        60 * 60 * 1000,
      ).unref();
    } catch (error) {
      sqlite.close();
      throw error;
    }
  }

  override createSession(req: Request, data: SessionData) {
    const restored = super.createSession(req, data);
    this.persistedSessions.add(restored);
    return restored;
  }

  override get(
    id: string,
    callback: (error: unknown, data?: SessionData) => void,
  ) {
    let data: SessionData | undefined;
    try {
      const row = this.find.get(id, Date.now());
      if (row) data = JSON.parse(row.data) as SessionData;
    } catch (error) {
      return callback(error);
    }
    callback(null, data);
  }

  override set(
    id: string,
    data: SessionData,
    callback?: (error?: unknown) => void,
  ) {
    this.runWrite(() => {
      const now = Date.now();
      const expires = now + SESSION_MAX_AGE;
      const encoded = JSON.stringify(data);
      // A request that loaded a session before logout cannot recreate that ID.
      if (this.persistedSessions.has(data)) {
        this.update.run(expires, encoded, id, now);
      } else {
        this.insert.run(id, expires, encoded);
        this.persistedSessions.add(data);
      }
    }, callback);
  }

  override touch(
    id: string,
    _data: SessionData,
    callback?: (error?: unknown) => void,
  ) {
    const now = Date.now();
    this.runWrite(
      () => this.extend.run(now + SESSION_MAX_AGE, id, now),
      callback,
    );
  }

  override destroy(id: string, callback?: (error?: unknown) => void) {
    this.runWrite(() => this.remove.run(id), callback);
  }

  close() {
    clearInterval(this.cleanup);
    this.sqlite.close();
  }

  private runWrite(run: () => void, callback?: (error?: unknown) => void) {
    try {
      run();
    } catch (error) {
      return callback?.(error);
    }
    callback?.();
  }
}
