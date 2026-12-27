import { spawnSync } from "node:child_process";
import { connect } from "node:net";
import { nonce, parse, requireValid } from "./control.mjs";

async function send(mode, line) {
  if (mode === "--fixture") {
    const socket = process.env.DREVAN_FIXTURE_SOCKET;
    requireValid(socket?.endsWith("/operator.sock"));
    const client = connect(socket);
    client.setTimeout(10000, () => client.destroy(new Error("Timeout")));
    client.end(line + "\n");
    let result = "";
    for await (const chunk of client) result += chunk;
    return result;
  }
  requireValid(mode === "--alpha");
  // No destination, shell text, environment or file paths from the request.
  const result = spawnSync(
    "/usr/bin/ssh",
    [
      "-T",
      "-oBatchMode=yes",
      "-oStrictHostKeyChecking=yes",
      "operator@drevan-alpha",
      "sudo -n /usr/local/libexec/drevan-operator",
    ],
    { input: line + "\n", encoding: "utf8", timeout: 30000 },
  );
  requireValid(result.status === 0);
  return result.stdout;
}

try {
  const [action, mode, ...args] = process.argv.slice(2);
  if (action === "rehearse") args.unshift(nonce());
  const line = [action, ...args].join(" ");
  const request = line === "status" ? { id: undefined } : parse(line);
  if (action !== "status") console.error("Status ID", request.id);
  const response = JSON.parse(await send(mode, line));
  requireValid(
    response.id === request.id && response.environment === mode.slice(2),
  );
  console.log(JSON.stringify(response, null, 2));
  if (response.stage === "review") {
    const { plan, planId } = response;
    console.error(
      [
        "Plan " + planId,
        plan.from + " -> " + plan.to,
        plan.steps.join(" -> "),
        plan.sessions,
        plan.effects,
        plan.fallback,
        plan.unknown,
      ].join("\n"),
    );
  }
  if (["failed", "held", "recovered", "interrupted"].includes(response.stage))
    process.exitCode = 2;
} catch {
  console.error(
    "Refused or response unavailable. Check status before any further action.",
  );
  process.exitCode = 1;
}
