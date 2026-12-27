import { DatabaseSync, backup } from "node:sqlite";
import { spawnSync, spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";
import { join } from "node:path";
import {
  readFileSync,
  lstatSync,
  realpathSync,
  mkdtempSync,
  rmSync,
  existsSync,
} from "node:fs";
import { randomBytes } from "node:crypto";
import { pathToFileURL } from "node:url";
import { digest, requireValid } from "./control.mjs";
import {
  capture,
  effects,
  verifyEffects,
  reconcile,
  allowBackfill,
} from "./progress.mjs";
import { history } from "./release.mjs";

export function paths(root) {
  requireValid(realpathSync(root) === root);
  const files = ["game", "sessions"].map((name) =>
    join(root, name + ".sqlite"),
  );
  for (const file of files) {
    const stat = lstatSync(file);
    requireValid(stat.isFile() && stat.nlink === 1 && stat.size > 0);
    for (const suffix of ["-shm", "-wal", "-journal"]) {
      const side = lstatSync(file + suffix, { throwIfNoEntry: false });
      requireValid(!side || (side.isFile() && side.nlink === 1));
    }
  }
  return { DATABASE_URL: files[0], SESSION_DB_PATH: files[1] };
}

export async function copyPair(source, destination) {
  const files = paths(source);
  for (const [name, file] of Object.entries(files)) {
    const db = new DatabaseSync(file, { readOnly: true });
    try {
      const to = join(
        destination,
        name === "DATABASE_URL" ? "game.sqlite" : "sessions.sqlite",
      );
      requireValid(!lstatSync(to, { throwIfNoEntry: false }));
      await backup(db, to);
    } finally {
      db.close();
    }
  }
  paths(destination);
}

export function inspect(root, release, expected) {
  const entries = history(release);
  requireValid(digest(entries) === expected);
  const schemas = [];
  for (const [name, file] of Object.entries(paths(root))) {
    const db = new DatabaseSync(file, { readOnly: true });
    try {
      const query = (sql) => db.prepare(sql).all();
      requireValid(
        JSON.stringify(query("pragma integrity_check")) ===
          '[{"integrity_check":"ok"}]' &&
          !query("pragma foreign_key_check").length,
      );
      if (name === "DATABASE_URL") {
        const rows = query(
          "select hash,created_at from __drizzle_migrations order by created_at",
        );
        requireValid(
          rows.length === entries.length &&
            rows.every(
              (row, i) =>
                row.hash === entries[i].sql &&
                row.created_at === entries[i].when,
            ),
        );
      } else query("select id,expires_at,data from sessions limit 0");
      schemas.push(
        digest(
          query("select type,name,sql from sqlite_schema order by type,name"),
        ),
      );
    } finally {
      db.close();
    }
  }
  return schemas;
}

export function environment(root) {
  return {
    ...paths(root),
    PATH: "/opt/drevan-node/bin:/usr/bin:/bin",
    NODE_ENV: "production",
    DOTENV_CONFIG_PATH: "/dev/null",
    HOST: "127.0.0.1",
    SESSION_SECRET: randomBytes(32).toString("hex"),
  };
}

function run(directory, root, args) {
  const result = spawnSync(process.execPath, args, {
    cwd: directory,
    env: environment(root),
    stdio: "ignore",
    timeout: 180000,
    killSignal: "SIGKILL",
  });
  requireValid(result.status === 0);
}

// Use Drizzle's SQLite migrator with the checked file and journal. No shell,
// package scripts, config search or default database path.
export function change(name, root, prior, next, scope, evidence) {
  const check = (release, historyId, schema) =>
    requireValid(digest(inspect(root, release, historyId)) === digest(schema));
  if (name === "migrate") {
    requireValid(
      scope.migrations.length && digest(history(next)) === scope.after,
    );
    check(prior, scope.before, evidence.before);
    run(next, root, [
      "-e",
      `
 const db=new (require("better-sqlite3"))(process.env.DATABASE_URL,{fileMustExist:true});
 db.pragma("foreign_keys = ON");
 const {drizzle}=require("drizzle-orm/better-sqlite3");
 require("drizzle-orm/better-sqlite3/migrator").migrate(drizzle(db),{migrationsFolder:"./drizzle"});
 db.close();`,
    ]);
  } else if (name === "seed") {
    requireValid(scope.catalog === "refresh");
    check(next, scope.after, evidence.after);
    run(next, root, ["dist/db/seed.js"]);
  } else {
    requireValid(name === "verify");
    check(next, scope.after, evidence.after);
    run(next, root, [
      "-e",
      'const db=require("./dist/db");db.verifyGameSchema();db.verifyGameCatalog()',
    ]);
    if (existsSync(join(next, "scripts/check-ruins-saves.mjs")))
      run(next, root, [
        "scripts/check-ruins-saves.mjs",
        paths(root).DATABASE_URL,
      ]);
  }
  const after = inspect(root, next, scope.after);
  if (evidence.after) requireValid(digest(after) === digest(evidence.after));
  if (name === "verify" && evidence.effects)
    verifyEffects(evidence.effects, effects(capture(paths(root))));
  return after;
}

export async function compiled(directory, root, sha, exercise, secret) {
  const reservation = createServer().listen(0, "127.0.0.1");
  await once(reservation, "listening");
  const port = reservation.address().port;
  await new Promise((resolve) => reservation.close(resolve));
  const env = { ...environment(root), PORT: String(port) };
  if (secret) env.SESSION_SECRET = secret;
  const child = spawn(process.execPath, ["dist/app.js"], {
    cwd: directory,
    env,
    stdio: ["ignore", "pipe", "ignore"],
  });
  try {
    await new Promise((resolve, reject) => {
      let output = "";
      const timer = setTimeout(
        () => reject(new Error("Startup timed out")),
        10000,
      );
      child.once("exit", () => {
        clearTimeout(timer);
        reject(new Error("Startup refused"));
      });
      child.once("error", reject);
      child.stdout.on("data", (chunk) => {
        output = (output + chunk).slice(-2048);
        if (
          output.includes("(commit " + sha + ")") &&
          output.includes("Server running at http://127.0.0.1:" + port)
        ) {
          clearTimeout(timer);
          resolve();
        }
      });
    });
    const address = "http://127.0.0.1:" + port;
    const res = await fetch(address, {
      redirect: "manual",
      signal: AbortSignal.timeout(3000),
    });
    requireValid(res.status === 200);
    await res.body.cancel();
    if (exercise) await exercise(address);
  } finally {
    if (child.pid && child.exitCode === null && !child.signalCode) {
      const exit = once(child, "exit");
      child.kill("SIGKILL");
      await exit;
    }
  }
}

// Destructive trial steps only receive a new copy owned by the isolated runner.
export async function rehearse(root, prior, next, scope, fresh = false) {
  const initial = capture(paths(root));
  const before = inspect(root, prior, scope.before);
  await compiled(prior, root, scope.from);
  const evidence = {
    before,
    after: scope.migrations.length ? undefined : before,
  };
  if (scope.migrations.length)
    evidence.after = change("migrate", root, prior, next, scope, evidence);
  verifyEffects(effects(initial), effects(capture(paths(root))));
  if (scope.catalog === "refresh") {
    change("seed", root, prior, next, scope, evidence);
    reconcile(initial.game, next, environment(root));
    const count = initial.game.observations.length;
    allowBackfill(initial.game, capture(paths(root)).game);
    // Exercise the candidate's actual gameplay projection in the isolated trial.
    if (initial.game.observations.length !== count)
      run(next, root, [
        "-e",
        `
      const {db}=require("./dist/db");
      // Pinned rehearsals also exercise releases with the flat service layout.
      const {getPendingAquaticEncounter} = require("node:fs").existsSync("./dist/services/fishing/encounters.js")
        ? require("./dist/services/fishing/encounters")
        : require("./dist/services/fishing-v2-encounters");
      const {fishingObservations}=require("./dist/db/schema");
      for(const row of db.select().from(fishingObservations).all()){
        if(row.status!=="pending") continue;
        const view=getPendingAquaticEncounter(db,row.userId);
        if(!view||view.revision!==row.revision||view.creatureId!==row.creatureId||
          view.habitatId!==row.habitatId||!Number.isSafeInteger(view.maxHp)||view.maxHp<=0)process.exit(1);
      }`,
      ]);
  }
  evidence.effects = effects(initial);
  change("verify", root, prior, next, scope, evidence);
  await compiled(next, root, scope.to);
  change("verify", root, prior, next, scope, evidence);
  if (!fresh) delete evidence.effects;
  return { ...evidence, passed: true };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    const phase = process.argv[2];
    const { scope, evidence, trial } = JSON.parse(readFileSync(0, "utf8"));
    requireValid(
      /^[a-f0-9]{40}$/u.test(scope.from) && /^[a-f0-9]{40}$/u.test(scope.to),
    );
    const shared = "/srv/drevan/shared",
      scratch = "/var/lib/drevan-trial";
    const prior = "/srv/drevan/releases/" + scope.from;
    requireValid(trial === null || /^[a-f0-9]{64}$/u.test(trial));
    const next =
      "/srv/drevan/" + (trial ? "trials/" + trial : "releases/" + scope.to);
    if (phase === "copy") {
      const dir = mkdtempSync(scratch + "/pair-");
      await copyPair(shared, dir);
      console.log(JSON.stringify(dir));
    } else if (phase === "trial") {
      requireValid(
        /^\/var\/lib\/drevan-trial\/pair-[a-z0-9A-Z]{6}$/u.test(evidence) &&
          realpathSync(evidence) === evidence,
      );
      try {
        console.log(
          JSON.stringify(
            await rehearse(evidence, prior, next, scope, trial === null),
          ),
        );
      } finally {
        rmSync(evidence, { recursive: true, force: true });
      }
    } else {
      requireValid(!trial);
      change(phase, shared, prior, next, scope, evidence);
      console.log("true");
    }
  } catch {
    process.exitCode = 1;
  }
}
