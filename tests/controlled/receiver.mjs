// Standalone simulated mail receiver. Caller supplies one authenticated event
// or an independent timer tick per line. No network, credentials or real mail.
import { createInterface } from "node:readline";
import { monitor } from "../../scripts/deployment/recovery.mjs";
let state;
for await (const line of createInterface({ input: process.stdin })) {
  const { now, event } = JSON.parse(line);
  const result = monitor(state, now, event);
  state = result.state;
  if (result.message) console.log(result.message);
}
