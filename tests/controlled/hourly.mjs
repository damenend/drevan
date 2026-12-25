// On-demand only. All restic arguments, including the repository, are local fixtures.
import { DatabaseSync, backup } from "node:sqlite";
import {
  mkdtempSync,
  rmSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  statSync,
} from "node:fs";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { snapshot, readBack } from "../../scripts/deployment/hourly.mjs";
import { preview, hour } from "../../scripts/deployment/recovery.mjs";

const root = mkdtempSync(join(tmpdir(), "local-recovery-"));
const repo = join(root, "repository");
const env = {
  PATH: process.env.PATH,
  HOME: root,
  RESTIC_PASSWORD: randomBytes(24).toString("hex"),
};
const restic = (...args) =>
  execFileSync("restic", ["--no-cache", "-r", repo, ...args], {
    encoding: "utf8",
    env,
  });
const size = (dir) =>
  parseInt(execFileSync("du", ["-sk", dir], { encoding: "utf8" }));
const db = new DatabaseSync(join(root, "play"));
const sha = "a".repeat(40);
function checkExpeditions(file, release) {
  execFileSync(process.execPath, ["scripts/check-ruins-saves.mjs", file], {
    env: { PATH: process.env.PATH },
    stdio: "ignore",
  });
  return release;
}
try {
  restic("init");
  db.exec(
    "PRAGMA journal_mode=WAL;PRAGMA wal_autocheckpoint=0;CREATE TABLE users(id,gold,exp,hp,ruins_tile,ruins_state,ruins_revision,ruins_stats);INSERT INTO users VALUES(1,1075,210,14,NULL,NULL,1,NULL);CREATE TABLE inventory(id,user_id,item_id,quantity);INSERT INTO inventory VALUES(3,1,5,3);CREATE TABLE payload(b);INSERT INTO payload VALUES(randomblob(2097152))",
  );
  const before = size(repo);
  let commits = 0,
    peak = 0,
    busy = 0,
    longest = 0,
    source,
    capture;
  const point = await snapshot(root, {
    scratch: root,
    checkExpeditions,
    capacity() {},
    identity: () => ({ sha, invocation: "fixture" }),
    notify: () => "disabled",
    restic(...args) {
      if (args[0] === "backup") source = args.at(-1);
      const result = restic(...args);
      peak = Math.max(peak, size(join(source, "..")));
      return result;
    },
    async capture(file) {
      const start = performance.now();
      await backup(db, file, {
        rate: 8,
        progress() {
          if (commits >= 8) return;
          const begin = performance.now();
          try {
            db.exec(
              "BEGIN; UPDATE users SET gold=gold+1; UPDATE inventory SET quantity=quantity+1;COMMIT",
            );
            commits++;
          } catch {
            busy++;
          }
          longest = Math.max(longest, performance.now() - begin);
        },
      });
      capture = performance.now() - start;
      assert.ok(statSync(join(root, "play-wal")).size > 0);
      const copy = new DatabaseSync(file, { readOnly: true });
      const gold = copy.prepare("SELECT gold FROM users").get().gold;
      assert.ok(gold >= 1075 && gold <= 1075 + commits);
      assert.equal(
        copy.prepare("SELECT quantity FROM inventory").get().quantity - 3,
        gold - 1075,
      );
      copy.close();
    },
  });
  assert.ok(commits > 0);
  console.log({
    captureMs: capture,
    uploadAndGuardsMs: point.uploaded - point.captured - capture,
    readbackMs: point.checked - point.uploaded,
    repositoryGrowthKiB: size(repo) - before,
    peakScratchKiB: peak,
    commits,
    busy,
    longestWriteMs: longest,
  });
  const now = Date.UTC(2026, 11, 25);
  const points = [];
  const dirs = [];
  for (const [i, days] of [1, 40, 401, 41, 450, 501].entries()) {
    const dir = join(root, "unique-" + i);
    dirs.push(dir);
    mkdirSync(dir);
    const kind = i >= 3 ? "pair" : "game",
      time = now - days * 24 * hour;
    writeFileSync(join(dir, "release.txt"), sha);
    db.exec(
      "VACUUM INTO '" + join(dir, "game.sqlite").replaceAll("'", "''") + "'",
    );
    if (kind === "pair") writeFileSync(join(dir, "sessions.sqlite"), "fixture");
    writeFileSync(
      join(dir, "capture.json"),
      JSON.stringify({ captured: time, kind, release: sha }),
    );
    const id = JSON.parse(
      restic("backup", "--json", "--tag", "drevan-" + kind, "--", dir)
        .trim()
        .split("\n")
        .at(-1),
    ).snapshot_id;
    points.push({
      id,
      kind,
      captured: time,
      uploaded: time,
      checked: time,
      verified: true,
      release: sha,
      hold: false,
      required: false,
    });
  }
  const plan = preview(points, now);
  assert.deepEqual(plan.expire, [points[2].id, points[5].id].sort());
  console.log(
    "Simulated capture history (restic upload timestamps deliberately current)",
    plan,
  );
  restic("forget", ...plan.expire);
  const retained = JSON.parse(restic("snapshots", "--json"))
    .map((r) => r.id)
    .sort();
  assert.deepEqual(retained, [point.id, ...plan.keep].sort());
  for (const id of plan.keep) {
    const i = points.findIndex((p) => p.id === id);
    const dest = join(root, "restore-" + i);
    readBack(dirs[i], id, dest, restic);
    if (points[i].kind === "pair")
      assert.equal(
        readFileSync(join(dest, dirs[i], "sessions.sqlite"), "utf8"),
        "fixture",
      );
  }
  console.log("Retained copies verified after scoped fixture forget");
  db.exec("INSERT INTO users VALUES(2,0,0,14,NULL,NULL,1,NULL)");
  let event;
  const ops = {
    scratch: root,
    capacity() {},
    restic,
    checkExpeditions,
    identity: () => ({ sha, invocation: "fixture" }),
    capture: (file) => backup(db, file),
    notify: (e) => {
      event = e;
      return "sent";
    },
  };
  const record = () => readFileSync(join(root, "last-game.json"), "utf8");
  const rows = () => db.prepare("SELECT * FROM users ORDER BY id").all();
  for (const [tile, version, valid] of [
    [0, 1, true],
    [0, 999, false],
    [null, 1, false],
    [null, null, true],
  ]) {
    const state = version
      ? JSON.stringify({
          version: 1,
          currentFloor: "floor-1",
          floors: [
            {
              floorId: "floor-1",
              definitionVersion: version,
              explored: [0],
              enemies: [],
              discoveries: [],
              completed: false,
            },
          ],
        })
      : null;
    db.prepare("UPDATE users SET ruins_tile=?,ruins_state=? WHERE id=2").run(
      tile,
      state,
    );
    const before = record(),
      original = rows();
    event = null;
    if (valid) {
      const next = await snapshot(root, ops);
      assert.equal(event.type, "verified");
      assert.equal(JSON.parse(record()).id, next.id);
      assert.notEqual(record(), before);
    } else {
      await assert.rejects(snapshot(root, ops));
      assert.equal(event.type, "integrity");
      assert.equal(record(), before);
      assert.equal(
        JSON.parse(readFileSync(join(root, "attempt.json"))).incident.phase,
        "expedition",
      );
    }
    assert.deepEqual(rows(), original);
    console.log({
      tile,
      version,
      heartbeat: event.type,
      sourceUnchanged: true,
    });
  }
  assert.equal(
    JSON.parse(restic("snapshots", "--json")).length,
    retained.length + 2,
  );
  const lines = [0, 2, 6, 7, 8, 9, 10, 11].map((h) => {
    const at = now + h * hour;
    return JSON.stringify({
      now: at,
      event: [0, 9, 11].includes(h)
        ? { type: "verified", at, captured: h === 9 ? now + 7 * hour : at }
        : [7, 8].includes(h)
          ? { type: "integrity", at }
          : undefined,
    });
  });
  const mail = execFileSync(
    process.execPath,
    ["tests/controlled/receiver.mjs"],
    {
      input: lines.join("\n"),
      encoding: "utf8",
    },
  )
    .trim()
    .split("\n");
  assert.deepEqual(
    mail.map((line) => line.split(" | ")[0]),
    ["warning", "critical", "critical", "recovered"],
  );
  assert.match(mail[2], /integrity/);
  console.log(mail);
} finally {
  db.close();
  rmSync(root, { recursive: true, force: true });
}
