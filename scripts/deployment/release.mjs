import {
  lstatSync,
  readFileSync,
  readdirSync,
  realpathSync,
  readlinkSync,
} from "node:fs";
import { join } from "node:path";
import { digest, hash, requireValid } from "./control.mjs";
import { inspectBuild } from "./deploy.mjs";

export function history(directory) {
  const root = join(directory, "drizzle");
  const read = (name) => {
    const file = join(root, name);
    requireValid(realpathSync(file) === file && lstatSync(file).isFile());
    return readFileSync(file);
  };
  const journal = JSON.parse(read("meta/_journal.json"));
  const entries = journal.entries;
  requireValid(
    journal.version === "7" &&
      journal.dialect === "sqlite" &&
      Array.isArray(entries) &&
      entries.length > 0 &&
      readdirSync(root, { recursive: true }).length === 2 * entries.length + 2,
  );
  return entries.map(({ idx, version, breakpoints, tag, when }, i) => {
    const prefix = String(i).padStart(4, "0");
    requireValid(
      idx === i &&
        version === "6" &&
        breakpoints === true &&
        Number.isSafeInteger(when) &&
        when > (entries[i - 1]?.when ?? 0) &&
        /^\d{4}_[\w-]+$/u.test(tag) &&
        tag.startsWith(prefix + "_"),
    );
    return {
      tag,
      when,
      sql: hash(read(tag + ".sql")),
      snapshot: hash(read("meta/" + prefix + "_snapshot.json")),
    };
  });
}

// Rebuilding is allowed only if the installed runtime bytes and link targets match.
export function artifact({ directory, sha }) {
  requireValid(realpathSync(directory) === directory);
  inspectBuild(directory, sha);
  const files = [];
  function visit(name) {
    const file = join(directory, name);
    const stat = lstatSync(file);
    if (stat.isDirectory()) {
      for (const child of readdirSync(file).sort()) visit(join(name, child));
      return;
    }
    requireValid(
      stat.isFile() ||
        (stat.isSymbolicLink() &&
          realpathSync(file).startsWith(directory + "/")),
    );
    files.push([
      name,
      stat.mode & 0o777,
      stat.isFile() ? hash(readFileSync(file)) : readlinkSync(file),
    ]);
  }
  for (const name of [
    "dist",
    "public",
    "node_modules",
    "package.json",
    ".nvmrc",
    "yarn.lock",
    "drizzle",
    "src",
    "scripts",
  ])
    visit(name);
  return digest(files);
}

export function releaseScope(prior, next, catalog) {
  requireValid(["refresh", "keep"].includes(catalog));
  const runtime = process.version,
    tool = "yarn@4.18.1";
  for (const { directory } of [prior, next]) {
    requireValid(
      runtime === "v26.13.1" &&
        "v" + readFileSync(join(directory, ".nvmrc"), "utf8").trim() ===
          runtime &&
        JSON.parse(readFileSync(join(directory, "package.json")))
          .packageManager === tool,
    );
  }
  const before = history(prior.directory),
    after = history(next.directory);
  requireValid(digest(before) === digest(after.slice(0, before.length)));
  return {
    from: prior.sha,
    to: next.sha,
    runtime,
    tool,
    catalog,
    before: digest(before),
    after: digest(after),
    migrations: after.slice(before.length).map((row) => row.tag),
    prior: artifact(prior),
    candidate: artifact(next),
  };
}
