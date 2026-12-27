import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import husky from "husky";

const git = (...args) =>
  execFileSync("git", args, { encoding: "utf8" }).trimEnd();

// Read keys only. Even Git versions without "hook list" can see settings
// shared with another Git executable that does support configured hooks.
export function keepExisting(run = git) {
  try {
    run("config", "--name-only", "--get-regexp", "^(core\\.hookspath|hook\\.)");
    return true;
  } catch (error) {
    if (error.status !== 1) throw error;
  }

  // Husky writes shared repository config and replaces its generated wrappers.
  if (
    run("worktree", "list", "--porcelain")
      .split("\n")
      .filter((line) => line.startsWith("worktree ")).length !== 1
  )
    return true;
  const directory = run("rev-parse", "--git-path", "hooks");
  return (
    existsSync(directory) &&
    readdirSync(directory).some((name) => !name.endsWith(".sample"))
  );
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  if (keepExisting() || existsSync(".husky/_") || process.env.HUSKY === "0") {
    console.log(
      "No hooks installed or changed. Automatic checks are unverified. Run .husky/pre-commit directly before committing and keep secret scanning enabled.",
    );
  } else {
    const result = husky();
    if (result) throw new Error(result);
    console.log("Installed Husky. Verify automatic checks in your Git client.");
  }
}
