import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readlinkSync } from "node:fs";
import { records, replace, requireValid } from "./control.mjs";
import { execute } from "./execute.mjs";
import { productionOperations } from "./deploy.mjs";
import { gate, observe, verifyPrivate } from "./gate.mjs";
import { report, sample } from "./status.mjs";
import { releaseScope } from "./release.mjs";

const state = "/var/lib/drevan-deploy";
const store = records(state + "/private/operations", "alpha");
const enabled = "/etc/drevan/controlled-enabled";
const pending = state + "/private/interrupted";

function property(unit, key) {
  return execFileSync(
    "/usr/bin/systemctl",
    ["show", unit, "--property=" + key, "--value"],
    { encoding: "utf8", timeout: 5000 },
  ).trim();
}

function observation() {
  return observe(state + "/access", pending, () =>
    property("drevan.service", "ActiveState"),
  );
}

function operations(request) {
  const shared = productionOperations();
  let expectedHold;
  function sandbox(phase, scope, evidence) {
    const input =
      phase +
      "\n" +
      JSON.stringify({
        scope,
        evidence,
        trial: request.action === "rehearse" ? request.id : null,
      });
    const result = execFileSync(
      "/usr/bin/sudo",
      ["-n", "/usr/local/libexec/drevan-data"],
      {
        input,
        timeout: 660000,
        encoding: "utf8",
        stdio: ["pipe", "pipe", "ignore"],
      },
    );
    return JSON.parse(result);
  }
  return {
    ...shared,
    ready() {
      shared.checkReady(true);
    },
    guard(id) {
      requireValid(
        existsSync(enabled) &&
          gate(state + "/access") === id &&
          existsSync(pending) === Boolean(id),
      );
      if (id)
        requireValid(
          readFileSync(pending, "utf8") === expectedHold &&
            store.read(id).planId === id,
        );
      const command = property("drevan.service", "ExecStart");
      requireValid(
        command.includes(
          "argv[]=/opt/drevan-node/bin/node --import /usr/local/libexec/drevan-control/startup.mjs /srv/drevan/current/dist/app.js ;",
        ),
      );
      requireValid(property("drevan.service", "NeedDaemonReload") === "no");
      requireValid(
        execFileSync(
          "/usr/bin/systemctl",
          [
            "list-units",
            "--no-legend",
            "--plain",
            "--state=activating,active,deactivating,reloading",
            "drevan-transition.service",
          ],
          { encoding: "utf8", timeout: 5000 },
        ).trim() === "",
      );
    },
    scope(prior, next, catalog) {
      shared.checkCandidate(next);
      return releaseScope(prior, next, catalog);
    },
    trial(scope, fresh) {
      const copy = sandbox("copy", scope);
      const evidence = sandbox("trial", scope, copy);
      requireValid(
        evidence.passed === true &&
          [evidence.before, evidence.after].every(
            (pair) =>
              Array.isArray(pair) &&
              pair.length === 2 &&
              pair.every((value) => /^[a-f0-9]{64}$/u.test(value)),
          ),
      );
      if (fresh)
        requireValid(
          /^[a-f0-9]{64}$/u.test(evidence.effects?.game) &&
            Array.isArray(evidence.effects.sessions),
        );
      return {
        before: evidence.before,
        after: evidence.after,
        passed: true,
        ...(fresh ? { effects: evidence.effects } : {}),
      };
    },
    data(phase, scope, evidence) {
      requireValid(sandbox(phase, scope, evidence) === true);
    },
    close(id, from, to, previous) {
      expectedHold = `${from} ${to} ${previous ?? "-"}\n`;
      shared.beginMaintenance(from, to, previous);
      replace(state + "/access/gate", id + "\n", 0o644);
    },
    stopped() {
      requireValid(property("drevan.service", "ActiveState") === "inactive");
    },
    startPrivate(release, id) {
      return verifyPrivate(state + "/access", release, id, shared);
    },
    open(id) {
      requireValid(gate(state + "/access") === id);
      replace(state + "/access/gate", "open\n", 0o644);
    },
    observe: observation,
    clearHold() {
      shared.endMaintenance();
    },
  };
}

try {
  const [mode, id] = process.argv.slice(2);
  if (mode === "work") {
    await execute(store, id, operations(store.read(id)));
  } else if (mode === "admit") {
    console.log(JSON.stringify(store.admit(readFileSync(0, "utf8"))));
  } else {
    requireValid(mode === "status" && (!id || /^[a-f0-9]{64}$/u.test(id)));
    const record = id ? store.read(id) : undefined;
    const worker = id
      ? sample(() =>
          property("drevan-control@" + id + ".service", "ActiveState"),
        )
      : "not requested";
    const pointer = (name) =>
      sample(
        () =>
          /^\/srv\/drevan\/releases\/([0-9a-f]{40})$/u.exec(
            readlinkSync("/srv/drevan/" + name),
          )?.[1],
      );
    const observed = {
      ...observation(),
      current: pointer("current"),
      previous: pointer("previous"),
      running: sample(
        () =>
          /\(commit ([0-9a-f]{40})\)$/u.exec(
            productionOperations().runningIdentity(),
          )?.[1],
      ),
      transition: sample(() =>
        property("drevan-transition.service", "ActiveState"),
      ),
    };
    console.log(
      JSON.stringify(report(state + "/private", observed, record, worker)),
    );
  }
} catch {
  console.error(
    "Controlled operation unavailable. Check private records and worker state.",
  );
  process.exitCode = 1;
}
