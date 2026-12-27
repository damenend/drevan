// Only synthetic identities and local transport. No host selection.
import { rmSync } from "node:fs";
import { fixture, interfaceFixture } from "./fixture.mjs";
import { execute } from "../../scripts/deployment/execute.mjs";

const scenario = process.argv[2];
if (!["success", "upload", "seed"].includes(scenario))
  throw new Error("Choose success, upload or seed.");
const f = fixture(scenario);
let busy = false;
const server = await interfaceFixture(f.root, f.store, async (record) => {
  if (busy) {
    f.store.save(record, "failed", { failure: "busy" });
    return;
  }
  busy = true;
  try {
    await execute(f.store, record.id, f.ops);
  } finally {
    busy = false;
  }
});
console.log(
  "Disposable demonstration. In a second shell at the repository root:",
);
console.log(
  "export DREVAN_FIXTURE_SOCKET=" + JSON.stringify(f.root + "/operator.sock"),
);
console.log("from=" + f.from);
console.log("to=" + f.to);
process.once("SIGINT", () => {
  server.close();
  rmSync(f.root, { recursive: true, force: true });
});
