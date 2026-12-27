import assert from "node:assert/strict";
import {
  mkdtempSync,
  realpathSync,
  readFileSync,
  writeFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:net";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { once } from "node:events";
import { records, replace } from "../../scripts/deployment/control.mjs";
import { execute } from "../../scripts/deployment/execute.mjs";
import { report } from "../../scripts/deployment/status.mjs";
import { gate, observe } from "../../scripts/deployment/gate.mjs";

export function fixture(fault) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "op-")));
  const store = records(root, "fixture");
  const file = (name) => join(root, name);
  const get = (name) => readFileSync(file(name), "utf8");
  const set = (name, value) => replace(file(name), value);
  const prior = { sha: "a".repeat(40), directory: "prior" };
  const next = { sha: "b".repeat(40), directory: "target" };
  const from = prior.sha,
    to = next.sha;
  for (const [name, value] of Object.entries({
    current: "prior",
    previous: "older",
    service: "prior",
    gate: "open\n",
    db: "old",
    tip: to,
  })) {
    writeFileSync(file(name), value);
  }
  let fresh = false;
  const calls = [];
  function hit(name) {
    calls.push(name);
    if (
      fault === name ||
      (fault === "recovery" && ["backup", "prior"].includes(name))
    )
      throw new Error("must never appear in status");
  }
  const ops = {
    ready() {
      hit("ready");
    },
    guard(id) {
      assert.equal(gate(root), id);
    },
    requireTip(sha) {
      assert.equal(get("tip"), sha);
    },
    ancestor(a, b) {
      assert.deepEqual([a, b], [from, to]);
    },
    activeRelease() {
      return get("current") === "prior" ? prior : next;
    },
    previousRelease() {
      return get("previous");
    },
    verifyRunning(release) {
      assert.equal(get("service"), release.directory);
    },
    prepare() {
      hit("build");
      return next;
    },
    discard() {
      hit("discard");
    },
    scope(a, b, catalog) {
      return { from: a.sha, to: b.sha, migrations: ["0001"], catalog };
    },
    trial() {
      hit(fresh ? "fresh" : "trial");
      return { passed: true };
    },
    close(id) {
      set("marker", id);
      fresh = true;
      set("gate", id + "\n");
    },
    stop() {
      set("service", "off");
    },
    stopped() {
      assert.equal(get("service"), "off");
    },
    backup(release) {
      hit("backup");
      hit("upload");
      hit("read-back");
      return {
        release,
        snapshot: fault === "missing" ? "" : "f".repeat(64),
        name: "pair",
      };
    },
    data(name) {
      hit(name);
      if (name !== "verify") set("db", name);
    },
    switchLink(dir, name) {
      set(name, dir);
    },
    startPrivate(release) {
      hit(release.directory);
      set("service", release.directory);
      hit("identity");
      return {
        finish() {},
        assertLive() {
          assert.equal(get("service"), release.directory);
        },
        recheck() {
          hit("last probe");
        },
      };
    },
    observe() {
      return observe(root, file("marker"), () =>
        get("service") === "off" ? "inactive" : "active",
      );
    },
    clearHold() {
      rmSync(file("marker"));
    },
    open() {
      set("gate", "open\n");
    },
  };
  async function plan() {
    const record = store.admit(
      "rehearse " + "1".repeat(64) + " " + from + " " + to + " refresh",
    );
    await execute(store, record.id, ops);
    return store.read(record.id);
  }
  return { root, store, ops, get, set, calls, from, to, plan };
}

// A local-only operator transport. It has no SSH or production fallback.
export async function interfaceFixture(root, store, handle) {
  const socket = join(root, "operator.sock");
  const server = createServer({ allowHalfOpen: true }, (client) => {
    let line = "";
    client.on("data", (chunk) => {
      line += chunk;
    });
    client.on("end", () => {
      try {
        const status = line.trimEnd() === "status";
        let record = status ? undefined : store.admit(line.trimEnd());
        if (status || line.startsWith("status ")) {
          const read = (name) => readFileSync(join(root, name), "utf8");
          const running = read("service");
          const observed = observe(root, join(root, "marker"), () =>
            running === "off" ? "inactive" : "active",
          );
          record = {
            ...report(
              root,
              {
                ...observed,
                running,
                current: read("current"),
                previous: read("previous"),
                transition: "inactive",
              },
              record,
              "fixture",
            ),
            environment: "fixture",
          };
        }
        client.end(JSON.stringify(record));
        if (record.stage === "admitted" && !line.startsWith("status "))
          handle(record);
      } catch {
        client.end("{}");
      }
    });
  });
  server.listen(socket);
  await once(server, "listening");
  async function command(action, ...args) {
    const { stdout } = await promisify(execFile)(
      "yarn",
      ["deploy:" + action, "--fixture", ...args],
      {
        env: {
          PATH: process.env.PATH,
          HOME: process.env.HOME,
          DREVAN_FIXTURE_SOCKET: socket,
          COREPACK_ENABLE_NETWORK: "0",
          YARN_ENABLE_NETWORK: "0",
        },
      },
    );
    return JSON.parse(stdout);
  }
  return { command, close: () => server.close() };
}
