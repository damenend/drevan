import { spawnSync } from "node:child_process";
import {
  closeSync,
  existsSync,
  fsyncSync,
  lstatSync,
  mkdtempSync,
  openSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  statfsSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { setTimeout as delay } from "node:timers/promises";

const shaPattern = /^[a-f0-9]{40}$/u;
const liveRoot = "/srv/drevan";
const state = "/var/lib/drevan-deploy";
const enabled = "/etc/drevan/automation-enabled";
const pending = path.join(state, "private", "interrupted");
const buildRoot = "/var/lib/drevan-build/candidate";
const mainRef = "refs/remotes/origin/main";
const persistenceMarker = "deployment-compatibility.txt";

const protectedPaths = [
  /^(?:\.github|\.yarn|drizzle|scripts|src\/(?:config|db|middleware|types))\//u,
  /^(?:\.env(?:\..+)?|\.nvmrc|\.yarnrc\.yml|package\.json|yarn\.lock|drizzle\.config\.ts|tsconfig(?:\.[\w-]+)?\.json)$/u,
  /^src\/(?:app\.ts|client\/tsconfig\.json|routes\/(?:auth\.tsx|index\.ts|game\/(?:admin|index)\.tsx))$/u,
  // Catalog keys, seed reconciliation, and stored identifiers outside src/db.
  // Check both layouts so removing a former protected path is also controlled.
  /^src\/services\/(?:inventory\/equipment|fishing\/legacy|ruins\/(?:discoveries|loot|map|summary))\.ts$/u,
  /^src\/(?:services\/(?:equipment|fishing|ruins-discoveries|ruins-loot|ruins-map|ruins-summary)|utils\/game-date)\.ts$/u,
  /\.d\.ts$/u,
];
const eligiblePaths = [
  /^(?:docs\/.+|README|CHANGELOG)\.md$/u,
  /^src\/(?:client|presentation|services|utils)\/.+\.ts$/u,
  /^src\/(?:views|routes\/game)\/.+\.tsx?$/u,
  /^src\/scss\/.+\.scss$/u,
  /^public\/(?:css\/.+\.css(?:\.map)?|images\/.+\.(?:avif|gif|ico|jpe?g|png|webp))$/u,
  /^tests\/[^/]+\.test\.ts$/u,
];

export function validateRequest(args) {
  if (args.length !== 1 || args[0].length !== 40 || !shaPattern.test(args[0])) {
    throw new Error("Expected exactly one lowercase, full commit SHA.");
  }
  return args[0];
}

/** Checks the installed policy against the complete active-to-candidate Git diff. */
export function firstIncompatibleChange(rawDiff) {
  if (!rawDiff) return undefined;
  if (!rawDiff.endsWith("\0")) return "(invalid diff)";
  const fields = rawDiff.slice(0, -1).split("\0");
  if (fields.length % 2 !== 0) return "(invalid diff)";
  for (let index = 0; index < fields.length; index += 2) {
    const [metadata, filename] = fields.slice(index, index + 2);
    // Permit only regular file additions, deletions and modifications.
    if (
      /[\r\n]/u.test(metadata) ||
      !/^:(?:000000 100644 [0-9a-f]+ [0-9a-f]+ A|100644 000000 [0-9a-f]+ [0-9a-f]+ D|100644 100644 [0-9a-f]+ [0-9a-f]+ M)$/u.test(
        metadata,
      ) ||
      /[^\w./-]/u.test(filename) ||
      filename.split("/").some((part) => !part || part === "." || part === "..")
    ) {
      return filename || "(invalid diff)";
    }
    if (
      filename === persistenceMarker ||
      protectedPaths.some((pattern) => pattern.test(filename)) ||
      !eligiblePaths.some((pattern) => pattern.test(filename))
    ) {
      return filename;
    }
  }
}

/** The lock encloses this routine, including the recovery attempt. */
export async function deploy(args, ops) {
  const sha = validateRequest(args);
  ops.checkReady();
  ops.requireTip(sha);
  const active = ops.activeRelease();
  await ops.verifyRunning(active);
  if (active.sha === sha) {
    ops.log(`Already active ${sha}; HTTP 200 and running identity verified.`);
    return;
  }

  ops.requireCompatible(active.sha, sha);
  const previous = ops.previousRelease();
  const next = ops.prepare(sha);
  ops.log(`Prepared ${next.sha}; active release ${active.sha}.`);
  ops.requireTip(sha);
  ops.checkEnabled();
  ops.beginMaintenance(active.sha, next.sha, previous);
  let switching = false;

  try {
    ops.stop();
    ops.backup(active.sha);
    ops.requireTip(sha);
    ops.checkEnabled();
    switching = true;
    ops.switchLink(active.directory, "previous");
    ops.switchLink(next.directory, "current");
    ops.restart();
    await ops.verifyRunning(next);
    ops.endMaintenance();
    ops.log(
      `Deployed ${next.sha}; previous ${active.sha}; HTTP 200 and running identity verified.`,
    );
  } catch (failure) {
    ops.log(`Deployment failed: ${failure.message}`);
    try {
      // The reviewed candidate can leave writes that the prior release must read.
      if (switching) ops.switchLink(active.directory, "current");
      ops.restart();
      await ops.verifyRunning(active);
      if (switching) ops.switchLink(previous, "previous");
      ops.endMaintenance();
      ops.log(`Compatible rollback verified for ${active.sha}; HTTP 200.`);
    } catch (rollbackFailure) {
      ops.log(`Rollback could not be verified: ${rollbackFailure.message}`);
      throw new Error(
        "Maintenance hold remains. Inspect the Droplet before retrying.",
      );
    }
    throw new Error("Deployment failed. The prior release is running.");
  }
}

function command(label, binary, args, options = {}) {
  const result = spawnSync(binary, args, {
    encoding: "utf8",
    timeout: 30_000,
    maxBuffer: 16 * 1024 * 1024,
    ...options,
  });
  if (result.status !== 0) throw new Error(label);
  return result.stdout;
}

function git(label, directory, ...args) {
  return command(
    label,
    "/usr/bin/git",
    [
      "-C",
      directory,
      "-c",
      `safe.directory=${directory}`,
      "-c",
      "core.hooksPath=/dev/null",
      ...args,
    ],
    { timeout: 120_000, env: { ...process.env, GIT_OPTIONAL_LOCKS: "0" } },
  );
}

function systemctl(action, unit) {
  command(
    `systemctl ${action} ${unit} failed. Check its journal.`,
    "/usr/bin/sudo",
    ["-n", "/usr/bin/systemctl", action, unit],
    { timeout: unit === "drevan-build.service" ? 31 * 60_000 : 120_000 },
  );
}

function syncDirectory(directory) {
  const fd = openSync(directory, "r");
  try {
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
}

export function inspectBuild(directory, sha) {
  try {
    const loadJson = (file) =>
      JSON.parse(readFileSync(path.join(directory, file), "utf8"));
    const identity = loadJson("dist/build-identity.json");
    const { version } = loadJson("package.json");
    if (
      identity.commit === sha &&
      identity.version === version &&
      typeof version === "string" &&
      /^[0-9A-Za-z.+-]+$/u.test(version) &&
      statSync(path.join(directory, "dist/app.js")).isFile()
    ) {
      return { directory, sha, version };
    }
  } catch {
    // Missing output, invalid JSON or an unreadable artifact all fail closed.
  }
  throw new Error("Build identity or compiled application mismatch.");
}

/** An inactive worktree's ignored build output cannot establish its provenance. */
export function requireUnusedCandidate(directory) {
  if (lstatSync(directory, { throwIfNoEntry: false })) {
    throw new Error(
      "Candidate release path already exists. Review it under the deployment lock before retrying.",
    );
  }
}

function checkCapacity() {
  const gib = 1024 ** 3;
  for (const directory of [liveRoot, state, path.dirname(buildRoot)]) {
    const { bsize, bavail, ffree } = statfsSync(directory);
    if (bsize * bavail < 8 * gib || ffree < 50_000) {
      throw new Error(
        `Need 8 GiB free and 50,000 free inodes on the filesystem for ${directory}.`,
      );
    }
  }
  const meminfo = readFileSync("/proc/meminfo", "utf8");
  const kib = (field) =>
    Number(
      meminfo.match(new RegExp(`^${field}:\\s+(\\d+) kB$`, "m"))?.[1] ?? 0,
    );
  const available = kib("MemAvailable");
  if (available < 640 * 1024 || available + kib("SwapFree") < 3 * 1024 ** 2) {
    throw new Error(
      "Need 640 MiB available RAM and 3 GiB combined available RAM and free swap.",
    );
  }
}

function checkBackupConfig() {
  const repo = process.env.RESTIC_REPOSITORY ?? "";
  if (
    !repo.startsWith("rest:https://") ||
    process.env.RESTIC_PASSWORD_FILE !==
      path.join(state, "private", "restic-password") ||
    !statSync(process.env.RESTIC_PASSWORD_FILE, {
      throwIfNoEntry: false,
    })?.isFile()
  ) {
    throw new Error(
      "Configure the off-server HTTPS restic repository and password file.",
    );
  }
}

function restic(label, ...args) {
  return command(label, "/usr/bin/restic", args, { timeout: 4 * 60_000 });
}

function createBackup(previousSha) {
  const backupRoot = path.join(liveRoot, "backups");
  const captured = Date.now();
  const timestamp =
    new Date().toISOString().replace(/[-:]/gu, "").slice(0, 15) + "Z";
  const backup = mkdtempSync(path.join(backupRoot, timestamp + "-"));
  const scratch = mkdtempSync(path.join(state, "private", "verify-"));
  try {
    const archive = path.join(scratch, "pair.tar");
    const fd = openSync(archive, "wx", 0o600);
    try {
      command(
        "Could not snapshot both stopped SQLite databases.",
        "/usr/bin/sudo",
        ["-n", "-u", "drevan", "/usr/local/libexec/drevan-snapshot"],
        { stdio: ["ignore", fd, "pipe"], timeout: 120_000 },
      );
    } finally {
      closeSync(fd);
    }
    command("Could not unpack the SQLite backups.", "/usr/bin/tar", [
      "-xf",
      archive,
      "-C",
      backup,
      "game.sqlite",
      "sessions.sqlite",
    ]);
    for (const db of ["game.sqlite", "sessions.sqlite"]) {
      const file = path.join(backup, db);
      const result = command(
        "SQLite backup integrity check failed.",
        "/usr/bin/sqlite3",
        ["-readonly", "-bail", file, "PRAGMA integrity_check;"],
        { timeout: 120_000 },
      );
      if (result.trim() !== "ok")
        throw new Error("SQLite backup integrity check failed.");
    }
    writeFileSync(path.join(backup, "release.txt"), previousSha + "\n", {
      mode: 0o600,
      flush: true,
    });
    const output = restic(
      "Off-server backup upload failed.",
      "backup",
      "--json",
      "--tag",
      "drevan-pair",
      "--",
      backup,
    );
    const uploaded = Date.now();
    const summary = output
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line))
      .find((entry) => entry.message_type === "summary");
    const id = summary?.snapshot_id;
    if (typeof id !== "string" || !/^[a-f0-9]{64}$/u.test(id)) {
      throw new Error("Off-server backup did not report a snapshot ID.");
    }
    const restored = path.join(scratch, "restore");
    restic(
      "Off-server read-back failed.",
      "restore",
      "--verify",
      "--target",
      restored,
      id,
    );
    for (const file of ["game.sqlite", "sessions.sqlite", "release.txt"]) {
      command(
        "Off-server read-back differed from the local backup.",
        "/usr/bin/cmp",
        ["-s", path.join(backup, file), path.join(restored, backup, file)],
      );
    }
    writeFileSync(path.join(backup, "snapshot.txt"), id + "\n", {
      mode: 0o600,
      flush: true,
    });
    // Keep the standalone helper self-contained for routine installations.
    const last = path.join(state, "private", "last-pair.json");
    const temp = last + "." + path.basename(backup);
    writeFileSync(
      temp,
      JSON.stringify({
        id,
        kind: "pair",
        release: previousSha,
        captured,
        uploaded,
        checked: Date.now(),
        verified: true,
      }),
      { mode: 0o600, flag: "wx", flush: true },
    );
    renameSync(temp, last);
    syncDirectory(path.dirname(last));
    log(
      `Verified paired backup ${path.basename(backup)}; off-server snapshot ${id}.`,
    );
    return { name: path.basename(backup), snapshot: id, release: previousSha };
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

function log(message) {
  console.log(`${new Date().toISOString()} ${message}`);
}

function checkEnabled() {
  if (!existsSync(enabled))
    throw new Error("Alpha automation is disabled on the Droplet.");
}

export function productionOperations() {
  const repo = path.join(liveRoot, "repo");
  const releaseDirectory = (sha) => path.join(liveRoot, "releases", sha);
  return {
    log,
    checkEnabled,
    checkReady(controlled = false) {
      if (!controlled) checkEnabled();
      if (
        existsSync(pending) ||
        (process.env.DREVAN_CONTROL_GATE === "required" &&
          readFileSync(path.join(state, "access", "gate"), "utf8") !== "open\n")
      ) {
        throw new Error(
          "Maintenance hold exists. Inspect the active release before retrying.",
        );
      }
      checkCapacity();
      checkBackupConfig();
      restic("Off-server backup repository is unavailable.", "cat", "config");
    },
    requireTip(sha) {
      git(
        "Fetching protected main failed.",
        repo,
        "fetch",
        "--no-tags",
        "origin",
        `refs/heads/main:${mainRef}`,
      );
      const tip = git(
        "Cannot resolve protected main.",
        repo,
        "rev-parse",
        "--verify",
        `${mainRef}^{commit}`,
      ).trim();
      if (tip !== sha)
        throw new Error(`Superseded candidate ${sha}; main is ${tip}.`);
    },
    activeRelease() {
      const directory = realpathSync(path.join(liveRoot, "current"));
      const sha = path.basename(directory);
      if (!shaPattern.test(sha) || directory !== releaseDirectory(sha)) {
        throw new Error("Current does not point to a SHA-named release.");
      }
      if (
        git(
          "Cannot inspect the active worktree.",
          directory,
          "rev-parse",
          "HEAD",
        ).trim() !== sha ||
        git(
          "Cannot check the active worktree.",
          directory,
          "status",
          "--porcelain",
        )
      ) {
        throw new Error(
          "Active worktree is dirty or does not match its release SHA.",
        );
      }
      return inspectBuild(directory, sha);
    },
    previousRelease() {
      const link = path.join(liveRoot, "previous");
      if (!lstatSync(link, { throwIfNoEntry: false })) return undefined;
      const directory = realpathSync(link);
      if (
        !lstatSync(link).isSymbolicLink() ||
        !shaPattern.test(path.basename(directory)) ||
        directory !== releaseDirectory(path.basename(directory))
      ) {
        throw new Error("Previous does not point to a SHA-named release.");
      }
      return directory;
    },
    requireCompatible(oldSha, newSha) {
      git(
        "Active release is not an ancestor of main.",
        repo,
        "merge-base",
        "--is-ancestor",
        oldSha,
        newSha,
      );
      const diff = git(
        "Cannot check persistence compatibility.",
        repo,
        "diff",
        "--raw",
        "-z",
        "--no-renames",
        "--no-ext-diff",
        "--ignore-submodules=none",
        oldSha,
        newSha,
        "--",
      );
      const blocked = firstIncompatibleChange(diff);
      if (blocked !== undefined) {
        const reason =
          blocked === persistenceMarker
            ? `Persistence contract marker changed (${persistenceMarker}).`
            : `Path or diff outside the automation policy: ${JSON.stringify(blocked)}.`;
        throw new Error(
          `Manual compatibility review required. ${reason} See docs/development/deployment-updates.md for controlled updates and docs/development/deployment-automation.md for helper changes.`,
        );
      }
    },
    checkCandidate({ directory, sha }) {
      if (
        git(
          "Cannot verify candidate revision.",
          directory,
          "rev-parse",
          "HEAD",
        ).trim() !== sha ||
        git(
          "Cannot check candidate source.",
          directory,
          "status",
          "--porcelain",
          "--untracked-files=all",
        )
      ) {
        throw new Error("Candidate worktree changed.");
      }
    },
    ancestor(from, to) {
      git(
        "Forward history required.",
        repo,
        "merge-base",
        "--is-ancestor",
        from,
        to,
      );
    },
    discard({ directory }) {
      git(
        "Cannot remove temporary worktree.",
        repo,
        "worktree",
        "remove",
        "--force",
        directory,
      );
    },
    prepare(sha, trialId) {
      const directory = trialId
        ? path.join(liveRoot, "trials", trialId)
        : releaseDirectory(sha);
      requireUnusedCandidate(directory);
      const requiredNode = git(
        "Cannot read the candidate Node pin.",
        repo,
        "show",
        `${sha}:.nvmrc`,
      ).trim();
      if (process.version !== `v${requiredNode}`) {
        throw new Error("Node runtime does not match the candidate pin.");
      }
      const bundle = path.join(state, "staging", "candidate.bundle");
      rmSync(bundle, { force: true });
      try {
        git(
          "Could not stage the approved source.",
          repo,
          "bundle",
          "create",
          bundle,
          mainRef,
        );
        systemctl("start", "drevan-build.service");
        inspectBuild(buildRoot, sha);
      } finally {
        rmSync(bundle, { force: true });
      }

      git(
        "Could not create a detached candidate worktree.",
        repo,
        "worktree",
        "add",
        "--detach",
        directory,
        sha,
      );
      try {
        command(
          "Could not copy compiled output and dependencies.",
          "/usr/bin/cp",
          [
            "-R",
            "-P",
            "--preserve=mode,timestamps,links",
            ...["dist", "node_modules", "public"].map((file) =>
              path.join(buildRoot, file),
            ),
            directory,
          ],
          { timeout: 120_000 },
        );
        if (
          git(
            "Cannot check candidate worktree.",
            directory,
            "status",
            "--porcelain",
          )
        ) {
          throw new Error("Candidate build changed tracked files.");
        }
        return inspectBuild(directory, sha);
      } catch (error) {
        git(
          "Could not remove the failed candidate worktree.",
          repo,
          "worktree",
          "remove",
          "--force",
          directory,
        );
        throw error;
      }
    },
    beginMaintenance(oldSha, newSha, previous) {
      writeFileSync(pending, `${oldSha} ${newSha} ${previous ?? "-"}\n`, {
        mode: 0o600,
        flag: "wx",
        flush: true,
      });
      syncDirectory(path.dirname(pending));
    },
    endMaintenance() {
      rmSync(pending);
      syncDirectory(path.dirname(pending));
    },
    stop() {
      systemctl("stop", "drevan.service");
    },
    backup: createBackup,
    switchLink(directory, name) {
      if (directory === undefined && name === "previous") {
        rmSync(path.join(liveRoot, name), { force: true });
        syncDirectory(liveRoot);
        return;
      }
      const scratch = mkdtempSync(path.join(liveRoot, ".release-link-"));
      try {
        const link = path.join(scratch, "link");
        symlinkSync(directory, link);
        renameSync(link, path.join(liveRoot, name));
        syncDirectory(liveRoot);
      } finally {
        rmSync(scratch, { recursive: true, force: true });
      }
    },
    restart() {
      systemctl("restart", "drevan.service");
    },
    runningIdentity() {
      return command(
        "Running build identity unavailable.",
        "/usr/bin/sudo",
        ["-n", "/usr/local/libexec/drevan-running-build"],
        { timeout: 3000 },
      ).trim();
    },
    async verifyRunning({ version, sha }, probe) {
      const identity = () => this.runningIdentity();
      for (let attempt = 0; attempt < 12; attempt++) {
        try {
          const before = identity();
          if (before.slice(33) === `Drevan ${version} (commit ${sha})`) {
            const response = await fetch("http://127.0.0.1:3000/", {
              redirect: "manual",
              headers: probe ? { "x-drevan-probe": probe } : {},
              signal: AbortSignal.timeout(2000),
            });
            await response.body?.cancel();
            if (
              response.status === 200 &&
              (!probe || response.headers.get("x-drevan-verified") === probe) &&
              identity() === before
            )
              return before;
          }
        } catch {
          // The previous systemd process or the new listener may still be settling.
        }
        if (attempt < 11) await delay(2000);
      }
      throw new Error(
        `HTTP 200 and current systemd invocation for ${sha} could not be verified.`,
      );
    },
  };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  void deploy(process.argv.slice(2), productionOperations()).catch((error) => {
    log(error.message);
    process.exitCode = 1;
  });
}
