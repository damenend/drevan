import { fixture, interfaceFixture } from "./fixture.mjs";
import { report } from "../../scripts/deployment/status.mjs";
import { spawnSync } from "node:child_process";
import test from "node:test";
import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  mkdtempSync,
  rmSync,
  readFileSync,
  cpSync,
  writeFileSync,
} from "node:fs";
import { DatabaseSync, backup } from "node:sqlite";
import { preview, hour, monitor } from "../../scripts/deployment/recovery.mjs";
import { snapshot } from "../../scripts/deployment/hourly.mjs";

const now = Date.UTC(2026, 11, 25, 12, 30);
const sha = "b".repeat(40);
const id = (i) => i.toString(16).padStart(64, "0");
function point(i, age, kind = "game") {
  const time = now - age * hour;
  return {
    id: id(i),
    captured: time,
    checked: time,
    uploaded: time,
    release: sha,
    verified: true,
    kind,
    hold: false,
    required: false,
  };
}
test("UTC retention uses verified capture time across paths, ties, gaps and incident holds", () => {
  const days = (n) => 24 * n;
  const points = [
    point(1, 1),
    point(2, 1),
    point(3, 48),
    point(4, 49),
    point(5, 50),
    point(6, days(29)),
    point(7, days(30)),
    point(8, days(70)),
    point(9, days(71)),
    point(10, days(330)),
    point(11, days(331)),
    point(12, days(400)),
    ...[30, 50, 60].map((d, i) => point(i + 13, days(d), "pair")),
    { ...point(16, days(500)), hold: true },
    { ...point(17, days(500)), required: true },
    { ...point(18, days(500)), verified: false },
    point(19, -2),
    point(20, days(500), "unknown"),
    { id: id(21) },
  ];
  assert.deepEqual(
    preview(points.reverse(), now).expire,
    [2, 4, 5, 9, 11, 12, 15].map(id),
  );
  assert.throws(() => preview([...points, points[0]], now));
  assert.deepEqual(
    preview(
      [
        point(1, days(500)),
        point(2, 1, "pair"),
        point(3, 2, "pair"),
        point(4, days(30), "pair"),
      ],
      now,
    ).expire,
    [],
  );
});
test("independent clock handles host loss, replay, stale delivery, incidents and recovery", () => {
  let state;
  function tick(h, type, capture = h) {
    const result = monitor(
      state,
      now + h * hour,
      type
        ? { type, at: now + h * hour, captured: now + capture * hour }
        : undefined,
    );
    state = result.state;
    return result.message?.split(" ")[0];
  }
  assert.equal(tick(0, "verified"), undefined);
  assert.equal(tick(2), "warning");
  assert.equal(tick(3, "verified", 0), undefined);
  assert.equal(tick(6, "failed"), "critical");
  assert.equal(tick(7, "verified", 0), undefined);
  assert.equal(tick(8, "verified"), "recovered");
  assert.equal(tick(9, "storage"), "warning");
  assert.equal(tick(10, "integrity"), "critical");
  assert.equal(tick(11, "integrity"), undefined);
  assert.equal(tick(12, "verified"), "recovered");
  assert.throws(() => tick(13, "verified", 14));
  assert.throws(() => tick(11));
});
test("online backup refuses drift, bad transfers and missing evidence. Delivery failures retain verified points", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "hour-"));
  const db = new DatabaseSync(join(root, "live"));
  t.after(() => {
    db.close();
    rmSync(root, { recursive: true });
  });
  db.exec(
    "PRAGMA journal_mode=WAL;CREATE TABLE users(id,gold,exp,hp,ruins_tile,ruins_state);INSERT INTO users VALUES(1,875,210,14,NULL,NULL);CREATE TABLE inventory(id,user_id,item_id,quantity)",
  );
  const last = () => JSON.parse(readFileSync(join(root, "last-game.json")));
  let n = 0,
    fault,
    checks = 0,
    event,
    source;
  const ops = {
    scratch: root,
    checkExpeditions: (_file, release) => release,
    capacity() {
      assert.notEqual(fault, "full");
    },
    identity() {
      assert.notEqual(fault, "hold");
      return {
        sha,
        invocation: ++checks === 3 && fault === "drift" ? "new" : "old",
      };
    },
    async capture(file) {
      await backup(db, file);
      if (fault === "corrupt") writeFileSync(file, "bad");
    },
    restic(action, ...args) {
      if (action === "backup") {
        assert.notEqual(fault, "upload");
        source = args.at(-1);
        return JSON.stringify({ snapshot_id: id(++n) });
      }
      assert.notEqual(fault, "transfer");
      const restored = join(args[2], source);
      cpSync(source, restored, { recursive: true });
      if (fault === "missing") rmSync(join(restored, "release.txt"));
      if (fault === "mismatch")
        writeFileSync(join(restored, "game.sqlite"), "different");
    },
    notify(e) {
      event = e;
      assert.notEqual(fault, "delivery");
      return "sent";
    },
  };
  await snapshot(root, ops);
  const first = last();
  for (fault of [
    "hold",
    "full",
    "drift",
    "upload",
    "transfer",
    "corrupt",
    "missing",
    "mismatch",
    "delivery",
  ]) {
    checks = 0;
    await assert.rejects(snapshot(root, ops));
    if (fault === "delivery") {
      assert.notEqual(last().id, first.id);
      assert.equal(event.type, "verified");
    } else {
      assert.deepEqual(last(), first);
      assert.notEqual(event.type, "verified");
    }
  }
  fault = null;
  await snapshot(root, ops);
  assert.equal(last().id, id(n));
});

test("one timer activation retries a missed lock without queuing or replaying success", () => {
  const wrapper = readFileSync("scripts/deployment/hourly-run.sh", "utf8");
  assert.match(wrapper, /flock --nonblock .*deploy\.lock /);
  const script = wrapper
    .replace("[[ -f /etc/drevan/hourly-enabled ]]", "true")
    .replace(/\/usr\/bin\/flock .*?; then/, "(( attempt >= success )); then")
    .replace("/usr/bin/sleep 300", "echo wait");
  for (const success of [1, 2, 4]) {
    const result = spawnSync("bash", ["-c", script], {
      env: { success: String(success) },
      encoding: "utf8",
    });
    assert.equal(result.status, success === 4 ? 1 : 0);
    assert.equal(
      result.stdout.match(/wait/g)?.length ?? 0,
      Math.min(success - 1, 2),
    );
  }
});

test("status separates stale jobs, live activity, recovery age and unknowns without writes", (t) => {
  const root = mkdtempSync(join(tmpdir(), "report-"));
  t.after(() => rmSync(root, { recursive: true }));
  const observed = {
    service: "active",
    gate: "open",
    hold: "absent",
    running: sha,
    current: sha,
    transition: "inactive",
  };
  const snapshot = join(root, "last-game.json");
  assert.equal(
    report(root, observed, undefined, "inactive", now).live.game,
    "unknown",
  );
  const bytes = JSON.stringify(point(3, 7));
  writeFileSync(snapshot, bytes);
  writeFileSync(
    join(root, "last-pair.json"),
    JSON.stringify(point(4, 1, "pair")),
  );
  const job = { stage: "starting privately" };
  const current = report(root, observed, job, "activating", now);
  assert.equal(current.stage, job.stage);
  assert.equal(current.live.severity, "critical");
  assert.equal(current.live.latest, id(4));
  assert.equal(current.live.game.ageMinutes, 420);
  assert.equal(
    report(root, observed, job, "inactive", now).stage,
    "interrupted",
  );
  const success = report(
    root,
    { ...observed, gate: "closed" },
    { stage: "success" },
    "inactive",
    now,
  );
  assert.equal(success.stage, "success");
  assert.match(success.live.next, /Inspect gate/);
  assert.equal(readFileSync(snapshot, "utf8"), bytes);
  writeFileSync(snapshot, "corrupt");
  assert.equal(
    report(root, observed, undefined, "inactive", now).live.game,
    "unknown",
  );
});

test("receiver reports integrity even during critical age and recovers once", () => {
  const rows = [
    [0, "verified", 0],
    [2],
    [6],
    [7, "integrity"],
    [8, "integrity"],
    [9],
    [10, "verified", 7],
    [11, "verified", 0],
    [12],
    [13, "verified", 13],
    [14],
  ].map(([h, type, c]) => {
    const at = now + h * hour;
    return JSON.stringify({
      now: at,
      event: type
        ? {
            type,
            at,
            ...(type === "verified" ? { captured: now + c * hour } : {}),
          }
        : undefined,
    });
  });
  const mail = spawnSync(process.execPath, ["tests/controlled/receiver.mjs"], {
    input: rows.join("\n"),
    encoding: "utf8",
  });
  assert.equal(mail.status, 0);
  const messages = mail.stdout.trim().split("\n");
  assert.deepEqual(
    messages.map((line) => line.split(" ")[0]),
    ["warning", "critical", "critical", "recovered"],
  );
  assert.match(messages[1], /check capture age/);
  assert.match(messages[2], /integrity/);
});

test("delayed alerts are settled independently by capture time in both receivers", () => {
  const warning = "warning / storage";
  const critical = "critical / integrity";
  const recovery = "recovered / check capture age";
  const storage = [3601, "storage"];
  const delayed = [3602, "integrity", 3600];
  const fresh = [3605, "verified"];
  function check(events, expected) {
    let state;
    const messages = [];
    const time = (seconds) => now + seconds * 1000;
    const lines = [[0, "verified"], ...events].map(
      ([received, type, at = received, captured = at]) => {
        const event = type
          ? {
              type,
              at: time(at),
              ...(type === "verified" ? { captured: time(captured) } : {}),
            }
          : undefined;
        const result = monitor(state, time(received), event);
        state = result.state;
        if (result.message) {
          if (result.message.startsWith("recovered"))
            assert.equal(received, events.at(-1)[0]);
          messages.push(result.message);
        }
        return JSON.stringify({ now: time(received), event });
      },
    );
    const receiver = spawnSync(
      process.execPath,
      ["tests/controlled/receiver.mjs"],
      {
        input: lines.join("\n"),
        encoding: "utf8",
      },
    );
    assert.equal(receiver.status, 0);
    assert.deepEqual(
      receiver.stdout.trim().split("\n").filter(Boolean),
      messages,
    );
    assert.deepEqual(
      messages.map((message) => {
        const [level, , cause] = message.split(" | ");
        return level + " / " + cause;
      }),
      expected,
    );
  }
  check([[3600, "integrity"], storage, fresh], [critical, recovery]);
  check(
    [storage, delayed, [3603, "integrity", 3600], [3604], fresh],
    [warning, critical, recovery],
  );
  check(
    [
      [7200],
      [21600],
      [25201, "storage"],
      [25202, "integrity", 25200],
      [25203, "integrity", 25200],
      [25204, "verified"],
    ],
    [
      "warning / check capture age",
      "critical / check capture age",
      critical,
      recovery,
    ],
  );
  check([[3601, "verified"], delayed], []);
  check(
    [
      storage,
      delayed,
      [3603, "verified", 3600, 3599],
      [3604, "verified", 3604, 3600],
      fresh,
    ],
    [warning, critical, recovery],
  );
  // Capture after integrity but before storage. Neither replay can change the outcome.
  check(
    [
      [3602, "storage"],
      [3603, "integrity", 3600],
      [3604, "verified", 3604, 3601],
      [3605, "integrity", 3600],
      [3606, "storage", 3599],
      [3607, "verified", 3607, 3602],
      [3608, "verified"],
    ],
    [warning, critical, warning, recovery],
  );
});

test("both CLI views retain failed checks through retries and separate delivery from coverage", async (t) => {
  const f = fixture();
  const history = await f.plan();
  let started = false;
  const transport = await interfaceFixture(f.root, f.store, () => {
    started = true;
  });
  t.after(() => {
    transport.close();
    rmSync(f.root, { recursive: true, force: true });
  });
  let phase,
    delivery,
    n = 0,
    src;
  const ops = {
    scratch: f.root,
    identity: () => ({ sha, invocation: "stable" }),
    capacity() {
      assert.notEqual(phase, "capacity");
    },
    capture(file) {
      const db = new DatabaseSync(file);
      db.exec(
        "CREATE TABLE users(id,gold,exp,hp); CREATE TABLE inventory(id,user_id,item_id,quantity)",
      );
      db.close();
      if (phase === "integrity") writeFileSync(file, "corrupt");
    },
    checkExpeditions: () => sha,
    restic(action, ...args) {
      if (action === "backup") {
        src = args.at(-1);
        return JSON.stringify({ snapshot_id: id(++n) });
      }
      assert.notEqual(phase, "readback");
      cpSync(src, join(args[2], src), { recursive: true });
    },
    notify() {
      if (delivery === "failed") throw Error("fixture");
      return delivery;
    },
  };
  const bytes = () => [
    f.get("attempt.json"),
    f.get("last-game.json"),
    f.get(history.id + "/status"),
  ];
  async function check(next, send, severity, incident, expectedId) {
    phase = next;
    delivery = send;
    if (next === "verified" && send === "sent") await snapshot(f.root, ops);
    else await assert.rejects(snapshot(f.root, ops));
    const saved = bytes();
    for (const ids of [[], [history.id]]) {
      const result = await transport.command("status", ...ids);
      if (ids.length) assert.equal(result.stage, "review");
      const live = result.live;
      assert.equal(live.coverage, "ok");
      assert.equal(live.attempt.phase, next);
      assert.ok(Number.isFinite(Date.parse(live.attempt.at)));
      assert.equal(live.incident?.phase, incident);
      assert.equal(live.severity, severity);
      assert.equal(live.delivery, send);
      assert.equal(live.game.id, id(expectedId));
      if (incident) assert.match(live.next, /integrity incident/);
    }
    assert.deepEqual(bytes(), saved);
    assert.equal(started, false);
  }
  await check("verified", "sent", "ok", undefined, 1);
  await check("integrity", "sent", "critical", "integrity", 1);
  await check("integrity", "failed", "critical", "integrity", 1);
  await check("capacity", "sent", "critical", "integrity", 1);
  await check("readback", "sent", "critical", "readback", 1);
  await check("verified", "failed", "warning", undefined, 3);
  await check("verified", "sent", "ok", undefined, 4);
  const saved = JSON.parse(f.get("attempt.json"));
  for (const delta of [
    { phase: "invalid" },
    { at: Date.now() + hour },
    { start: 1, at: 2 },
    { incident: { phase: "integrity", at: 1 } },
    { delivery: "bad" },
  ]) {
    f.set("attempt.json", JSON.stringify({ ...saved, ...delta }));
    assert.equal(report(f.root, {}, null, "inactive").live.severity, "unknown");
  }
  rmSync(join(f.root, "attempt.json"));
  assert.equal(report(f.root, {}, null, "inactive").live.severity, "unknown");
});
