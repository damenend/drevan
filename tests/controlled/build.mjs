// On-demand only. All refs, dependency installs and builds belong to a fresh repository.
import { execFileSync } from "node:child_process";
import { mkdtempSync, realpathSync, mkdirSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import { inspectBuild } from "../../scripts/deployment/deploy.mjs";

export function builds() {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "pair-")));
  const repo = join(root, "repo");
  mkdirSync(repo);
  const env = {
    PATH: process.env.PATH,
    HOME: root,
    TMPDIR: root,
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_CEILING_DIRECTORIES: root,
    GIT_ALLOW_PROTOCOL: "file",
    COREPACK_HOME:
      process.env.COREPACK_HOME || join(homedir(), ".cache/node/corepack"),
    COREPACK_ENABLE_NETWORK: "0",
    YARN_GLOBAL_FOLDER: join(homedir(), ".yarn/berry"),
    YARN_ENABLE_NETWORK: "0",
    YARN_ENABLE_TELEMETRY: "0",
    DOTENV_CONFIG_PATH: "/dev/null",
    DATABASE_URL: join(root, "unused.sqlite"),
    SESSION_DB_PATH: join(root, "unused-sessions.sqlite"),
  };
  const git = (...args) =>
    execFileSync("git", args, { cwd: repo, env, encoding: "utf8" }).trim();
  const main = "065876f5f53749f3a32b627709389937bf4605f7",
    epic = "b9704df4ee52029f02144a7b96a35763b1914f42";
  git("init", "-q");
  git("fetch", "--quiet", "--no-tags", "--depth=2", process.cwd(), main, epic);
  const prior = git("rev-parse", epic + "^");
  // A separate fixture child of historical main, with the exact epic source tree.
  const forward = (tree) =>
    git(
      "-c",
      "user.name=Fixture",
      "-c",
      "user.email=pair@example.test",
      "commit-tree",
      tree,
      "-p",
      main,
      "-m",
      "Disposable forward comparison",
    );
  function build(sha) {
    const directory = join(root, sha);
    git("worktree", "add", "--quiet", "--detach", directory, sha);
    for (const args of [["install", "--immutable"], ["build"]]) {
      execFileSync("yarn", args, { cwd: directory, env, timeout: 180000 });
    }
    assert.equal(git("-C", directory, "status", "--porcelain"), "");
    console.log("Compiled", sha);
    return inspectBuild(directory, sha);
  }
  return {
    root,
    env,
    git,
    main: build(main),
    epic: build(epic),
    prior: build(prior),
    child: build(forward(git("rev-parse", epic + "^{tree}"))),
    faulty(sql) {
      const path = "drizzle/0031_commerce_orders.sql";
      git("read-tree", epic);
      const input =
        git("show", epic + ":" + path) +
        "\n--> statement-breakpoint\n" +
        sql +
        "\n";
      const oid = execFileSync("git", ["hash-object", "-w", "--stdin"], {
        input,
        env,
        cwd: repo,
        encoding: "utf8",
      }).trim();
      git("update-index", "--cacheinfo", "100644," + oid + "," + path);
      return build(forward(git("write-tree")));
    },
  };
}
