import { readFileSync } from "node:fs";
import path from "node:path";

/** Describes the running artifact for startup logs, including source-mode development. */
export function describeBuild() {
  if (__filename.endsWith(".ts")) return "Drevan (source mode)";

  const identity: unknown = JSON.parse(
    readFileSync(path.join(__dirname, "../build-identity.json"), "utf8"),
  );
  if (
    typeof identity !== "object" ||
    identity === null ||
    !("version" in identity) ||
    typeof identity.version !== "string" ||
    !("commit" in identity) ||
    (identity.commit !== null &&
      (typeof identity.commit !== "string" ||
        !/^[a-f0-9]{40}$/.test(identity.commit)))
  ) {
    throw new Error("Invalid build identity. Run yarn build and start again.");
  }
  const source = identity.commit
    ? `commit ${identity.commit}`
    : "commit unavailable";
  return `Drevan ${identity.version} (${source})`;
}
