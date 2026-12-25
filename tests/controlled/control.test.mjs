import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import assert from "node:assert/strict";
import { join, resolve } from "node:path";
import { readFileSync, writeFileSync, rmSync, linkSync } from "node:fs";
import { spawnSync, spawn } from "node:child_process";
import { once } from "node:events";
import { fixture } from "./fixture.mjs";
import { execute } from "../../scripts/deployment/execute.mjs";
import { parse, records } from "../../scripts/deployment/control.mjs";
import { gate, verifyPrivate } from "../../scripts/deployment/gate.mjs";
import {
  capture,
  effects,
  verifyEffects,
  allowBackfill,
} from "../../scripts/deployment/progress.mjs";
import { paths } from "../../scripts/deployment/data.mjs";
import { validateRequest } from "../../scripts/deployment/deploy.mjs";

function setup(t, fault) {
  const f = fixture(fault);
  t.after(() => rmSync(f.root, { recursive: true, force: true }));
  return f;
}
async function approve(f) {
  const { planId } = await f.plan();
  const line = ["apply", planId, f.from, f.to, "approve"].join(" ");
  const request = f.store.admit(line);
  assert.throws(() => f.store.admit(line));
  return request.id;
}
test("only exact approved server plans can be consumed once", async (t) => {
  const f = setup(t);
  const { planId } = await f.plan();
  const line = ["apply", planId, f.from, f.to, "approve"].join(" ");
  assert.throws(() => validateRequest([line]));
  for (const bad of [
    f.to,
    "yes",
    line + " x",
    line.replace("approve", "yes"),
    line.replace(f.to, "c".repeat(40)),
    line.replace(planId, "0".repeat(64)),
    line + "\n",
  ]) {
    assert.throws(() => f.store.admit(bad));
  }
  assert.throws(() => records(f.root, "alpha").admit(line));
  const denied = spawnSync("bash", ["scripts/deployment/operator.sh"], {
    input: line + "\n",
    env: { SUDO_USER: "drevan-ci" },
  });
  assert.equal(denied.status, 1);
  const file = join(f.root, planId + ".plan");
  const plan = JSON.parse(readFileSync(file));
  writeFileSync(file, JSON.stringify({ ...plan, catalog: "keep" }));
  assert.throws(() => f.store.admit(line));
  assert.throws(() => parse("status ../../file"));
});
test("stale evidence, changed main and changed artifact fail before stopping", async (t) => {
  for (const drift of ["time", "tip", "build"]) {
    const f = setup(t);
    const id = await approve(f);
    if (drift === "tip") f.set("tip", "c".repeat(40));
    if (drift === "build")
      f.ops.scope = () => ({ catalog: "refresh", migrations: ["unreviewed"] });
    if (drift === "time") {
      t.mock.method(Date, "now", () => Number.MAX_SAFE_INTEGER);
    }
    await execute(f.store, id, f.ops);
    t.mock.restoreAll();
    assert.equal(f.store.read(id).stage, "failed");
    assert.equal(f.get("service"), "prior");
    assert.equal(f.get("current"), "prior");
    assert.equal(gate(f.root), null);
    assert.ok(!f.calls.includes("backup"));
  }
});
test("worker failures distinguish safe restart, closed intervention and verified success", async (t) => {
  for (const [fault, stage, db] of [
    ["build", "failed", "old"],
    ["backup", "recovered", "old"],
    ["upload", "recovered", "old"],
    ["read-back", "recovered", "old"],
    ["missing", "recovered", "old"],
    ["fresh", "recovered", "old"],
    ["recovery", "held", "old"],
    ["migrate", "held", "old"],
    ["seed", "held", "migrate"],
    ["verify", "held", "seed"],
    ["identity", "held", "seed"],
    ["last probe", "held", "seed"],
    [undefined, "success", "seed"],
  ]) {
    const f = setup(t, fault);
    if (fault === "build") {
      assert.equal((await f.plan()).stage, stage);
      assert.equal(f.get("service"), "prior");
      continue;
    }
    const id = await approve(f);
    await execute(f.store, id, f.ops);
    const status = records(f.root, "fixture").read(id);
    assert.equal(status.stage, stage, fault);
    assert.doesNotMatch(JSON.stringify(status), /must never appear/);
    assert.equal(f.get("db"), db);
    const switched = !fault || fault === "identity" || fault === "last probe";
    assert.equal(f.get("current"), switched ? "target" : "prior");
    assert.equal(f.get("previous"), switched ? "prior" : "older");
    assert.equal(
      f.get("service"),
      stage === "held" ? "off" : switched ? "target" : "prior",
    );
    assert.equal(gate(f.root), stage === "held" ? id : null);
    assert.equal(
      f.calls.filter((v) => v === "migrate").length,
      Number(db !== "old" || fault === "migrate"),
    );
    if (stage === "held") assert.match(status.next, /Inspect/);
    if (db !== "old") assert.equal(status.backup.release, f.from);
    await assert.rejects(execute(f.store, id, f.ops));
  }
});

test("admission, disconnection and status do not permit overlapping work", async (t) => {
  const f = setup(t);
  const id = await approve(f);
  const paused = Promise.withResolvers();
  const reached = Promise.withResolvers();
  f.ops.backup = async (release) => {
    reached.resolve();
    await paused.promise;
    return { release, snapshot: "a".repeat(64), name: "fresh" };
  };
  const work = execute(f.store, id, f.ops);
  await reached.promise;
  const status = records(f.root, "fixture").admit("status " + id);
  assert.equal(status.stage, "backup");
  assert.equal(f.get("service"), "off");
  await assert.rejects(execute(f.store, id, f.ops));
  paused.resolve();
  await work;
  assert.equal(f.store.read(id).stage, "success");
});

test("abrupt process loss never resumes writes or opens gameplay", async (t) => {
  for (const boundary of ["migrate", "after", "activation"]) {
    const f = setup(t);
    const id = await approve(f);
    const dbPath = join(f.root, "transition.sqlite");
    const initial = new DatabaseSync(dbPath);
    initial.exec("CREATE TABLE audit (phase TEXT)");
    initial.close();
    const result = spawnSync(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        `
 import {DatabaseSync} from "node:sqlite";
 import {records} from "./scripts/deployment/control.mjs";
 import {execute} from "./scripts/deployment/execute.mjs";
 import {fixture} from "./tests/controlled/fixture.mjs";
 import {writeFileSync} from "node:fs";
 const [root,id,point]=process.argv.slice(1);
 const store=records(root,"fixture");
 const f=fixture();
 const ops=f.ops;
 ops.close=()=>writeFileSync(root+"/gate",id+"\\n");
 ops.guard=()=>{};
 ops.data=name=>{
 if(point==="migrate")process.kill(process.pid,"SIGKILL");
 const db=new DatabaseSync(root+"/transition.sqlite");
 db.prepare("INSERT INTO audit VALUES (?)").run(name);
 db.close();
 if(point==="after")process.kill(process.pid,"SIGKILL");
 };
 ops.startPrivate=()=>process.kill(process.pid,"SIGKILL");
 await execute(store,id,ops);`,
        f.root,
        id,
        boundary,
      ],
      { env: { PATH: process.env.PATH, TMPDIR: f.root }, encoding: "utf8" },
    );
    assert.equal(result.signal, "SIGKILL", result.stderr);
    assert.equal(gate(f.root), id);
    const fresh = new DatabaseSync(dbPath, { readOnly: true });
    assert.deepEqual(
      fresh
        .prepare("SELECT phase FROM audit")
        .all()
        .map((row) => row.phase),
      boundary === "migrate"
        ? []
        : boundary === "after"
          ? ["migrate"]
          : ["migrate", "seed", "verify"],
    );
    fresh.close();
    assert.equal(
      f.store.read(id).stage,
      boundary === "activation" ? "starting privately" : "migrate",
    );
    await assert.rejects(execute(records(f.root, "fixture"), id, f.ops));
  }
});

test("damaged hold, missing evidence and aliased files fail closed", async (t) => {
  const f = setup(t);
  const id = await approve(f);
  f.set("gate", "damaged");
  assert.throws(() => gate(f.root));
  rmSync(join(f.root, "gate"));
  assert.throws(() => gate(f.root));
  f.set(id + "/status", "{}");
  assert.throws(() => f.store.read(id));
  f.set("game.sqlite", "data");
  linkSync(join(f.root, "game.sqlite"), join(f.root, "sessions.sqlite"));
  assert.throws(() => paths(f.root));
});

test("actual preload denies boot during a hold and gates HTTP through private verification", async (t) => {
  const f = setup(t);
  const id = await approve(f);
  const args = [
    "--input-type=module",
    "-e",
    `
 import {protect} from "./scripts/deployment/gate.mjs";
 import {createServer} from "node:http";
 await protect(process.argv[1],process.argv[2]);
 const server=createServer((req,res)=>res.end("ready"));
 server.listen(0,"127.0.0.1",()=>console.log(server.address().port));`,
    f.root,
    f.to,
  ];
  const boot = () =>
    spawn(process.execPath, args, {
      env: { PATH: process.env.PATH },
      stdio: ["ignore", "pipe", "ignore"],
    });
  const address = async (child) => {
    t.after(() => child.kill());
    const [port] = await once(child.stdout, "data");
    return "http://127.0.0.1:" + Number(port);
  };
  f.set("gate", id + "\n");
  const denied = boot();
  assert.equal((await once(denied, "exit"))[0], 1);
  let child, url;
  const lost = await verifyPrivate(f.root, { sha: f.to }, id, {
    restart() {
      child = boot();
    },
    async verifyRunning() {
      await address(child);
    },
  });
  const exit = once(child, "exit");
  lost.finish();
  assert.equal((await exit)[0], 1);
  assert.equal(gate(f.root), id);
  assert.equal((await once(boot(), "exit"))[0], 1);
  const { finish } = await verifyPrivate(f.root, { sha: f.to }, id, {
    restart() {
      child = boot();
    },
    async verifyRunning(_, token) {
      url = await address(child);
      assert.equal((await fetch(url)).status, 503);
      assert.equal(
        (await fetch(url + "/game", { headers: { "x-drevan-probe": token } }))
          .status,
        503,
      );
      const ok = await fetch(url, { headers: { "x-drevan-probe": token } });
      assert.equal(ok.status, 200);
      assert.equal(ok.headers.get("x-drevan-verified"), token);
    },
  });
  f.set("gate", "open\n");
  finish();
  const normal = await address(boot());
  assert.equal((await fetch(normal)).status, 200);
  assert.equal((await fetch(url)).status, 200);
  assert.match(
    readFileSync(resolve("scripts/deployment/drevan-control@.service"), "utf8"),
    /flock --nonblock .*--no-fork \/var\/lib\/drevan-deploy\/deploy.lock/u,
  );
});

test("both workers use the manual lock and reject a busy attempt before the body", (t) => {
  const args = ["drevan-deploy", "drevan-control"].map(
    (name) =>
      readFileSync("scripts/deployment/" + name + "@.service", "utf8").match(
        /^ExecStart=(.+?deploy\.lock) /mu,
      )[1],
  );
  assert.equal(args[0], args[1]);
  if (process.platform !== "linux") return t.skip("util-linux flock required");
  const f = setup(t);
  const lock = join(f.root, "deploy.lock");
  const inner = args[1].split(" ").slice(0, -1);
  const busy = spawnSync("flock", [lock, ...inner, lock, "false"]);
  assert.equal(busy.status, 75);
  assert.equal(f.get("current"), "prior");
  assert.equal(f.get("db"), "old");
});

test("main drift on the stopped copy recovers, drift after a committed migration holds", async (t) => {
  for (const when of ["fresh", "migration"]) {
    const f = setup(t);
    const id = await approve(f);
    if (when === "fresh") {
      f.ops.trial = () => {
        f.set("tip", "c".repeat(40));
        return { passed: true };
      };
    } else {
      const action = f.ops.data;
      f.ops.data = (name) => {
        action(name);
        f.set("tip", "c".repeat(40));
      };
    }
    await execute(f.store, id, f.ops);
    assert.equal(
      f.store.read(id).stage,
      when === "fresh" ? "recovered" : "held",
    );
    assert.equal(f.get("db"), when === "fresh" ? "old" : "migrate");
    assert.equal(f.get("service"), when === "fresh" ? "prior" : "off");
    assert.ok(!f.calls.includes("seed"));
  }
});

test("damage during a committed migration cannot be replaced with a success record", async (t) => {
  const f = setup(t);
  const id = await approve(f);
  const data = f.ops.data;
  f.ops.data = (name) => {
    data(name);
    f.set(id + "/status", "broken");
  };
  await assert.rejects(execute(f.store, id, f.ops));
  assert.throws(() => f.store.read(id));
  assert.equal(f.get("service"), "off");
  assert.equal(gate(f.root), id);
  assert.equal(f.get("db"), "migrate");
  assert.ok(!f.calls.includes("seed"));
});

test("the last private probe cannot outlive authorization, links or service identity", async (t) => {
  for (const fault of [
    "tip",
    "time",
    "current",
    "previous",
    "artifact",
    "service",
    "unchanged",
    "recovery",
  ]) {
    const f = setup(t, fault === "recovery" ? "upload" : undefined);
    const id = await approve(f);
    const start = f.ops.startPrivate;
    f.ops.startPrivate = (release) => {
      const lease = start(release);
      return {
        ...lease,
        async recheck() {
          await Promise.resolve();
          if (fault === "tip" || fault === "recovery")
            f.set("tip", "c".repeat(40));
          if (fault === "time" || fault === "recovery")
            t.mock.method(Date, "now", () => Number.MAX_SAFE_INTEGER);
          if (fault === "current") f.set("current", "prior");
          if (["previous", "service"].includes(fault)) f.set(fault, "older");
          if (fault === "artifact") f.ops.scope = () => ({ drift: true });
        },
      };
    };
    await execute(f.store, id, f.ops);
    t.mock.restoreAll();
    const result = f.store.read(id);
    const recovered = fault === "recovery",
      success = fault === "unchanged",
      held = !success && !recovered;
    assert.equal(
      result.stage,
      held ? "held" : success ? "success" : "recovered",
      fault,
    );
    assert.equal(result.disposition, held ? undefined : result.stage);
    assert.equal(gate(f.root), held ? id : null);
    assert.equal(f.get("service"), held ? "off" : success ? "target" : "prior");
    assert.equal(
      f.get("current"),
      fault === "current" ? "prior" : recovered ? "prior" : "target",
    );
    assert.equal(
      f.get("previous"),
      fault === "previous" || recovered ? "older" : "prior",
    );
    assert.deepEqual(
      f.calls.filter((name) => ["migrate", "seed"].includes(name)),
      recovered ? [] : ["migrate", "seed"],
    );
    if (held) assert.ok(result.backup.snapshot);
  }
});

test("fresh read-only observation separates failed closing, gate commit and final status", async (t) => {
  for (const fault of [
    "close",
    "open",
    "marker",
    "status",
    "unreadable",
    "recovery",
  ]) {
    const f = setup(t, fault === "recovery" ? "upload" : undefined);
    const id = await approve(f);
    const fail = () => {
      throw new Error("injected");
    };
    if (fault === "close") f.ops.close = fail;
    if (fault === "open") f.ops.open = fail;
    if (fault === "unreadable")
      f.ops.open = () => {
        f.set("gate", "broken");
        fail();
      };
    if (fault === "marker") f.ops.clearHold = fail;
    if (fault === "status" || fault === "recovery") {
      const save = f.store.save;
      f.store.save = (record, name, fields) =>
        ["success", "recovered"].includes(name)
          ? fail()
          : save(record, name, fields);
    }
    await execute(f.store, id, f.ops);
    const result = f.store.read(id);
    assert.equal(result.stage, "interrupted");
    assert.equal(result.disposition, undefined);
    assert.equal(
      result.observed.gate,
      fault === "open" ? "closed" : fault === "unreadable" ? "unknown" : "open",
    );
    assert.equal(
      result.observed.service,
      ["open", "unreadable"].includes(fault) ? "inactive" : "active",
    );
    assert.equal(
      result.observed.hold,
      ["marker", "open", "unreadable"].includes(fault) ? "present" : "absent",
    );
    assert.equal(
      f.get("service"),
      ["close", "recovery"].includes(fault)
        ? "prior"
        : result.observed.service === "active"
          ? "target"
          : "off",
    );
    assert.equal(
      f.calls.filter((name) => name === "migrate").length,
      ["close", "recovery"].includes(fault) ? 0 : 1,
    );
    const bytes = f.get(id + "/status");
    const read = spawnSync(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        `
 import {readFileSync} from "node:fs";
 import {records} from "./scripts/deployment/control.mjs";
 import {observe,interruption} from "./scripts/deployment/gate.mjs";
 const [dir,id]=process.argv.slice(1);
 const record=records(dir,"fixture").read(id);
 const sample=observe(dir,dir+"/marker",()=>readFileSync(dir+"/service","utf8")==="off"?"inactive":"active");
 console.log(JSON.stringify(interruption(record,sample)));
 `,
        f.root,
        id,
      ],
      { encoding: "utf8", env: { PATH: process.env.PATH } },
    );
    assert.equal(read.status, 0, read.stderr);
    assert.deepEqual(JSON.parse(read.stdout).observed, result.observed);
    assert.equal(f.get(id + "/status"), bytes);
    await assert.rejects(execute(f.store, id, f.ops));
  }
});

test("local progress comparisons detect plausible losses but ignore expired session pruning", (t) => {
  const f = setup(t);
  const game = new DatabaseSync(join(f.root, "game.sqlite"));
  const sessions = new DatabaseSync(join(f.root, "sessions.sqlite"));
  try {
    game.exec(`CREATE TABLE users(id, gold, exp, hp, equipped_weapon_id, ruins_tile, ruins_state, ruins_stats);
 INSERT INTO users VALUES(1,1075,210,14,5,1,'{"currentFloor":"floor-1"}',NULL);
 CREATE TABLE inventory(id,user_id,item_id,quantity,protected);
 INSERT INTO inventory VALUES(3,1,5,3,1);
 CREATE TABLE fishing_state(user_id,revision);
 INSERT INTO fishing_state VALUES(1,4);
 CREATE TABLE fishing_abundance(n);
 CREATE TABLE fishing_catch_observations(n);
 CREATE TABLE fishing_observations(n);`);
    sessions.exec(
      "CREATE TABLE sessions(id,expires_at,data);INSERT INTO sessions VALUES ('a',1,'expired'),('b',9007199254740991,'active')",
    );
    const read = () => effects(capture(paths(f.root)));
    const original = read();
    sessions.exec("DELETE FROM sessions WHERE expires_at=1");
    verifyEffects(original, read());
    // capture opens its own connection, so publish each disposable change.
    game.exec(
      "CREATE TEMP TABLE saved_users AS SELECT * FROM users; CREATE TEMP TABLE saved_stock AS SELECT * FROM inventory",
    );
    for (const update of [
      "UPDATE users SET ruins_state=NULL,ruins_tile=NULL",
      "UPDATE users SET exp=0",
      "UPDATE users SET hp=1",
      "UPDATE users SET equipped_weapon_id=NULL",
      "UPDATE inventory SET id=4",
      "UPDATE inventory SET quantity=1",
      "UPDATE inventory SET protected=0",
      "DELETE FROM fishing_state",
    ]) {
      game.exec(update);
      assert.throws(() => verifyEffects(original, read()), update);
      game.exec(
        "DELETE FROM users; INSERT INTO users SELECT * FROM saved_users; DELETE FROM inventory; INSERT INTO inventory SELECT * FROM saved_stock; INSERT OR IGNORE INTO fishing_state SELECT 1,4 WHERE NOT EXISTS (SELECT 1 FROM fishing_state)",
      );
      verifyEffects(original, read());
    }
    sessions.exec("DELETE FROM sessions");
    assert.throws(() => verifyEffects(original, read()));
  } finally {
    game.close();
    sessions.close();
  }
});

test("only matching missing fishing observations may be added by catalog refresh", () => {
  const setup = { habitatId: "coast" };
  const original = {
    fishing: [
      {
        user_id: 1,
        pending_hostile_revision: 4,
        latest_receipt: JSON.stringify({
          version: 1,
          revision: 4,
          outcome: { kind: "hostile", creatureId: "fish" },
          setup,
        }),
      },
    ],
    observations: [],
  };
  const row = {
    status: "pending",
    user_id: 1,
    revision: 4,
    created_at: null,
    resolved_at: null,
    reward: null,
    habitat_id: "coast",
    creature_id: "fish",
    setup: JSON.stringify(setup),
    encounter: JSON.stringify({ enemy: { hp: 20 } }),
  };
  assert.throws(() =>
    allowBackfill(original, {
      observations: [{ ...row, creature_id: "other" }],
    }),
  );
  for (const encounter of ["{}", '{"enemy":{"hp":0}}', '{"enemy":{"hp":"3"}}'])
    assert.throws(() =>
      allowBackfill(original, { observations: [{ ...row, encounter }] }),
    );
  allowBackfill(original, { observations: [row] });
  assert.deepEqual(original.observations, [row]);
});
