import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test, type TestContext } from "node:test";
import { pathToFileURL } from "node:url";

const planner = resolve("scripts/deployment/plan.mjs");
const zero = "0".repeat(40),
  id = "a".repeat(40);
const add = (path: string, mode = "100644") =>
  `:000000 ${mode} ${zero} ${id} A\0${path}\0`;

test("proposal narrows only regular audit images, preserving the standalone baseline", async (t) => {
  const { assess } = await import("../scripts/deployment/plan.mjs");
  const root = mkdtempSync(join(tmpdir(), "plan-helper-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const installed = join(root, "drevan-deploy.mjs");
  copyFileSync(resolve("scripts/deployment/deploy.mjs"), installed);
  const { firstIncompatibleChange } = (await import(
    pathToFileURL(installed).href
  )) as typeof import("../scripts/deployment/deploy.mjs");
  for (const path of ["docs/audits/a.png", "docs/audits/trip/after-320.jpg"]) {
    const raw = add("README.md") + add(path);
    assert.equal(firstIncompatibleChange(raw), path);
    const plan = assess(Buffer.from(raw));
    assert.equal(plan.first, path);
    assert.equal(plan.restricted, 1);
    assert.equal(plan.proposed, 0);
  }
  const pic = "docs/audits/a.png";
  for (const raw of [
    ...[
      "docs/audits-other/a.png",
      "docs/audits/a.jpeg",
      "docs/audits/a.PNG",
      "docs/audits/a.png.js",
      "docs/audits/../a.png",
      "docs/audits//a.png",
      "docs/audits/.png",
      "docs/audits/a\n.png",
      "docs/a.png",
    ].map((p) => add(p)),
    ...["100755", "120000", "160000", "100600"].map((mode) => add(pic, mode)),
    `:100755 100644 ${id} ${id} M\0${pic}\0`,
    `:100644 000000 ${id} ${zero} D\0src/services/equipment.ts\0`,
  ]) {
    assert.ok(firstIncompatibleChange(raw));
    assert.equal(assess(Buffer.from(raw)).proposed, 1);
  }
  for (const raw of [
    "broken",
    add(pic).slice(0, -1),
    add(pic) + "x\0",
    add(pic) + add(pic),
    add(""),
    add(pic).replace(" A", " R"),
    add(pic).replace(zero, id),
    `:100644 100644 ${id} ${id} M\0${pic}\0`,
  ]) {
    assert.throws(() => assess(Buffer.from(raw)), /incomplete/);
  }
});

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), "deployment-plan-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const cwd = join(root, "repo");
  mkdirSync(cwd);
  const env = {
    PATH: process.env.PATH,
    HOME: root,
    TMPDIR: root,
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_CEILING_DIRECTORIES: root,
    GIT_ALLOW_PROTOCOL: "file",
  };
  const git = (...args: string[]) =>
    execFileSync(
      "git",
      [
        "-c",
        "core.hooksPath=/dev/null",
        "-c",
        "user.email=test@example.test",
        "-c",
        "user.name=Fixture",
        ...args,
      ],
      { cwd, env, encoding: "utf8" },
    ).trimEnd();
  git("init", "-q", "-b", "fixture");
  function write(path: string, contents = "fixture-secret") {
    const file = join(cwd, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, contents);
  }
  function commit() {
    git("add", "-A");
    git("commit", "-qm", "fixture", "--allow-empty");
    return git("rev-parse", "HEAD");
  }
  function run(args: string[], dir = cwd, success = true) {
    const result = spawnSync(process.execPath, [planner, ...args], {
      cwd: dir,
      env: {
        ...env,
        GIT_INDEX_FILE: join(root, "unused"),
        GIT_DIR: join(root, "absent"),
        GIT_WORK_TREE: root,
        GIT_EXTERNAL_DIFF: "false",
      },
      encoding: "utf8",
    });
    assert.equal(result.status, success ? 0 : 1, result.stderr);
    assert.doesNotMatch(
      result.stdout + result.stderr,
      /fixture-secret|fatal:|stack trace/u,
    );
    assert.ok(!result.stdout.includes("\x1b"));
    if (!success) {
      assert.equal(result.stdout, "");
      assert.match(result.stderr, /ASSESSMENT FAILED/);
    }
    return result.stdout + result.stderr;
  }
  const plan = (from: string, to: string, dir = cwd) =>
    run(["--from", from, "--to", to], dir);
  return { root, cwd, git, write, commit, run, plan };
}

test("CLI rejects invalid inputs and missing evidence without defaulting to HEAD", (t) => {
  const { git, write, commit, run, cwd } = fixture(t);
  write("README.md");
  const from = commit();
  const args = ["--from", from, "--to", from];
  for (const bad of [
    [],
    args.slice(0, 3),
    [...args, "--help"],
    ["--x", from, "--to", from],
    ["--to", from, "--to", from],
    ...[
      "HEAD",
      from.slice(0, 7),
      id.toUpperCase(),
      zero,
      "fixture-secret",
      git("rev-parse", "HEAD:README.md"),
      git("rev-parse", "HEAD^{tree}"),
    ].map((v) => ["--from", from, "--to", v]),
  ])
    run(bad, cwd, false);
  const child = commit();
  write(".git/shallow", child + "\n");
  assert.match(run(["--from", from, "--to", child], cwd, false), /shallow/);
  git("config", "remote.origin.promisor", "true");
  assert.match(run(args, cwd, false), /Partial/);
});

test("two endpoints retain all restrictions, ordered migrations and separate infrastructure review", (t) => {
  const { git, write, commit, plan } = fixture(t);
  write("README.md");
  const base = commit();
  const empty = commit();
  assert.match(plan(base, base), /identical commits, same tree/);
  assert.match(plan(base, empty), /forward .*same tree/);
  write("docs/audits/review/a.png");
  const image = commit();
  const only = plan(base, image);
  assert.match(only, /1 restricted, 0 routine/);
  assert.match(only, /1 audit screenshot would leave 0 restricted/);
  write("drizzle/0000_start.sql");
  write("drizzle/meta/0000_snapshot.json");
  write(
    "drizzle/meta/_journal.json",
    JSON.stringify({
      version: "7",
      dialect: "sqlite",
      entries: [
        { idx: 0, version: "6", breakpoints: true, tag: "0000_start", when: 1 },
      ],
    }),
  );
  const migration = commit();
  const mixed = plan(base, migration);
  assert.match(mixed, /1 audit screenshot would leave 3 restricted/);
  assert.match(mixed, /SQL 1, journal 1, snapshots 1/);
  assert.match(mixed, /journal prefix consistent/);
  write("deployment-compatibility.txt");
  const marker = commit();
  assert.match(plan(migration, marker), /absent -> present \(changed\)/);
  write("deployment-compatibility.txt", "new-marker");
  const transition = plan(marker, commit());
  assert.match(transition, /1 restricted, 0 routine/);
  assert.match(transition, /present -> present \(changed\)/);
  for (const path of [
    ".agents/example",
    "package.json",
    "yarn.lock",
    "tsconfig.analysis.json",
    "scripts/playtest.ts",
    "scripts/deployment/deploy.mjs",
    ".github/workflows/ci.yml",
    "src/db/seed.ts",
    "src/app.ts",
    "src/middleware/auth.ts",
    "src/services/equipment.ts",
  ])
    write(path);
  const protectedTip = commit();
  write("docs/note.md");
  const tip = commit();
  assert.match(plan(protectedTip, tip), /0 restricted, 1 routine/);
  const report = plan(base, tip);
  assert.equal(report, plan(base, tip));
  assert.match(report, /First restriction: .agents\/example/);
  assert.match(
    report,
    /sessions 1, infrastructure 2, catalog 1, startup 1, application 1, build 4, unknown 1/,
  );
  assert.match(report, /Paths: 17 .*16 restricted, 1 routine/);
  assert.ok(
    report.indexOf("SQL migrations") < report.indexOf("Audit screenshots"),
  );
  assert.match(plan(tip, base), /BLOCKED: reversed/);
  git("switch", "-qc", "metadata");
  git("rm", "-q", "drizzle/meta/0000_snapshot.json");
  assert.match(plan(tip, commit()), /HOLD/);
  git("switch", "-q", "fixture");
  git("rm", "-q", "deployment-compatibility.txt", "src/services/equipment.ts");
  write("drizzle/0000_start.sql", "edited");
  const changed = commit();
  const removed = plan(tip, changed);
  assert.match(removed, /present -> absent \(changed\)/);
  assert.match(removed, /D 100644 -> 000000 src\/services\/equipment.ts/);
  assert.match(removed, /HOLD/);
  git("rm", "-q", "drizzle/meta/_journal.json");
  assert.match(plan(changed, commit()), /HOLD/);
  git("switch", "-qc", "side", base);
  write("side");
  assert.match(plan(tip, commit()), /BLOCKED: divergent/);
});

test("read-only linked checkout ignores external diffs and preserves dirty files, refs and index", (t) => {
  const { git, root, write, commit, plan } = fixture(t);
  write("docs/audits/before.jpg");
  write("data.sqlite");
  const base = commit();
  git("mv", "docs/audits/before.jpg", "docs/audits/after.jpg");
  write("docs/audits/line\n\u001b[31m.png");
  git("add", "-A");
  git("update-index", "--add", "--cacheinfo", "160000," + base + ",module");
  git("commit", "-qm", "add submodule");
  const head = git("rev-parse", "HEAD");
  const linked = join(root, "linked");
  git("worktree", "add", "-q", "--detach", linked, head);
  const trap = join(root, "called");
  git("config", "diff.external", 'touch "' + trap + '"');
  git("config", "diff.ignoreSubmodules", "all");
  const dirty = join(linked, "docs/note.md");
  writeFileSync(dirty, "staged");
  git("-C", linked, "add", "docs/note.md");
  writeFileSync(dirty, "dirty");
  const state = () => [
    git("show-ref"),
    git("-C", linked, "rev-parse", "HEAD"),
    git("--no-optional-locks", "-C", linked, "status", "--porcelain", "-uall"),
    readFileSync(
      git("-C", linked, "rev-parse", "--absolute-git-dir") + "/index",
    ),
    readFileSync(dirty),
    readFileSync(join(linked, "data.sqlite")),
  ];
  const before = state();
  const report = plan(base, head, linked);
  assert.match(report, /D 100644 -> 000000 docs\/audits\/before.jpg/);
  assert.match(report, /A 000000 -> 100644 docs\/audits\/after.jpg/);
  assert.match(report, /line\\x0a\\x1b\[31m\.png/);
  assert.match(report, /160000 module/);
  assert.deepEqual(state(), before);
  assert.equal(existsSync(trap), false);
});
