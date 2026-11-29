import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import type { Request } from "express";
import { Cookie, type SessionData } from "express-session";
import { SqliteSessionStore, SESSION_MAX_AGE } from "../src/db/session-store";

test("an in-flight session write or touch cannot undo logout or expiry", (t) => {
  const directory = mkdtempSync(path.join(tmpdir(), "drevan-session-"));
  const store = new SqliteSessionStore(path.join(directory, "session.sqlite"));
  t.after(() => {
    store.close();
    rmSync(directory, { recursive: true, force: true });
  });
  t.mock.timers.enable({ apis: ["Date"] });

  function load(id: string) {
    let restored: SessionData | undefined;
    store.get(id, (error, data) => {
      assert.ifError(error);
      restored =
        data && store.createSession({ sessionID: id } as Request, data);
    });
    return restored;
  }

  for (const id of ["logged-out", "expired"]) {
    store.set(id, { cookie: new Cookie(), userId: 1 }, assert.ifError);
    const inFlight = load(id);
    assert.equal(inFlight?.userId, 1);
    assert.ok(inFlight);
    if (id === "logged-out") {
      store.destroy(id, assert.ifError);
    } else {
      t.mock.timers.tick(SESSION_MAX_AGE);
    }

    store.touch(id, inFlight, assert.ifError);
    store.set(id, inFlight, assert.ifError);
    assert.equal(load(id), undefined);
  }
});
