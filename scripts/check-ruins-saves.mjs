import Database from "better-sqlite3";
import { readExpedition } from "../dist/services/ruins-state.js";

// Use the candidate build without starting the app or loading its environment.
const [, , copy] = process.argv;
if (!copy || process.argv.length !== 3) {
  throw new Error("Provide one path to a disposable game database copy.");
}
const database = new Database(copy, { readonly: true, fileMustExist: true });
try {
  const rows = database.prepare(`
    SELECT id, ruins_tile AS ruinsTile, ruins_revision AS ruinsRevision,
      ruins_state AS ruinsState, ruins_stats AS ruinsStats
    FROM users ORDER BY id
  `);
  const counts = { outside: 0, active: 0, unsupported: 0 };
  for (const row of rows.iterate()) {
    const { kind } = readExpedition(row);
    counts[kind]++;
    if (kind === "unsupported") console.log("Unsupported user ID", row.id);
  }
  console.log(counts);
  if (counts.unsupported) process.exitCode = 1;
} finally {
  database.close();
}
