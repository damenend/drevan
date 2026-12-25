import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  rmSync,
  readFileSync,
  writeFileSync,
  existsSync,
} from "node:fs";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { builds } from "./build.mjs";
import { fixture, interfaceFixture } from "./fixture.mjs";
import { execute } from "../../scripts/deployment/execute.mjs";
import {
  compiled,
  paths,
  change,
  rehearse,
  copyPair,
  inspect,
} from "../../scripts/deployment/data.mjs";
import { releaseScope } from "../../scripts/deployment/release.mjs";

const { root, main, epic, prior, child, faulty, git, env } = builds();
const secret = randomBytes(32).toString("hex");
const scratch = () => mkdtempSync(join(root, "data-"));
async function copy(source) {
  const dir = scratch();
  await copyPair(source, dir);
  return dir;
}
function sql(dir, task) {
  const db = new DatabaseSync(paths(dir).DATABASE_URL);
  try {
    return task(db);
  } finally {
    db.close();
  }
}
const character = (dir) =>
  sql(dir, (db) => ({
    ...db
      .prepare(
        "SELECT gold,exp,hp,equipped_weapon_id,ruins_tile,ruins_revision,fishing_casts_used FROM users",
      )
      .get(),
    stacks: db
      .prepare("SELECT id,item_id,quantity FROM inventory ORDER BY id")
      .all(),
  }));
async function request(base, url, cookie, body) {
  return fetch(base + url, {
    method: body ? "POST" : "GET",
    headers: {
      "x-forwarded-proto": "https",
      origin: "https://" + new URL(base).host,
      "content-type": "application/json",
      cookie,
    },
    body: JSON.stringify(body),
    redirect: "manual",
  });
}

async function player(release, active) {
  const dir = scratch();
  execFileSync(
    process.execPath,
    [
      "-e",
      `
 const db=new (require("better-sqlite3"))(process.env.DATABASE_URL);
 require("drizzle-orm/better-sqlite3/migrator").migrate(require("drizzle-orm/better-sqlite3").drizzle(db),{migrationsFolder:"./drizzle"});
 db.close();
 require("./dist/db/seed.js");`,
    ],
    {
      cwd: release.directory,
      env: {
        ...env,
        NODE_ENV: "production",
        DATABASE_URL: join(dir, "game.sqlite"),
        SESSION_DB_PATH: join(dir, "sessions.sqlite"),
      },
    },
  );
  const sessions = new DatabaseSync(join(dir, "sessions.sqlite"));
  sessions.exec("PRAGMA user_version=1");
  sessions.close();
  let cookie;
  await compiled(
    release.directory,
    dir,
    release.sha,
    async (base) => {
      const password = randomBytes(20).toString("hex");
      const res = await request(base, "/signup", "", {
        name: "Trial Player",
        email: "trial@example.test",
        password,
        passwordConfirmation: password,
      });
      assert.equal(res.headers.get("location"), "/game");
      cookie = res.headers.get("set-cookie").split(";")[0];
    },
    secret,
  );
  sql(dir, (db) => {
    db.exec(`INSERT INTO inventory(user_id,item_id,quantity) SELECT 1,id,3 FROM items WHERE name='Sword +1';
 UPDATE users SET gold=875,exp=210,hp=14,fishing_casts_used=2,equipped_weapon_id=(SELECT id FROM items WHERE name='Sword +1')`);
    if (active)
      db.exec(
        "UPDATE users SET ruins_revision=3,ruins_tile=1,ruins_explored_tiles='[0,1]',ruins_enemies='[]',ruins_discoveries='[]'",
      );
  });
  return { dir, cookie };
}

async function resume(release, dir, cookie, commerce = false) {
  await compiled(
    release.directory,
    dir,
    release.sha,
    async (base) => {
      const send = (url, body) => request(base, url, cookie, body);
      const home = await send(
        commerce || !character(dir).ruins_tile ? "/game" : "/game/ruins",
      );
      assert.ok(
        [200, 302].includes(home.status) &&
          !["/login", "/"].includes(home.headers.get("location")),
      );
      assert.match(
        await (
          await send(
            commerce || !character(dir).ruins_tile ? "/game" : "/game/ruins",
          )
        ).text(),
        /Trial Player|Ruins/,
      );
      if (!commerce) return;
      const itemId = character(dir).equipped_weapon_id;
      const result = await send("/game/inventory/protect?view=equipment", {
        itemId,
      });
      assert.match(result.headers.get("location"), /protection=success/);
      const shop = await (await send("/game/store")).text();
      const review = /name="review" value="([^"]+)"/u.exec(shop)?.[1];
      assert.ok(review);
      const orderURL = (
        await send("/game/store/review", {
          review,
          items: { ["item-" + itemId]: 1 },
        })
      ).headers.get("location");
      const order = new URL(orderURL, base).searchParams.get("order");
      assert.ok(order);
      assert.match(await (await send(orderURL)).text(), /Confirm purchase/);
      for (let i = 0; i < 2; i++)
        assert.equal(
          (await send("/game/store/confirm", { order })).headers.get(
            "location",
          ),
          orderURL,
        );
      const resultRow = sql(dir, (db) =>
        db
          .prepare("SELECT quantity,protected FROM inventory WHERE item_id=?")
          .get(itemId),
      );
      assert.equal(resultRow.quantity, 4);
      assert.equal(resultRow.protected, 1);
    },
    secret,
  );
}

async function forward(active, candidate, original, catalog, fault) {
  const live = await copy(original.dir);
  const f = fixture();
  const { ops, get, set, store } = f;
  let work, backup;
  const writes = [];
  const transport = await interfaceFixture(f.root, store, (record) => {
    work = execute(store, record.id, ops);
  });
  const { command } = transport;
  try {
    git("update-ref", "refs/heads/main", candidate.sha);
    Object.assign(ops, {
      requireTip(sha) {
        assert.equal(git("rev-parse", "refs/heads/main"), sha);
      },
      ancestor(a, b) {
        git("merge-base", "--is-ancestor", a, b);
      },
      activeRelease() {
        return ["prior", active.directory].includes(get("current"))
          ? active
          : candidate;
      },
      prepare() {
        return candidate;
      },
      scope: releaseScope,
      async trial(scope, fresh) {
        return rehearse(
          await copy(live),
          active.directory,
          candidate.directory,
          scope,
          fresh,
        );
      },
      async backup(release) {
        backup = await copy(live);
        const password = join(backup + "-password");
        writeFileSync(password, randomBytes(32).toString("hex"), {
          mode: 0o600,
        });
        const repo = backup + "-restic";
        const restic = (...args) =>
          execFileSync(
            "restic",
            [
              "--no-cache",
              "--repo",
              repo,
              "--password-file",
              password,
              ...args,
            ],
            {
              cwd: backup,
              env: { PATH: env.PATH, HOME: root, TMPDIR: root },
              encoding: "utf8",
            },
          );
        if (!existsSync(repo)) restic("init");
        writeFileSync(join(backup, "release.txt"), release + "\n");
        const files = ["game.sqlite", "sessions.sqlite", "release.txt"];
        const output = restic("backup", "--json", ...files);
        const snapshot = JSON.parse(
          output.trim().split("\n").at(-1),
        ).snapshot_id;
        assert.match(snapshot, /^[a-f0-9]{64}$/u);
        const restored = scratch();
        restic("restore", "--verify", "--target", restored, snapshot);
        for (const name of files)
          assert.ok(
            readFileSync(join(backup, name)).equals(
              readFileSync(join(restored, name)),
            ),
          );
        console.log(
          "Local encrypted restic pair restored and byte verified",
          snapshot,
        );
        backup = restored;
        return { name: "fixture", snapshot, release };
      },
      data(name, scope, evidence) {
        if (name !== "verify") writes.push(name);
        change(
          name,
          live,
          active.directory,
          candidate.directory,
          scope,
          evidence,
        );
      },
      async startPrivate(release) {
        set("service", release.sha);
        if (fault === "post-write")
          sql(live, (db) => db.exec("UPDATE users SET gold=875"));
        await compiled(release.directory, live, release.sha);
        return {
          finish() {},
          assertLive() {},
          recheck() {
            return compiled(release.directory, live, release.sha);
          },
        };
      },
      verifyRunning(release) {
        return compiled(release.directory, live, release.sha);
      },
      switchLink(directory, name) {
        set(name, directory);
      },
    });
    const args = [active.sha, candidate.sha];
    const admission = await command("rehearse", ...args, catalog);
    await work;
    const report = await command("status", admission.id);
    assert.equal(report.stage, "review");
    console.log(
      "Review",
      report.planId,
      args,
      catalog,
      report.plan.scope.migrations,
    );
    sql(live, (db) => db.exec("UPDATE users SET gold=gold+200"));
    const before = character(live);
    const approval = [report.planId, ...args, "approve"];
    await command("apply", ...approval);
    await work;
    if (fault) {
      const status = store.read(report.planId);
      const held = fault === "post-write";
      assert.equal(status.stage, held ? "held" : "recovered");
      assert.equal(status.failure, held ? "starting privately" : "fresh trial");
      assert.equal(get("gate"), held ? report.planId + "\n" : "open\n");
      assert.equal(get("service"), held ? "off" : active.sha);
      assert.equal(
        get("current"),
        held ? candidate.directory : active.directory,
      );
      assert.deepEqual(writes, held ? ["migrate", "seed"] : []);
      assert.deepEqual(character(backup), before);
      if (!held) assert.deepEqual(character(live), before);
      if (fault === "fishing") {
        for (const dir of [live, backup]) {
          assert.equal(
            sql(
              dir,
              (db) =>
                db
                  .prepare(
                    "SELECT count(*) AS n FROM fishing_observations WHERE revision=4",
                  )
                  .get().n,
            ),
            0,
          );
          assert.equal(
            sql(
              dir,
              (db) =>
                db
                  .prepare(
                    "SELECT pending_hostile_revision FROM fishing_state WHERE user_id=1",
                  )
                  .get().pending_hostile_revision,
            ),
            4,
          );
        }
      }
      assert.ok(status.backup.snapshot);
      assert.doesNotMatch(JSON.stringify(status), /"effects":\{|expires_at/);
      await assert.rejects(command("apply", ...approval));
      console.log(
        fault,
        status.stage,
        status.failure,
        "backup gold",
        before.gold,
        "writes",
        writes,
      );
      return;
    }
    const status = await command("status", report.planId);
    assert.equal(status.stage, "success");
    await assert.rejects(command("apply", ...approval));
    assert.equal(get("current"), candidate.directory);
    assert.equal(get("previous"), active.directory);
    assert.deepEqual(character(live), before);
    assert.deepEqual(character(backup), before);
    console.log(
      "Progress before rehearsal / stopped backup / active",
      character(original.dir),
      character(backup),
      character(live),
    );
    return { live, backup };
  } finally {
    transport.close();
    rmSync(f.root, { recursive: true, force: true });
  }
}

try {
  const saved = await player(main, true);
  const scope = releaseScope(main, epic, "refresh");
  assert.throws(() => git("merge-base", "--is-ancestor", main.sha, epic.sha));
  const offline = await copy(saved.dir);
  const evidence = await rehearse(
    offline,
    main.directory,
    epic.directory,
    scope,
  );
  assert.deepEqual(character(saved.dir), character(offline));
  const bad = await copy(saved.dir);
  sql(bad, (db) => db.exec("UPDATE users SET ruins_explored_tiles='[999]'"));
  await assert.rejects(rehearse(bad, main.directory, epic.directory, scope));
  inspect(bad, main.directory, scope.before);
  console.log(
    "Historical conversion offline only",
    scope.migrations,
    evidence,
    "malformed rejected",
  );
  const unexpected = await copy(saved.dir);
  sql(unexpected, (db) =>
    db.exec("UPDATE __drizzle_migrations SET hash='unreviewed' WHERE rowid=1"),
  );
  assert.throws(() =>
    change(
      "migrate",
      unexpected,
      main.directory,
      epic.directory,
      scope,
      evidence,
    ),
  );
  assert.equal(
    sql(
      unexpected,
      (db) =>
        db.prepare("SELECT count(*) AS n FROM __drizzle_migrations").get().n,
    ),
    27,
  );
  const committed = await copy(saved.dir);
  change("migrate", committed, main.directory, epic.directory, scope, evidence);
  sql(committed, (db) =>
    db.exec(
      "CREATE TRIGGER block_seed BEFORE INSERT ON items BEGIN SELECT RAISE(ABORT,'fixture'); END",
    ),
  );
  // Exercise the actual seed failure on a separate fault-injected copy.
  const fault = {
    ...evidence,
    after: inspect(committed, epic.directory, scope.after),
  };
  assert.throws(() =>
    change("seed", committed, main.directory, epic.directory, scope, fault),
  );
  assert.deepEqual(
    inspect(committed, epic.directory, scope.after),
    fault.after,
  );
  console.log(
    "Unexpected history refused and migration survived injected catalog failure.",
  );
  const gear = await copy(saved.dir);
  sql(gear, (db) =>
    db.exec("UPDATE users SET equipped_armor_id=equipped_weapon_id,hp=9999"),
  );
  await rehearse(gear, main.directory, epic.directory, scope);
  assert.equal(
    sql(
      gear,
      (db) =>
        db.prepare("SELECT equipped_armor_id FROM users").get()
          .equipped_armor_id,
    ),
    null,
  );
  assert.ok(character(gear).hp < 9999);
  console.log("Approved equipment and HP reconciliation passed");
  await forward(
    main,
    faulty("UPDATE users SET gold=875 WHERE gold>1000;"),
    saved,
    "refresh",
    "gold",
  );
  await forward(
    main,
    faulty(
      "UPDATE inventory SET quantity=quantity-1 WHERE quantity>1 AND user_id IN (SELECT id FROM users WHERE gold>1000);",
    ),
    saved,
    "refresh",
    "inventory",
  );
  const fishing = await copy(saved.dir);
  const setup = {
    habitatId: "kinetic-reservoir",
    rodId: "simple-fishing-rod",
    hookId: "iron-hook",
    baitId: null,
  };
  const receipt = JSON.stringify({
    version: 1,
    revision: 4,
    day: "2026-12-24",
    setup,
    bait: "unbaited",
    outcome: { kind: "hostile", creatureId: "grave-steel-serpent" },
  });
  sql(fishing, (db) => {
    db.prepare(
      "INSERT OR REPLACE INTO fishing_state(user_id,habitat_id,rod_id,hook_id,revision,pending_hostile_revision,latest_receipt) VALUES(1,?,?,?,4,4,?)",
    ).run(setup.habitatId, setup.rodId, setup.hookId, receipt);
    db.prepare(
      "INSERT INTO fishing_observations(user_id,revision,creature_id,habitat_id,status,created_at,resolved_at,setup,reward) VALUES(1,3,'aether-whale','spectral-sea','sighted','2026-12-22T00:00:00Z','2026-12-22T00:00:00Z',?,'{}')",
    ).run(JSON.stringify({ ...setup, habitatId: "spectral-sea" }));
    db.exec(
      "CREATE TRIGGER malformed AFTER INSERT ON fishing_observations WHEN (SELECT gold FROM users WHERE id=1)>1000 BEGIN UPDATE fishing_observations SET encounter='{}' WHERE user_id=1 AND revision=4; END",
    );
  });
  const valid = await copy(fishing);
  await rehearse(valid, main.directory, epic.directory, scope);
  sql(valid, (db) => {
    assert.equal(
      db
        .prepare("SELECT latest_receipt FROM fishing_state WHERE user_id=1")
        .get().latest_receipt,
      receipt,
    );
    const row = db
      .prepare(
        "SELECT * FROM fishing_observations WHERE user_id=1 AND revision=4",
      )
      .get();
    assert.equal(row.creature_id, "grave-steel-serpent");
    assert.equal(row.habitat_id, setup.habitatId);
    console.log(
      "Compiled pending encounter verified",
      row.creature_id,
      row.habitat_id,
      JSON.parse(row.encounter).enemy.hp,
    );
  });
  for (const dir of [valid, await copy(valid)]) {
    execFileSync(
      process.execPath,
      [
        "-e",
        `
      const {db}=require("./dist/db");
      const read=require("./dist/services/fishing-journal").getFishingJournalEntry;
      const assert=require("node:assert/strict");
      for(const species of ["aether-whale","grave-steel-serpent"])assert.equal(read(db,1,species).observations,1);
      const pending=require("./dist/services/fishing-v2-encounters").getPendingAquaticEncounter(db,1);
      assert.equal(pending.maxHp,40);
      assert.equal(pending.revision,4);
    `,
      ],
      {
        cwd: epic.directory,
        env: { ...env, ...paths(dir), NODE_ENV: "production" },
      },
    );
  }
  console.log(
    "Previous discovery and backfilled pending encounter readable on a separate copy",
  );
  await forward(main, child, { dir: fishing }, "refresh", "fishing");
  await forward(main, child, saved, "refresh", "post-write");
  const converted = await forward(main, child, saved, "refresh");
  const trip = sql(converted.live, (db) =>
    JSON.parse(db.prepare("SELECT ruins_state FROM users").get().ruins_state),
  );
  assert.equal(trip.currentFloor, "floor-1");
  assert.deepEqual(trip.floors[0].explored, [0, 1]);
  await resume(child, converted.live, saved.cookie);
  await assert.rejects(
    compiled(main.directory, await copy(converted.live), main.sha),
  );
  await resume(main, await copy(converted.backup), saved.cookie);
  console.log(
    "Floor 1 and session survived. Old build refused new data. Matching stopped pair resumed.",
  );
  const modern = await player(prior, false);
  const compatible = await forward(prior, epic, modern, "keep");
  await resume(epic, compatible.live, modern.cookie, true);
  const back = await copy(compatible.live);
  await resume(prior, back, modern.cookie);
  assert.deepEqual(character(back), character(compatible.live));
  console.log(
    "Protection, one purchase despite replay, and previous compiled reader on candidate writes passed.",
  );
} finally {
  rmSync(root, { recursive: true, force: true });
}
