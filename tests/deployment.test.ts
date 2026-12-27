import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { createInterface } from "node:readline";
import test from "node:test";
import {
  deploy,
  firstIncompatibleChange,
  inspectBuild,
  requireUnusedCandidate,
} from "../scripts/deployment/deploy.mjs";

const oldRelease = {
  sha: "a".repeat(40),
  directory: "/releases/old",
  version: "1.0.0",
};
const newRelease = {
  sha: "b".repeat(40),
  directory: "/releases/next",
  version: "1.0.0",
};

type Failure =
  | "tip"
  | "last tip"
  | "runtime"
  | "install"
  | "build"
  | "identity"
  | "compatibility"
  | "backup"
  | "startup"
  | "health"
  | "rollback";

function fixture(failure?: Failure) {
  let current = oldRelease.directory;
  let previous: string | undefined = "/releases/earlier";
  let running = true;
  let hold = false;
  let stops = 0;
  let restarts = 0;
  let tipChecks = 0;
  let backupSha: string | undefined;
  const logs: string[] = [];
  const ops = {
    log: (message: string) => logs.push(message),
    checkReady() {},
    requireTip() {
      tipChecks++;
      if (failure === "tip" || (failure === "last tip" && tipChecks === 3)) {
        throw new Error("Superseded candidate");
      }
    },
    activeRelease: () => oldRelease,
    async verifyRunning(release: typeof oldRelease) {
      if (
        !running ||
        current !== release.directory ||
        (restarts > 0 && failure === "rollback") ||
        (release === newRelease && failure === "health")
      ) {
        throw new Error("Health and build verification failed");
      }
    },
    requireCompatible() {
      if (failure === "compatibility")
        throw new Error("Manual compatibility review");
    },
    previousRelease: () => previous,
    prepare() {
      if (["runtime", "install", "build", "identity"].includes(failure ?? "")) {
        throw new Error(`Candidate ${failure} failure`);
      }
      return newRelease;
    },
    checkEnabled() {},
    beginMaintenance() {
      hold = true;
    },
    stop() {
      stops++;
      running = false;
    },
    backup(sha: string) {
      if (failure === "backup") throw new Error("Off-server backup failed");
      backupSha = sha;
    },
    switchLink(directory: string | undefined, name: string) {
      if (name === "current") {
        assert.ok(directory);
        current = directory;
      } else previous = directory;
    },
    restart() {
      restarts++;
      if (current === newRelease.directory && failure === "startup") {
        throw new Error("Service startup failed");
      }
      running = true;
    },
    endMaintenance() {
      hold = false;
    },
  };
  return {
    ops,
    logs,
    snapshot: () => ({
      current,
      previous,
      running,
      hold,
      stops,
      restarts,
      backupSha,
    }),
  };
}

test("rejects invalid commit requests before checking the server", async () => {
  const { ops } = fixture();
  ops.checkReady = () => assert.fail("invalid request did work");
  for (const args of [
    [],
    ["abc"],
    [newRelease.sha, oldRelease.sha],
    [newRelease.sha + "\n"],
  ]) {
    await assert.rejects(deploy(args, ops), /exactly one/);
  }
});

for (const failure of [
  "tip",
  "runtime",
  "install",
  "build",
  "identity",
  "compatibility",
] as const) {
  test(`${failure} failure leaves the live service and release pointers untouched`, async () => {
    const { ops, snapshot } = fixture(failure);
    const initial = snapshot();
    await assert.rejects(deploy([newRelease.sha], ops));
    assert.deepEqual(snapshot(), initial);
  });
}

for (const failure of ["backup", "last tip", "startup", "health"] as const) {
  test(`${failure} failure verifies compatible rollback and still rejects deployment`, async () => {
    const { ops, snapshot, logs } = fixture(failure);
    await assert.rejects(
      deploy([newRelease.sha], ops),
      /prior release is running/,
    );
    assert.equal(snapshot().current, oldRelease.directory);
    assert.equal(snapshot().hold, false);
    assert.equal(snapshot().running, true);
    assert.equal(snapshot().stops, 1);
    assert.ok(
      logs.some((message) => message.includes("Compatible rollback verified")),
    );
    if (failure === "backup" || failure === "last tip") {
      assert.equal(snapshot().previous, "/releases/earlier");
      assert.equal(snapshot().restarts, 1);
    } else {
      assert.equal(snapshot().previous, "/releases/earlier");
      assert.equal(snapshot().restarts, 2);
    }
  });
}

test("retains a maintenance hold when rollback health cannot be verified", async () => {
  const { ops, snapshot } = fixture("rollback");
  await assert.rejects(
    deploy([newRelease.sha], ops),
    /Maintenance hold remains/,
  );
  assert.equal(snapshot().current, oldRelease.directory);
  assert.equal(snapshot().hold, true);
});

test("backs up the prior SHA and activates the validated candidate", async () => {
  const { ops, snapshot } = fixture();
  await deploy([newRelease.sha], ops);
  assert.deepEqual(snapshot(), {
    current: newRelease.directory,
    previous: oldRelease.directory,
    running: true,
    hold: false,
    stops: 1,
    restarts: 1,
    backupSha: oldRelease.sha,
  });
});

test("an already-verified active SHA causes no restart or backup", async () => {
  const { ops, snapshot } = fixture();
  const initial = snapshot();
  await deploy([oldRelease.sha], ops);
  assert.deepEqual(snapshot(), initial);
});

test("retry refuses an existing candidate with matching metadata and altered build artifacts", async (t) => {
  const root = mkdtempSync(path.join(os.tmpdir(), "drevan-deploy-retry-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const directory = path.join(root, newRelease.sha);
  mkdirSync(path.join(directory, "dist"), { recursive: true });
  mkdirSync(path.join(directory, "node_modules"));
  const app = path.join(directory, "dist/app.js");
  const dependency = path.join(directory, "node_modules/fixture.js");
  writeFileSync(app, "// stale compiled output");
  writeFileSync(dependency, "// stale dependency");
  writeFileSync(
    path.join(directory, "package.json"),
    JSON.stringify({ version: newRelease.version }),
  );
  writeFileSync(
    path.join(directory, "dist/build-identity.json"),
    JSON.stringify({ version: newRelease.version, commit: newRelease.sha }),
  );
  assert.deepEqual(inspectBuild(directory, newRelease.sha), {
    ...newRelease,
    directory,
  });

  const { ops, snapshot } = fixture();
  let builds = 0;
  ops.prepare = () => {
    requireUnusedCandidate(directory);
    builds++;
    return newRelease;
  };
  const initial = snapshot();
  await assert.rejects(deploy([newRelease.sha], ops), /path already exists/);
  assert.deepEqual(snapshot(), initial);
  assert.equal(builds, 0);
  assert.equal(readFileSync(app, "utf8"), "// stale compiled output");
  assert.equal(readFileSync(dependency, "utf8"), "// stale dependency");

  renameSync(directory, path.join(root, "quarantined"));
  await deploy([newRelease.sha], ops);
  assert.equal(builds, 1);
  assert.equal(snapshot().current, newRelease.directory);
});

// Hooks export repository paths that override both git -C and Bash's cwd.
// Ask Git for its own list before any writes, including configuration overrides.
function fixtureGitEnvironment(): NodeJS.ProcessEnv {
  const names = execFileSync("git", ["rev-parse", "--local-env-vars"], {
    encoding: "utf8",
    env: { PATH: process.env.PATH },
  })
    .trim()
    .split(/\s+/);
  assert.ok(names.includes("GIT_DIR") && names.includes("GIT_INDEX_FILE"));
  const env = { ...process.env };
  for (const name of names) delete env[name];
  return env;
}

test("classifies real Git changes, including unknown paths and links", (t) => {
  const root = mkdtempSync(path.join(os.tmpdir(), "drevan-deploy-diff-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const env = fixtureGitEnvironment();
  const git = (...args: string[]) =>
    execFileSync(
      "git",
      ["-c", "core.hooksPath=/dev/null", "-C", root, ...args],
      {
        encoding: "utf8",
        env: {
          ...env,
          GIT_AUTHOR_NAME: "Fixture",
          GIT_COMMITTER_NAME: "Fixture",
          GIT_AUTHOR_EMAIL: "fixture@example.com",
          GIT_COMMITTER_EMAIL: "fixture@example.com",
        },
      },
    );
  git("init", "-q");
  assert.equal(
    git("rev-parse", "--absolute-git-dir").trim(),
    realpathSync(path.join(root, ".git")),
  );
  git("commit", "-qm", "baseline", "--allow-empty");
  const diff = () =>
    git("diff", "--cached", "--raw", "-z", "--no-renames", "HEAD", "--");
  writeFileSync(path.join(root, "README.md"), "Safe documentation change");
  git("add", "README.md");
  const blob = git("rev-parse", ":README.md").trim();
  const stageFile = (filename: string, mode = "100644") =>
    git("update-index", "--add", "--cacheinfo", `${mode},${blob},${filename}`);
  for (const filename of [
    "docs/gameplay/character.md",
    "src/views/pages/game/QuartersPage.tsx",
    "src/routes/game/training.ts",
    "src/services/combat/training.ts",
    "src/services/fishing/cast.ts",
    "src/client/driftwater.ts",
    "src/presentation/characters.ts",
    "src/utils/format-number.ts",
    "src/scss/base/_base.scss",
    "public/css/main.css.map",
    "public/images/drevan-homepage.webp",
    "tests/game-routes.test.ts",
    "tests/deployment.test.ts",
    "tests/production-runtime.test.ts",
  ]) {
    stageFile(filename);
  }
  assert.equal(firstIncompatibleChange(diff()), undefined);

  for (const filename of [
    "drizzle/0024.sql",
    "src/db/schema.ts",
    "src/db/index.ts",
    "src/db/seed.ts",
    "src/db/ruins-loot-catalog.ts",
    "src/db/starter-supplies.ts",
    // Releases built before the service reorganization use the flat paths.
    "src/services/fishing.ts",
    "src/services/equipment.ts",
    "src/services/ruins-map.ts",
    "src/services/ruins-loot.ts",
    "src/services/ruins-discoveries.ts",
    "src/services/ruins-summary.ts",
    "src/services/fishing/legacy.ts",
    "src/services/inventory/equipment.ts",
    "src/services/ruins/map.ts",
    "src/services/ruins/loot.ts",
    "src/services/ruins/discoveries.ts",
    "src/services/ruins/summary.ts",
    "src/utils/game-date.ts",
    "src/db/session-store.ts",
    "src/types/express-session.d.ts",
    "src/config/runtime.ts",
    "src/config/database.ts",
    "src/app.ts",
    "src/routes/auth.tsx",
    "src/routes/index.ts",
    "src/routes/game/index.tsx",
    "src/middleware/auth.ts",
    "src/client/tsconfig.json",
    "tsconfig.json",
    "package.json",
    "yarn.lock",
    ".nvmrc",
    ".yarnrc.yml",
    ".env.example",
    ".github/workflows/ci.yml",
    "scripts/deployment/deploy.mjs",
    "scripts/deployment/drevan-build.service",
    "scripts/write-build-identity.mjs",
    "deployment-compatibility.txt",
    "src/services/inventory/inventory.js",
    "src/client/fishing.tsx",
    "public/images/example.svg",
    "unrecognized.cfg",
  ]) {
    stageFile(filename);
    assert.equal(firstIncompatibleChange(diff()), filename);
    git("update-index", "--force-remove", filename);
  }

  // The installed gate can compare a release containing the retired route
  // directly with a candidate that has deleted it.
  const retiredAdmin = "src/routes/game/admin.tsx";
  stageFile(retiredAdmin);
  git("commit", "-qm", "release with Admin");
  git("update-index", "--force-remove", retiredAdmin);
  assert.equal(firstIncompatibleChange(diff()), retiredAdmin);
  git("reset", "--quiet", "HEAD", "--", retiredAdmin);

  for (const [filename, mode] of [
    ["public/images/link.png", "120000"],
    ["src/services/tool.ts", "100755"],
  ]) {
    stageFile(filename, mode);
    assert.equal(firstIncompatibleChange(diff()), filename);
    git("update-index", "--force-remove", filename);
  }

  const active = git("rev-parse", "HEAD").trim();
  stageFile("deployment-compatibility.txt");
  git("commit", "-qm", "declare persistence transition");
  const transition = git("rev-parse", "HEAD").trim();
  // A later PR only changes eligible code. The active release is older still.
  writeFileSync(path.join(root, "README.md"), "Later compatible update");
  git("add", "README.md");
  git("commit", "-qm", "later compatible update");
  const fromRelease = (sha: string) =>
    git("diff", "--raw", "-z", "--no-renames", sha, "HEAD", "--");
  assert.equal(firstIncompatibleChange(fromRelease(transition)), undefined);
  assert.equal(
    firstIncompatibleChange(fromRelease(active)),
    "deployment-compatibility.txt",
  );
  stageFile("src/db/schema.ts");
  assert.equal(firstIncompatibleChange(diff()), "src/db/schema.ts");
  git("update-index", "--force-remove", "src/db/schema.ts");
  const marker = "deployment-compatibility.txt";
  writeFileSync(path.join(root, marker), "next contract");
  git("add", marker);
  assert.equal(firstIncompatibleChange(diff()), marker);
  git("update-index", "--force-remove", marker);
  assert.equal(firstIncompatibleChange(diff()), marker);
});

test("fails closed on malformed records and unsupported status or file modes", () => {
  const filename = "src/services/combat/training.ts";
  const valid = `:100644 100644 aaaa bbbb M\0${filename}\0`;
  assert.equal(firstIncompatibleChange(valid), undefined);
  for (const invalid of [
    valid.slice(0, -1),
    valid + ":100644 100644 aaaa bbbb M\0",
    valid.replace(" M\0", " R100\0"),
    valid.replace(" M\0", " A\0"),
    valid.replace(" M\0", " M\n\0"),
    valid.replace("100644", "160000"),
    valid.replace(filename, "src/services/../../training.ts"),
  ]) {
    assert.notEqual(firstIncompatibleChange(invalid), undefined);
  }
});

test(
  "the installed lock rejects a concurrent process and can be taken after release",
  {
    skip: process.platform !== "linux",
  },
  async (t) => {
    const root = mkdtempSync(path.join(os.tmpdir(), "drevan-deploy-lock-"));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const unit = readFileSync(
      path.join(__dirname, "../scripts/deployment/drevan-deploy@.service"),
      "utf8",
    );
    const lock = path.join(root, "deploy.lock");
    const args = unit
      .match(/^ExecStart=\/usr\/bin\/flock (.+?) \/var\/lib\//mu)?.[1]
      .split(" ");
    assert.ok(args);
    const holder = spawn("flock", [
      ...args,
      lock,
      "sh",
      "-c",
      "echo locked; read -r input",
    ]);
    t.after(() => holder.kill());
    const stdout = createInterface({ input: holder.stdout });
    assert.deepEqual(await once(stdout, "line"), ["locked"]);
    assert.equal(spawnSync("flock", [...args, lock, "true"]).status, 75);
    const exited = once(holder, "exit");
    holder.stdin.end("release\n");
    assert.deepEqual(await exited, [0, null]);
    assert.equal(spawnSync("flock", [...args, lock, "true"]).status, 0);
  },
);

test("isolated build checks the runtime and stops at the first failed Yarn command", (t) => {
  const root = mkdtempSync(path.join(os.tmpdir(), "drevan-builder-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const source = path.join(root, "source");
  const tools = path.join(root, "bin");
  const staging = path.join(root, "build");
  const bundle = path.join(root, "candidate.bundle");
  for (const folder of [source, tools, staging]) mkdirSync(folder);

  const env = fixtureGitEnvironment();
  const git = (...args: string[]) =>
    execFileSync(
      "git",
      [
        "-C",
        source,
        "-c",
        "core.hooksPath=/dev/null",
        "-c",
        "commit.gpgSign=false",
        "-c",
        "user.name=Fixture",
        "-c",
        "user.email=fixture@example.com",
        ...args,
      ],
      { encoding: "utf8", env },
    ).trim();
  git("init", "--quiet");
  assert.equal(
    git("rev-parse", "--absolute-git-dir"),
    realpathSync(path.join(source, ".git")),
  );
  writeFileSync(path.join(source, ".nvmrc"), process.versions.node + "\n");
  writeFileSync(
    path.join(source, "package.json"),
    '{"packageManager":"yarn@4.18.1"}\n',
  );
  git("add", ".");
  git("commit", "--quiet", "-m", "candidate");
  git("update-ref", "refs/remotes/origin/main", "HEAD");
  git("bundle", "create", bundle, "refs/remotes/origin/main");

  const candidate = git("rev-parse", "HEAD");
  assert.equal(
    git("bundle", "list-heads", bundle),
    `${candidate} refs/remotes/origin/main`,
  );

  const trace = path.join(root, "yarn-trace");
  writeFileSync(
    path.join(tools, "yarn"),
    [
      "#!/bin/bash",
      'if [[ "$1" = "--version" ]]; then echo "$FIXTURE_YARN_VERSION"; exit; fi',
      'printf "%s\n" "$*" >> "$FIXTURE_YARN_TRACE"',
      '[[ "$1" != "$FIXTURE_YARN_FAILURE" ]]',
      "",
    ].join("\n"),
    { mode: 0o700 },
  );
  const script = path.join(__dirname, "../scripts/deployment/build.sh");
  for (const [yarnVersion, failure, commands] of [
    ["0.0.0", "", ""],
    ["4.18.1", "install", "install --immutable\n"],
    ["4.18.1", "build", "install --immutable\nbuild\n"],
    ["4.18.1", "", "install --immutable\nbuild\n"],
  ]) {
    writeFileSync(trace, "");
    const result = spawnSync("/bin/bash", [script, bundle], {
      cwd: staging,
      env: {
        ...env,
        PATH: [tools, path.dirname(process.execPath), process.env.PATH].join(
          path.delimiter,
        ),
        FIXTURE_YARN_VERSION: yarnVersion,
        FIXTURE_YARN_TRACE: trace,
        FIXTURE_YARN_FAILURE: failure,
      },
      encoding: "utf8",
    });
    assert.equal(
      result.status,
      yarnVersion === "4.18.1" && !failure ? 0 : 1,
      result.stderr,
    );
    assert.equal(readFileSync(trace, "utf8"), commands);
    const checkout = path.join(staging, "candidate");
    assert.equal(
      git("-C", checkout, "rev-parse", "--absolute-git-dir"),
      realpathSync(path.join(checkout, ".git")),
    );
    assert.equal(git("-C", checkout, "rev-parse", "HEAD"), candidate);
  }
});

test("build identity must match the candidate manifest and SHA", (t) => {
  const root = mkdtempSync(path.join(os.tmpdir(), "drevan-build-identity-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(path.join(root, "dist"));
  writeFileSync(
    path.join(root, "package.json"),
    JSON.stringify({ version: newRelease.version }),
  );
  writeFileSync(path.join(root, "dist/app.js"), "");
  const identity = path.join(root, "dist/build-identity.json");
  writeFileSync(
    identity,
    JSON.stringify({ version: newRelease.version, commit: oldRelease.sha }),
  );
  assert.throws(() => inspectBuild(root, newRelease.sha), /identity/);
  writeFileSync(
    identity,
    JSON.stringify({ version: "0.0.0", commit: newRelease.sha }),
  );
  assert.throws(() => inspectBuild(root, newRelease.sha), /identity/);
  writeFileSync(
    identity,
    JSON.stringify({ version: newRelease.version, commit: newRelease.sha }),
  );
  assert.deepEqual(inspectBuild(root, newRelease.sha), {
    ...newRelease,
    directory: root,
  });
});
