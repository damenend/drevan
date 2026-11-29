import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const { version } = JSON.parse(
  readFileSync(path.join(root, "package.json"), "utf8"),
);

function git(...args) {
  const result = spawnSync("git", args, { cwd: root, encoding: "utf8" });
  return result.status === 0 ? result.stdout.trim() : null;
}

// A dirty tree or source export cannot be identified by a Git commit alone.
const commit =
  git("rev-parse", "--show-prefix") === "" &&
  git("status", "--porcelain") === ""
    ? git("rev-parse", "--verify", "HEAD")
    : null;

writeFileSync(
  path.join(root, "dist/build-identity.json"),
  JSON.stringify({ version, commit }) + "\n",
);
