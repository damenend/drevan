import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

for (const view of [
  "components/ItemFigure",
  "components/BattleLog",
  "pages/game/QuartersPage",
  "components/Notification",
]) {
  test(`importing ${view} leaves SQLite unopened`, (t) => {
    const directory = mkdtempSync(path.resolve(tmpdir(), "drevan-view-"));
    t.after(() => rmSync(directory, { recursive: true, force: true }));
    const database = path.join(directory, "game.sqlite");
    // A fresh process prevents a cached dependency from hiding a connection.
    const child = spawnSync(
      process.execPath,
      ["--import", "tsx", "-e", `require("./src/views/${view}.tsx")`],
      {
        env: { ...process.env, NODE_ENV: "test", DATABASE_URL: database },
        encoding: "utf8",
      },
    );
    assert.ifError(child.error);
    assert.equal(child.status, 0, child.stderr);
    assert.equal(existsSync(database), false, "Import created game.sqlite");
  });
}
