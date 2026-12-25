import { join } from "node:path";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { identifier, requireValid } from "./control.mjs";

export const hour = 3600000;
const day = 24 * hour;
const time = (t) => Number.isSafeInteger(t) && t > 0 && t < 8640000000000000;
export function verified(p, now) {
  return (
    p?.verified === true &&
    typeof p.id === "string" &&
    identifier.test(p.id) &&
    typeof p.release === "string" &&
    /^[0-9a-f]{40}$/u.test(p.release) &&
    ["game", "pair"].includes(p.kind) &&
    time(p.captured) &&
    time(p.uploaded) &&
    time(p.checked) &&
    p.captured <= p.uploaded &&
    p.uploaded <= p.checked &&
    p.checked <= now
  );
}

// Read an independently reconciled inventory. Never trust restic time, host,
// paths or tags alone. Only explicitly released points can expire.
export function preview(points, now) {
  requireValid(time(now) && Array.isArray(points));
  const ids = new Set(),
    keep = new Set(),
    buckets = new Set();
  const valid = [];
  for (const p of points) {
    requireValid(
      typeof p.id === "string" && identifier.test(p.id) && !ids.has(p.id),
    );
    ids.add(p.id);
    if (!verified(p, now)) keep.add(p.id);
    else valid.push(p);
  }
  valid.sort((a, b) => b.captured - a.captured || a.id.localeCompare(b.id));
  let pairs = 0;
  const month = (t) =>
    new Date(t).getUTCFullYear() * 12 + new Date(t).getUTCMonth();
  for (const p of valid) {
    if (p.hold !== false || p.required !== false) keep.add(p.id);
    if (p.kind === "pair") {
      if (++pairs <= 2 || now - p.captured <= 30 * day) keep.add(p.id);
      continue;
    }
    for (const [group, span, limit] of [
      ["latest", () => 0, 1],
      ["hour", (t) => Math.floor(t / hour), 49],
      ["day", (t) => Math.floor(t / day), 31],
      ["week", (t) => Math.floor((t + 3 * day) / (7 * day)), 13],
      ["month", month, 13],
    ]) {
      const bucket = group + span(p.captured);
      if (span(now) - span(p.captured) < limit && !buckets.has(bucket))
        keep.add(p.id);
      buckets.add(bucket);
    }
  }
  return {
    keep: [...keep].sort(),
    expire: [...ids].filter((id) => !keep.has(id)).sort(),
  };
}

export const integrityPhase = (phase) =>
  ["integrity", "readback", "expedition"].includes(phase);

// Read only bounded fields. Old attempt formats lack incident history.
export function readAttempt(root, now) {
  try {
    const { start, phase, at, delivery, incident } = JSON.parse(
      readFileSync(join(root, "attempt.json"), "utf8"),
    );
    if (
      !time(start) ||
      !time(at) ||
      start > at ||
      at > now ||
      !["sent", "failed", "disabled", "pending"].includes(delivery) ||
      !(
        integrityPhase(phase) ||
        [
          "guard",
          "capacity",
          "capture",
          "identity",
          "upload",
          "record",
          "verified",
        ].includes(phase)
      )
    )
      return null;
    if (
      incident !== null &&
      (!integrityPhase(incident?.phase) ||
        !time(incident.at) ||
        incident.at > at)
    )
      return null;
    if (
      integrityPhase(phase) &&
      (incident?.at !== at || incident.phase !== phase)
    )
      return null;
    if (phase === "verified" && incident) return null;
    return {
      start,
      at,
      phase,
      delivery,
      incident: incident && { phase: incident.phase, at: incident.at },
    };
  } catch {
    return null;
  }
}

// Independent receiver. Persist the returned state between authenticated
// deliveries and periodic ticks, including when the game host is absent.
export function monitor(previous, now, event) {
  requireValid(time(now) && now >= (previous?.at ?? 0));
  const state = { since: now, ...previous, at: now };
  // Preserve an outstanding alarm from a receiver using the old shared clock.
  if (state.problemAt && state.problem) {
    state[state.problem + "At"] = state.problemAt;
    delete state.problemAt;
  }
  if (event) {
    requireValid(time(event.at) && event.at <= now);
    if (event.type === "verified") {
      requireValid(time(event.captured) && event.captured <= event.at);
      state.captured = Math.max(state.captured ?? 0, event.captured);
    } else {
      requireValid(["integrity", "storage", "failed"].includes(event.type));
      if (event.type !== "failed") {
        const key = event.type + "At";
        state[key] = Math.max(state[key] ?? 0, event.at);
      }
    }
  }
  // Only a strictly newer capture settles each cause, regardless of delivery order.
  const unresolved = (at) => at >= (state.captured ?? 0);
  state.problem = unresolved(state.integrityAt)
    ? "integrity"
    : unresolved(state.storageAt)
      ? "storage"
      : null;
  const age = now - (state.captured ?? state.since);
  const level =
    state.problem === "integrity" || age >= 6 * hour
      ? "critical"
      : state.problem || age >= 2 * hour
        ? "warning"
        : "ok";
  const change =
    level !== (previous?.level ?? "ok") ||
    (state.problem === "integrity" && previous?.problem !== "integrity");
  state.level = level;
  const message = change
    ? [
        level === "ok" ? "recovered" : level,
        state.captured
          ? new Date(state.captured).toISOString()
          : "no verified capture",
        state.problem ?? "check capture age",
        "Check backup status and storage. Do not restore automatically.",
      ].join(" | ")
    : null;
  return { state, message };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  requireValid(process.argv.length === 3 && process.argv[2] === "preview");
  console.log(
    JSON.stringify(
      preview(JSON.parse(readFileSync(0, "utf8")), Date.now()),
      null,
      2,
    ),
  );
}
