import { readFileSync } from "node:fs";
import { join } from "node:path";
import { verified, hour, readAttempt } from "./recovery.mjs";
import { interruption } from "./gate.mjs";

export function sample(fn) {
  try {
    return fn() ?? "unknown";
  } catch {
    return "unknown";
  }
}
function recoveryPoint(root, kind, now) {
  const p = sample(() =>
    JSON.parse(readFileSync(join(root, "last-" + kind + ".json"), "utf8")),
  );
  if (!verified(p, now) || p.kind !== kind) return "unknown";
  return {
    kind,
    id: p.id,
    release: p.release,
    captured: new Date(p.captured).toISOString(),
    checked: new Date(p.checked).toISOString(),
    ageMinutes: Math.floor((now - p.captured) / 60000),
    missedHours: p.missedHours,
    delayMs: p.delayMs,
    progressAtRisk:
      "All changes after capture. Compare current saves before deciding. Sign in again by default.",
  };
}

// Sample independently. An old successful job does not certify current health.
export function report(root, observed, record, worker, now = Date.now()) {
  const game = recoveryPoint(root, "game", now);
  const pair = recoveryPoint(root, "pair", now);
  const attempt = readAttempt(root, now);
  const delivery = attempt?.delivery ?? "unknown";
  const incident = attempt?.incident;
  const asTime = (t) => new Date(t).toISOString();
  const coverageKnown = game !== "unknown";
  const consistent =
    attempt &&
    coverageKnown &&
    (attempt.phase === "verified"
      ? attempt.at === Date.parse(game.checked) &&
        attempt.start <= Date.parse(game.captured)
      : attempt.start >= Date.parse(game.checked));
  const latest =
    game === "unknown" || pair.captured > game.captured ? pair : game;
  const age = game === "unknown" ? null : now - Date.parse(game.captured);
  const coverage =
    age === null
      ? "unknown"
      : age >= 6 * hour
        ? "critical"
        : age >= 2 * hour
          ? "warning"
          : "ok";
  const severity =
    incident || coverage === "critical"
      ? "critical"
      : !consistent
        ? "unknown"
        : coverage === "warning" ||
            attempt.phase !== "verified" ||
            delivery === "failed"
          ? "warning"
          : delivery === "pending"
            ? "unknown"
            : "ok";
  const concern =
    observed.gate !== "open" ||
    observed.service !== "active" ||
    observed.hold !== "absent" ||
    observed.running === "unknown" ||
    observed.running !== observed.current ||
    observed.transition !== "inactive";
  const live = {
    asOf: new Date(now).toISOString(),
    ...observed,
    worker,
    writers:
      observed.service === "inactive" && observed.transition === "inactive"
        ? "No active managed service observed. Check other writers."
        : "Possible writes. Verify processes before recovery.",
    game,
    pair,
    latest: latest.id ?? "unknown",
    coverage,
    attempt: attempt
      ? {
          start: asTime(attempt.start),
          at: asTime(attempt.at),
          phase: attempt.phase,
        }
      : "unknown",
    incident: incident
      ? { phase: incident.phase, at: asTime(incident.at) }
      : consistent
        ? null
        : "unknown",
    severity,
    delivery,
    next: incident
      ? "Backup integrity incident. Preserve the last verified point. Check the failed copy, reader and repository on isolated data. Do not restore or replay." +
        (concern ? " Inspect gate, links and writers." : "")
      : concern
        ? "Inspect gate, running build, pointers and writers. Do not replay or restore."
        : severity !== "ok" || delivery === "failed"
          ? "Check hourly journal, free space, destination and delivery."
          : "Verify HTTPS and player progress. No recovery authorized.",
  };
  if (!record) return { environment: "alpha", live };
  const complete = [
    "success",
    "review",
    "recovered",
    "held",
    "failed",
  ].includes(record.stage);
  if (!complete && ["inactive", "failed"].includes(worker))
    return { ...record, ...interruption(record, observed), live };
  return { ...record, live };
}
