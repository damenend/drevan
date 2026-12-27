import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { firstIncompatibleChange } from "./deploy.mjs";

const marker = "deployment-compatibility.txt";
const journal = "drizzle/meta/_journal.json";
const usage =
  "Use yarn deploy:plan --from <40 lowercase hex digits> --to <40 lowercase hex digits>";

// Only these fixed messages may reach the terminal on failure.
class InspectionError extends Error {}
function requireEvidence(ok, message = "Invalid or incomplete Git records.") {
  if (!ok) throw new InspectionError(message);
}

function argumentsForPlan(args) {
  const ids = new Map();
  requireEvidence(args.length === 4, usage);
  for (let i = 0; i < 4; i += 2) {
    const key = args[i],
      value = args[i + 1];
    requireEvidence(
      ["--from", "--to"].includes(key) &&
        !ids.has(key) &&
        /^[a-f0-9]{40}$/u.test(value),
      usage,
    );
    ids.set(key, value);
  }
  return [ids.get("--from"), ids.get("--to")];
}

// Read objects from the current checkout, even when started inside another Git hook.
// Drop inherited Git overrides and credentials. Disallow all transport protocols.
function git(args, allowOne = false) {
  const result = spawnSync(
    "git",
    ["--no-replace-objects", "-c", "core.fsmonitor=false", ...args],
    {
      env: {
        PATH: process.env.PATH,
        LC_ALL: "C",
        GIT_CONFIG_NOSYSTEM: "1",
        GIT_CONFIG_GLOBAL: "/dev/null",
        GIT_ALLOW_PROTOCOL: "",
        GIT_NO_LAZY_FETCH: "1",
        GIT_TERMINAL_PROMPT: "0",
        GIT_OPTIONAL_LOCKS: "0",
      },
      maxBuffer: 16 * 1024 * 1024,
      timeout: 30000,
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  requireEvidence(
    !result.error &&
      !result.signal &&
      (result.status === 0 || (allowOne && result.status === 1)),
    "Git inspection failed. Check local commits, complete history and the 16 MiB / 30 second limits.",
  );
  return result.status === 1 ? null : result.stdout;
}

// Preserve raw filename bytes, including invalid UTF-8. Never emit terminal controls.
function display(name) {
  return name.replace(
    /[^\x20-\x7e]|\\/gu,
    (c) => "\\x" + c.charCodeAt(0).toString(16).padStart(2, "0"),
  );
}
function fields(buffer) {
  if (!buffer.length) return [];
  requireEvidence(buffer.at(-1) === 0);
  return buffer.toString("latin1").slice(0, -1).split("\0");
}

// These labels explain decisions. Only deploy.mjs determines baseline eligibility.
const reasons = {
  SQL: "Controlled application • SQL migrations — verify order and data conversion",
  journal:
    "Controlled application • journal — check migration order and timestamps",
  snapshots:
    "Controlled application • snapshots — reconcile with schema and SQL",
  marker:
    "Controlled application • marker — review the entire persistence transition",
  sessions:
    "Controlled application • sessions/auth — check sign-in and rollback behavior",
  infrastructure:
    "Infrastructure — review workflow permissions and installed helpers separately",
  catalog:
    "Controlled application • seed/catalog — check item identities, equipment and HP",
  startup:
    "Controlled application • startup/schema — check runtime and database requirements",
  application:
    "Controlled application — review stored identifiers and save compatibility",
  build:
    "Build/runtime — inspect tools, scripts, dependencies and configuration",
  unknown: "Unsupported or unlisted — inspect path, type and mode manually",
  screenshots:
    "Audit screenshots — restricted today, proposed documentation exception only",
  routine: "Routine candidates — still require two-way save and session review",
};

function category(path) {
  if (path === marker) return "marker";
  if (path === journal) return "journal";
  if (/^drizzle\/.*\.sql$/u.test(path)) return "SQL";
  if (/^drizzle\/meta\/\d+_snapshot\.json$/u.test(path)) return "snapshots";
  if (/^(?:\.github|scripts\/deployment)\//u.test(path))
    return "infrastructure";
  if (/^src\/(?:middleware\/|routes\/auth|.*session)/u.test(path))
    return "sessions";
  if (/^src\/db\/(?:seed|.*catalog|.*encounters)/u.test(path)) return "catalog";
  if (/^(?:src\/(?:app\.ts|db\/|config\/)|drizzle\.config\.ts)/u.test(path))
    return "startup";
  if (
    /^(?:scripts\/|\.yarn|\.env|\.nvmrc|package\.json|yarn\.lock|(?:src\/client\/)?tsconfig|src\/types\/)|\.d\.ts$/u.test(
      path,
    )
  )
    return "build";
  if (/^src\/(?:services|utils|routes\/game)\/.+\.tsx?$/u.test(path))
    return "application";
  return "unknown";
}

export function assess(raw) {
  const parts = fields(raw);
  requireEvidence(parts.length % 2 === 0);
  const paths = new Set();
  const groups = Object.fromEntries(
    Object.keys(reasons).map((key) => [key, []]),
  );
  let first;
  for (let i = 0; i < parts.length; i += 2) {
    const meta = parts[i],
      path = parts[i + 1];
    const match =
      /^:(\d{6}) (\d{6}) ([a-f0-9]{40}) ([a-f0-9]{40}) ([ADMT])$/u.exec(meta);
    requireEvidence(match && path && !paths.has(path));
    paths.add(path);
    const [, before, after, oldId, newId, status] = match;
    requireEvidence(
      (before === "000000") === (status === "A") &&
        (after === "000000") === (status === "D") &&
        /^0+$/u.test(oldId) === (status === "A") &&
        /^0+$/u.test(newId) === (status === "D") &&
        (oldId !== newId || before !== after),
    );
    const blocked =
      firstIncompatibleChange(meta + "\0" + path + "\0") !== undefined;
    let group = "routine";
    if (blocked) {
      first ??= display(path);
      // Ask the original classifier about mode/status independently of the path.
      const regular =
        firstIncompatibleChange(meta + "\0README.md\0") === undefined;
      const safe =
        /^[\w./-]+$/u.test(path) &&
        path.split("/").every((part) => part && part !== "." && part !== "..");
      group = category(path);
      if (!safe || !regular) group = "unknown";
      else if (
        /^docs\/audits\/(?:[\w-][\w.-]*\/)*[\w-][\w.-]*\.(?:jpg|png)$/u.test(
          path,
        )
      )
        group = "screenshots";
    }
    groups[group].push({ path, status, before, after });
  }
  const total = paths.size,
    restricted = total - groups.routine.length;
  return {
    groups,
    total,
    restricted,
    proposed: restricted - groups.screenshots.length,
    first,
  };
}

function snapshot(rev) {
  requireEvidence(
    git(["cat-file", "-t", rev]).toString() === "commit\n",
    "Both objects must be commits.",
  );
  const files = new Map();
  for (const field of fields(
    git(["ls-tree", "--full-tree", "-rz", rev, "--", "drizzle", marker]),
  )) {
    const match = /^(\d{6}) \w+ ([a-f0-9]{40})\t(.+)$/su.exec(field);
    requireEvidence(match);
    files.set(match[3], { mode: match[1], id: match[2] });
  }
  return files;
}

// Verify the repository's numbered SQL / journal / snapshot convention, without
// interpreting SQL or claiming that a database has applied any of it.
function migrationHistory(files) {
  const names = [...files.keys()].filter((path) => path.startsWith("drizzle/"));
  if (!names.length) return [];
  if (files.get(journal)?.mode !== "100644") return null;
  const bytes = git(["cat-file", "blob", files.get(journal).id]);
  let data;
  try {
    data = JSON.parse(bytes.toString());
  } catch {
    return null;
  }
  if (data?.dialect !== "sqlite" || data.version !== "7") return null;
  const entries = data.entries;
  if (!Array.isArray(entries) || names.length !== 2 * entries.length + 1)
    return null;
  for (const [i, entry] of entries.entries()) {
    const prefix = String(i).padStart(4, "0");
    if (
      entry?.idx !== i ||
      entry.version !== "6" ||
      typeof entry.breakpoints !== "boolean" ||
      typeof entry.tag !== "string" ||
      !entry.tag.startsWith(prefix + "_") ||
      !/^\d{4}_[\w-]+$/u.test(entry.tag) ||
      !Number.isSafeInteger(entry.when) ||
      entry.when <= (entries[i - 1]?.when ?? 0) ||
      files.get("drizzle/" + entry.tag + ".sql")?.mode !== "100644" ||
      files.get("drizzle/meta/" + prefix + "_snapshot.json")?.mode !== "100644"
    )
      return null;
  }
  return entries;
}

function ancestry(from, to) {
  if (from === to) return "identical commits";
  if (git(["merge-base", "--is-ancestor", from, to], true))
    return "forward (from is an ancestor)";
  if (git(["merge-base", "--is-ancestor", to, from], true))
    return "BLOCKED: reversed";
  requireEvidence(
    git(["rev-parse", "--is-shallow-repository"]).toString() === "false\n",
    "Ancestry unavailable in shallow history. Use a complete local checkout.",
  );
  return "BLOCKED: divergent or unrelated";
}

function report(from, to) {
  // Older Git versions may try a lazy fetch in partial clones.
  requireEvidence(
    git(
      [
        "config",
        "--get-regexp",
        "^(extensions\\.partialclone|remote\\..*\\.promisor)$",
      ],
      true,
    ) === null,
    "Partial clones are unsupported. Use a complete offline copy.",
  );
  const before = snapshot(from),
    after = snapshot(to);
  const direction = ancestry(from, to);
  const raw = git([
    "diff",
    "--raw",
    "-z",
    "--no-renames",
    "--no-ext-diff",
    "--ignore-submodules=none",
    "--no-textconv",
    "--no-abbrev",
    "--no-relative",
    "-O/dev/null",
    from,
    to,
    "--",
  ]);
  const { groups, total, restricted, proposed, first } = assess(raw);
  const sameTree = git(["rev-parse", from + "^{tree}"]).equals(
    git(["rev-parse", to + "^{tree}"]),
  );
  requireEvidence(sameTree === (total === 0));
  const old = migrationHistory(before),
    next = migrationHistory(after);
  const consistent =
    old &&
    next &&
    old.every(
      (entry, i) => JSON.stringify(entry) === JSON.stringify(next[i]),
    ) &&
    [...before].every(
      ([path, file]) =>
        !path.startsWith("drizzle/") ||
        path === journal ||
        file.id === after.get(path)?.id,
    ) &&
    (!groups.journal.length || next.length > old.length);
  const introduced = [...after.keys()]
    .filter(
      (path) =>
        path.startsWith("drizzle/") &&
        path.endsWith(".sql") &&
        !before.has(path),
    )
    .map(display)
    .sort();
  const markerState = (files) =>
    !files.has(marker)
      ? "absent"
      : files.get(marker).mode === "100644"
        ? "present"
        : "unsupported mode";
  const review = Object.keys(groups)
    .filter((k) => groups[k].length && !["routine", "screenshots"].includes(k))
    .map((k) => k + " " + groups[k].length);
  const signals = new Set(
    groups.routine.filter(({ path }) =>
      /^(?:src\/.*(?:session|catalog|startup|seed))/iu.test(path),
    ),
  );
  const changed =
    before.get(marker)?.id !== after.get(marker)?.id ||
    before.get(marker)?.mode !== after.get(marker)?.mode;
  const lines = [
    "LOCAL ADVISORY ONLY — no deployment or approval. Installed policy unverified.",
    "From " + from,
    "To   " + to,
    "Ancestry: " + direction + (total ? "" : ", same tree"),
    `Paths: ${total} | repository policy: ${restricted} restricted, ${groups.routine.length} routine candidates`,
    restricted
      ? "Routine deployment BLOCKED by repository policy."
      : "No path restrictions. Compatibility still requires review.",
    "First restriction: " + (first ?? "none"),
    `Proposal only: ${groups.screenshots.length} audit screenshot${groups.screenshots.length === 1 ? "" : "s"} would leave ${proposed} restricted`,
    "Review: " + (review.join(", ") || "no other restrictions"),
    `Marker: ${markerState(before)} -> ${markerState(after)} (${changed ? "changed" : "unchanged"})`,
    "Migration history: " +
      (consistent && next.length === 0
        ? "no numbered migrations found"
        : consistent
          ? "numbering and journal prefix consistent"
          : "HOLD — investigate edited, removed or inconsistent history"),
    `SQL introduced between snapshots: ${introduced.length}. Applied state unknown.`,
    ...(signals.size
      ? [
          "Inspect possible session, startup or catalog behavior even on eligible paths (marked below).",
        ]
      : []),
    "Verify main tip and active identity independently. Review saves and sessions both ways, including newer writes.",
    "Controlled work needs explicit approval, a fresh verified paired backup and rehearsed recovery.",
    "Backup and capacity unknown. Restoring matching code/data may lose later progress. Decide session recovery separately.",
    ...introduced.map((path) => "  + " + path),
  ];
  for (const [key, rows] of Object.entries(groups)) {
    if (!rows.length) continue;
    lines.push("", reasons[key] + " (" + rows.length + ")");
    for (const row of rows) {
      const hint = category(row.path);
      const extra = signals.has(row)
        ? " [review behavior]"
        : key === "unknown" && hint !== "unknown"
          ? " [" + hint + "]"
          : "";
      lines.push(
        `  ${row.status} ${row.before} -> ${row.after} ${display(row.path)}${extra}`,
      );
    }
  }
  return lines.join("\n");
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    console.log(report(...argumentsForPlan(process.argv.slice(2))));
  } catch (error) {
    console.error(
      "ASSESSMENT FAILED — no conclusion. " +
        (error instanceof InspectionError
          ? error.message
          : "Inspection incomplete."),
    );
    process.exitCode = 1;
  }
}
