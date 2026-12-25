import { createHash, randomBytes } from "node:crypto";
import {
  closeSync,
  fsyncSync,
  mkdirSync,
  openSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

export const hash = (value) => createHash("sha256").update(value).digest("hex");
export const digest = (value) => hash(JSON.stringify(value));
export const nonce = () => randomBytes(32).toString("hex");
export const identifier = /^[0-9a-f]{64}$/u;
const revision = /^[0-9a-f]{40}$/u;
export function requireValid(ok) {
  if (!ok)
    throw new Error(
      "Controlled operation refused. Check evidence and maintenance state.",
    );
}

// The operator account authenticates the request. Never accept a client-supplied plan.
export function parse(line) {
  requireValid(
    typeof line === "string" && line.length < 256 && !/[^a-z0-9 ]/u.test(line),
  );
  const [action, id, from, to, choice, ...extra] = line.split(" ");
  requireValid(identifier.test(id) && !extra.length);
  if (action === "status") {
    requireValid(from === undefined);
    return { action, id };
  }
  requireValid(revision.test(from) && revision.test(to) && from !== to);
  requireValid(
    (action === "rehearse" && ["keep", "refresh"].includes(choice)) ||
      (action === "apply" && choice === "approve"),
  );
  return { action, id, from, to, choice };
}

function sync(dir) {
  const fd = openSync(dir, "r");
  try {
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
}
export function replace(file, contents, mode = 0o600) {
  const temp = file + "." + nonce();
  writeFileSync(temp, contents, { flag: "wx", mode, flush: true });
  renameSync(temp, file);
  sync(join(file, ".."));
}

// One permanent directory per request. A torn admission consumes the ID too.
export function records(root, environment) {
  const directory = (id) => {
    requireValid(identifier.test(id));
    return join(root, id);
  };
  function read(id) {
    const { record, checksum } = JSON.parse(
      readFileSync(join(directory(id), "status"), "utf8"),
    );
    requireValid(
      digest(record) === checksum &&
        record.environment === environment &&
        record.id === id &&
        record.events.length &&
        record.stage === record.events.at(-1).stage,
    );
    return record;
  }
  function save(record, stage, fields = {}) {
    // An interrupted or damaged status must never be overwritten with success.
    if (record.events.length)
      requireValid(digest(read(record.id)) === digest(record));
    const time = Date.now();
    const updated = {
      ...record,
      ...fields,
      stage,
      time,
      events: [...record.events, { stage, time }],
    };
    replace(
      join(directory(record.id), "status"),
      JSON.stringify({ record: updated, checksum: digest(updated) }),
    );
    Object.assign(record, updated);
  }
  function approved(request) {
    const file = join(root, request.id + ".plan");
    const plan = JSON.parse(readFileSync(file, "utf8"));
    const source = read(plan.rehearsal);
    requireValid(
      digest(plan) === request.id &&
        plan.environment === environment &&
        source.stage === "review" &&
        source.planId === request.id &&
        plan.from === request.from &&
        plan.to === request.to &&
        plan.created <= Date.now() &&
        Date.now() - plan.created < 86400000,
    );
    return plan;
  }
  function admit(line) {
    const request = parse(line);
    if (request.action === "status") return read(request.id);
    const plan = request.action === "apply" ? approved(request) : undefined;
    mkdirSync(directory(request.id), { mode: 0o700 });
    sync(root);
    const record = {
      ...request,
      environment,
      events: [],
      availability: "unverified",
      plan,
      planId: plan ? request.id : undefined,
      next: "Check status. Never resubmit an uncertain request.",
    };
    save(record, "admitted");
    return record;
  }
  function claim(id) {
    const record = read(id);
    requireValid(record.stage === "admitted");
    mkdirSync(join(directory(id), "claimed"));
    sync(directory(id));
    return record;
  }
  function publish(record, scope, evidence) {
    const plan = {
      ...scope,
      environment,
      steps: [
        ...scope.scope.migrations,
        ...(scope.catalog === "refresh" ? ["refresh catalog"] : []),
        "validate",
        "switch",
        "private startup and health",
        "open",
      ],
      rehearsal: record.id,
      created: Date.now(),
      evidence,
      sessions:
        "Preserve the session file. Startup can prune expired sessions.",
      fallback:
        "Prior code only before possible writes. Thereafter stop for separate recovery approval.",
      effects:
        "Review saved activities and new writes. If included, 0027 converts active trips and removes legacy fields. Check protection, equipment and order receipts on newer releases. Catalog refresh can change gear eligibility and HP. Restoring an earlier game backup could lose later progress. Restoring sessions could revive revoked sign-ins.",
      unknown:
        "HTTPS, player checks and real recovery readiness remain unverified.",
    };
    const planId = digest(plan);
    writeFileSync(join(root, planId + ".plan"), JSON.stringify(plan), {
      flag: "wx",
      mode: 0o600,
      flush: true,
    });
    sync(root);
    save(record, "review", {
      planId,
      plan,
      availability: "prior verified",
      next: "Review the exact plan. No approval granted.",
    });
  }
  return { read, save, approved, admit, claim, publish };
}
