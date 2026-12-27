import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";

test("deployment fixtures preserve a linked worktree's Git state", (t) => {
  const root = realpathSync(
    mkdtempSync(path.join(os.tmpdir(), "drevan-hook-")),
  );
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const parent = path.join(root, "parent");
  const linked = path.join(root, "linked");
  mkdirSync(parent);

  // Keep setup and observation independent of the code being tested, even
  // when this suite is itself running inside a contributor's commit hook.
  const env = {
    PATH: process.env.PATH,
    HOME: root,
    TMPDIR: root,
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_CEILING_DIRECTORIES: root,
    GIT_ALLOW_PROTOCOL: "file",
  };
  const git = (cwd: string, ...args: string[]) =>
    execFileSync("git", args, { cwd, env, encoding: "utf8" }).trimEnd();
  git(parent, "init", "-q", "-b", "parent");
  const common = path.join(parent, ".git");
  assert.equal(git(parent, "rev-parse", "--absolute-git-dir"), common);
  git(
    parent,
    "-c",
    "user.name=Fixture",
    "-c",
    "user.email=fixture@example.com",
    "commit",
    "-qm",
    "sentinel",
    "--allow-empty",
  );
  git(parent, "update-ref", "refs/remotes/origin/main", "HEAD");
  git(parent, "worktree", "add", "-qb", "linked", linked);

  const metadata = path.join(common, "worktrees", "linked");
  for (const cwd of [parent, linked]) {
    const dir = cwd === parent ? common : metadata;
    assert.equal(
      git(
        cwd,
        "rev-parse",
        "--path-format=absolute",
        "--show-toplevel",
        "--git-dir",
        "--git-common-dir",
        "--git-path",
        "index",
      ),
      [cwd, dir, common, path.join(dir, "index")].join("\n"),
    );
    writeFileSync(path.join(cwd, "edit"), "staged");
    git(cwd, "add", "edit");
    writeFileSync(path.join(cwd, "edit"), "unstaged");
    writeFileSync(path.join(cwd, "extra"), "untracked");
  }

  const snapshot = () =>
    [parent, linked].map((cwd) => ({
      branch: git(cwd, "symbolic-ref", "HEAD"),
      head: git(cwd, "rev-parse", "HEAD"),
      refs: git(cwd, "for-each-ref"),
      index: git(cwd, "ls-files", "--stage"),
      staged: git(cwd, "show", ":edit"),
      status: git(cwd, "status", "--porcelain"),
      edit: readFileSync(path.join(cwd, "edit"), "utf8"),
      extra: readFileSync(path.join(cwd, "extra"), "utf8"),
    }));
  const before = snapshot();
  const result = spawnSync(
    process.execPath,
    [
      "--import",
      pathToFileURL(require.resolve("tsx")).href,
      "--test",
      "--test-reporter=tap",
      "--test-name-pattern=^(classifies real Git|isolated build)",
      path.join(__dirname, "deployment.test.ts"),
    ],
    {
      cwd: linked,
      encoding: "utf8",
      env: {
        ...env,
        GIT_DIR: metadata,
        GIT_COMMON_DIR: common,
        GIT_WORK_TREE: linked,
        GIT_INDEX_FILE: path.join(metadata, "index"),
        GIT_OBJECT_DIRECTORY: path.join(common, "objects"),
        GIT_CONFIG_COUNT: "1",
        GIT_CONFIG_KEY_0: "core.worktree",
        GIT_CONFIG_VALUE_0: linked,
      },
    },
  );
  if (result.error) throw result.error;
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /^# pass 2$/m);
  assert.deepEqual(snapshot(), before);
});
