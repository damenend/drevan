import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { keepExisting } from "../../scripts/install-hooks.mjs";

// Model a Git without "hook list". Never install hooks or commit from the suite.
function fixture(directory, key, worktrees = 1) {
  return (...args) => {
    switch (args[0]) {
      case "config":
        assert.deepEqual(args.slice(1, 3), ["--name-only", "--get-regexp"]);
        if (key && new RegExp(args[3]).test(key)) return key;
        throw Object.assign(new Error("no match"), { status: 1 });
      case "worktree":
        return "worktree /fixture\n".repeat(worktrees);
      case "rev-parse":
        assert.deepEqual(args.slice(1), ["--git-path", "hooks"]);
        return directory;
      default:
        assert.fail("Unexpected Git operation");
    }
  };
}

test("respect configured hooks and shared worktrees without assuming delegation", () => {
  for (const key of [
    "hook.scanner.event",
    "hook.custom.command",
    "core.hookspath",
  ]) {
    assert.equal(keepExisting(fixture(null, key)), true);
  }
  assert.equal(keepExisting(fixture(null, null, 2)), true);
  assert.throws(
    () =>
      keepExisting(() => {
        throw new Error("unreadable configuration");
      }),
    /unreadable/,
  );
});

test("only an unused hooks directory permits setup", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "hook-check-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const run = fixture(dir);
  assert.equal(keepExisting(run), false);
  writeFileSync(join(dir, "pre-commit.sample"), "sample");
  assert.equal(keepExisting(run), false);
  writeFileSync(join(dir, "pre-push"), "custom");
  assert.equal(keepExisting(run), true);
});
