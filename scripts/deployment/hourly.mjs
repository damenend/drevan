import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  closeSync,
  openSync,
  readFileSync,
  writeFileSync,
  rmSync,
  mkdtempSync,
  statfsSync,
  lstatSync,
} from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { productionOperations } from "./deploy.mjs";
import { identifier, replace, requireValid } from "./control.mjs";
import { gate } from "./gate.mjs";
import { hour, verified, readAttempt, integrityPhase } from "./recovery.mjs";

const state = "/var/lib/drevan-deploy/private";
const files = ["game.sqlite", "release.txt", "capture.json"];

export function validateGame(file) {
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    requireValid(
      db.prepare("PRAGMA integrity_check").get().integrity_check === "ok" &&
        !db.prepare("PRAGMA foreign_key_check").get(),
    );
    for (const row of db
      .prepare("SELECT id,gold,exp,hp FROM users")
      .iterate()) {
      requireValid(
        row.id > 0 &&
          [row.gold, row.exp, row.hp].every(
            (n) => Number.isSafeInteger(n) && n >= 0,
          ),
      );
    }
    for (const row of db
      .prepare("SELECT id,user_id,item_id,quantity FROM inventory")
      .iterate())
      requireValid(
        [row.id, row.user_id, row.item_id, row.quantity].every(
          (n) => Number.isSafeInteger(n) && n > 0,
        ),
      );
  } finally {
    db.close();
  }
}

export function archive(dir, restic) {
  const lines = restic("backup", "--json", "--tag", "drevan-game", "--", dir)
    .trim()
    .split("\n");
  const id = JSON.parse(lines.at(-1)).snapshot_id;
  requireValid(identifier.test(id));
  return id;
}
export function readBack(dir, id, dest, restic) {
  requireValid(identifier.test(id));
  restic("restore", "--verify", "--target", dest, id);
  const recovered = join(dest, dir);
  for (const file of files) {
    const other = join(recovered, file);
    requireValid(lstatSync(other).isFile());
    execFileSync("/usr/bin/cmp", ["-s", join(dir, file), other]);
  }
  validateGame(join(recovered, "game.sqlite"));
}

export async function snapshot(root, ops) {
  const path = join(root, "last-game.json");
  const attempt = join(root, "attempt.json");
  const start = Date.now();
  const last = readAttempt(root, start);
  let phase = "guard",
    work,
    point;
  try {
    phase = "capacity";
    ops.capacity();
    phase = "guard";
    const release = await ops.identity();
    requireValid(/^[a-f0-9]{40}$/u.test(release.sha) && release.invocation);
    const previous = lstatSync(path, { throwIfNoEntry: false })
      ? JSON.parse(readFileSync(path, "utf8"))
      : null;
    if (previous)
      requireValid(
        verified(previous, start) &&
          previous.kind === "game" &&
          previous.captured <= start,
      );
    work = mkdtempSync(join(ops.scratch, "hour-"));
    const dir = join(work, "game");
    const game = join(dir, files[0]);
    mkdirSync(dir, { mode: 0o700 });
    phase = "capture";
    const captured = Date.now();
    await ops.capture(game);
    phase = "integrity";
    validateGame(game);
    phase = "expedition";
    requireValid(
      (await ops.checkExpeditions(game, release.sha)) === release.sha,
    );
    const meta = { kind: "game", release: release.sha, captured };
    writeFileSync(join(dir, "release.txt"), release.sha + "\n");
    writeFileSync(join(dir, "capture.json"), JSON.stringify(meta));
    phase = "identity";
    const stable = async () => {
      const now = await ops.identity();
      requireValid(
        release.sha === now.sha && release.invocation === now.invocation,
      );
    };
    await stable();
    phase = "upload";
    const id = archive(dir, ops.restic);
    const uploaded = Date.now();
    phase = "readback";
    readBack(dir, id, join(work, "readback"), ops.restic);
    phase = "identity";
    await stable();
    const checked = Date.now();
    point = {
      ...meta,
      id,
      uploaded,
      checked,
      verified: true,
      gapMs: previous ? captured - previous.captured : null,
      delayMs: captured % hour,
      missedHours: previous
        ? Math.max(
            0,
            Math.floor(captured / hour) -
              Math.floor(previous.captured / hour) -
              1,
          )
        : null,
    };
    requireValid(
      verified(point, checked) &&
        (!last?.incident || captured > last.incident.at),
    );
    phase = "record";
    replace(path, JSON.stringify(point));
    console.log("Verified game recovery point", JSON.stringify(point));
    phase = "verified";
  } catch {
    console.error(
      "Hourly snapshot failed at",
      phase,
      phase === "expedition"
        ? "Check the matching build, 0027 layout and saved visits on an isolated copy."
        : "",
    );
  } finally {
    if (work) rmSync(work, { recursive: true, force: true });
  }
  const event =
    phase === "verified"
      ? { type: "verified", captured: point.captured, at: point.checked }
      : {
          type: integrityPhase(phase)
            ? "integrity"
            : phase === "upload" || phase === "capacity"
              ? "storage"
              : "failed",
          at: Date.now(),
        };

  // A guard/transfer failure cannot settle an earlier integrity incident.
  const incident = integrityPhase(phase)
    ? { phase, at: event.at }
    : phase === "verified"
      ? null
      : (last?.incident ?? null);
  const report = { start, phase, at: event.at, delivery: "pending", incident };
  // A disk-full failure must still reach the independent receiver.
  try {
    replace(attempt, JSON.stringify(report));
  } catch {
    console.error("Could not journal backup attempt");
  }
  try {
    report.delivery = await ops.notify(event);
  } catch {
    report.delivery = "failed";
    console.error("Backup notification delivery failed");
  }
  replace(attempt, JSON.stringify(report));
  requireValid(phase === "verified" && report.delivery !== "failed");
  return point;
}

async function notify(event) {
  const url = process.env.DREVAN_HEARTBEAT;
  if (!url) return "disabled";
  requireValid(
    new URL(url).protocol === "https:" && process.env.DREVAN_HEARTBEAT_TOKEN,
  );
  const result = await fetch(url, {
    method: "POST",
    redirect: "error",
    headers: {
      "content-type": "application/json",
      authorization: "Bearer " + process.env.DREVAN_HEARTBEAT_TOKEN,
    },
    body: JSON.stringify(event),
    signal: AbortSignal.timeout(8000),
  });
  requireValid(result.ok);
  return "sent";
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const ops = productionOperations();
  await snapshot(state, {
    scratch: "/tmp",
    notify,
    async identity() {
      requireValid(gate("/var/lib/drevan-deploy/access") === null);
      ops.checkReady(true);
      const release = ops.activeRelease();
      const invocation = await ops.verifyRunning(release);
      return { sha: release.sha, invocation };
    },
    capacity() {
      for (const volume of [state, "/tmp", "/srv/drevan/shared"]) {
        const fs = statfsSync(volume);
        requireValid(fs.bsize * fs.bavail > 10 * 1024 ** 3);
      }
    },
    checkExpeditions(file) {
      const fd = openSync(file, "r");
      try {
        return execFileSync(
          "/usr/bin/sudo",
          ["-n", "/usr/local/libexec/drevan-check-game"],
          { stdio: [fd, "pipe", "ignore"], timeout: 100000, encoding: "utf8" },
        ).trim();
      } finally {
        closeSync(fd);
      }
    },
    capture(file) {
      const fd = openSync(file, "wx", 0o600);
      try {
        execFileSync(
          "/usr/bin/sudo",
          ["-n", "-u", "drevan", "/usr/local/libexec/drevan-online"],
          { stdio: ["ignore", fd, "ignore"], timeout: 120000 },
        );
      } finally {
        closeSync(fd);
      }
    },
    restic: (...args) =>
      execFileSync("/usr/bin/restic", ["--no-cache", ...args], {
        encoding: "utf8",
        timeout: 240000,
        stdio: ["ignore", "pipe", "ignore"],
      }),
  });
}
