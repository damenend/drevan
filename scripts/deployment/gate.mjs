import { readFileSync, chmodSync, lstatSync } from "node:fs";
import { join } from "node:path";
import { createServer, connect } from "node:net";
import { once } from "node:events";
import { Server } from "node:http";
import { requireValid, nonce, identifier } from "./control.mjs";

export function gate(root) {
  const value = readFileSync(join(root, "gate"), "utf8");
  if (value === "open\n") return null;
  const id = value.slice(0, -1);
  requireValid(identifier.test(id) && value === id + "\n");
  return id;
}

// Status never repairs a hold. Report independent observations because
// an open gate does not prove health, and a failed close may leave writers.
export function observe(root, marker, service) {
  function sample(fn) {
    try {
      return fn();
    } catch {
      return "unknown";
    }
  }
  return {
    gate: sample(() => (gate(root) === null ? "open" : "closed")),
    hold: sample(() =>
      lstatSync(marker, { throwIfNoEntry: false }) ? "present" : "absent",
    ),
    service: sample(service),
  };
}

export function interruption(record, observed) {
  const { gate, hold, service } = observed;
  return {
    stage: "interrupted",
    incompleteStage: record.incompleteStage ?? record.stage,
    observed,
    availability:
      "Gate " + gate + ", maintenance marker " + hold + ", service " + service,
    next:
      gate === "open"
        ? "Gameplay may be available. Check the service, marker and journal before further action. Do not replay."
        : "Keep gameplay closed. Confirm writer state and inspect the marker and journal. Do not replay.",
  };
}

// A private start needs a live worker. No persistent start ticket survives a crash.
export async function verifyPrivate(root, release, id, ops) {
  requireValid(gate(root) === id);
  const token = nonce();
  let accepted;
  const server = createServer((socket) => {
    socket.setTimeout(5000, () => socket.destroy());
    socket.on("error", () => socket.destroy());
    socket.once("data", (data) => {
      if (
        accepted ||
        data.toString() !== id + " " + release.sha ||
        gate(root) !== id
      ) {
        socket.destroy();
        return;
      }
      socket.setTimeout(0);
      accepted = socket;
      socket.write(token);
    });
  });
  // Fixed rendezvous name per operation. Only the deploy account can create it.
  const address = join(root, "probe-" + id.slice(0, 24));
  server.listen(address);
  await once(server, "listening");
  const finish = () => {
    accepted?.end();
    server.close();
  };
  try {
    chmodSync(address, 0o660);
    ops.restart();
    const invocation = await ops.verifyRunning(release, token);
    requireValid(accepted && !accepted.destroyed);
    return {
      finish,
      assertLive() {
        requireValid(
          !accepted.destroyed && ops.runningIdentity() === invocation,
        );
      },
      async recheck() {
        requireValid(gate(root) === id && !accepted.destroyed);
        requireValid((await ops.verifyRunning(release, token)) === invocation);
        requireValid(!accepted.destroyed);
      },
    };
  } catch (error) {
    finish();
    throw error;
  }
}

// Loaded before the application opens either database. The held invocation
// admits only a worker-authenticated, anonymous health request.
export async function protect(root, sha) {
  const id = gate(root);
  if (!id) return;
  const client = connect(join(root, "probe-" + id.slice(0, 24)));
  client.setTimeout(10000, () => client.destroy());
  await once(client, "connect");
  client.write(id + " " + sha);
  const [buffer] = await Promise.race([
    once(client, "data"),
    once(client, "close").then(() => {
      throw new Error("Closed");
    }),
  ]);
  client.setTimeout(0);
  const token = buffer.toString();
  requireValid(identifier.test(token) && gate(root) === id);
  const emit = Server.prototype.emit;
  Server.prototype.emit = function (event, ...args) {
    if (event === "request") {
      const [req, res] = args;
      if (
        req.method !== "GET" ||
        req.url !== "/" ||
        req.headers.cookie ||
        req.headers["x-drevan-probe"] !== token
      ) {
        res.writeHead(503);
        res.end();
        return true;
      }
      res.setHeader("x-drevan-verified", token);
    }
    return emit.call(this, event, ...args);
  };
  client.on("close", () => {
    if (gate(root) !== null) process.exit(1);
    Server.prototype.emit = emit;
  });
}
