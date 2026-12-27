import { DatabaseSync } from "node:sqlite";
import { spawnSync } from "node:child_process";
import { digest, requireValid } from "./control.mjs";

// Project only the representation changes approved in 0027 and 0029.
// A missing active visit or lost discovery must not pass as a readable save.
function normalizeUser(user, unlocks) {
  if ("ruins_explored_tiles" in user) {
    const { ruins_tile: tile } = user;
    const explored = JSON.parse(user.ruins_explored_tiles) ?? [tile];
    if (!explored.includes(0)) explored.push(0);
    const stats = JSON.parse(user.ruins_stats);
    const bonus = stats?.clearBonus;
    const completed = Boolean(
      bonus && typeof bonus === "object" && !Array.isArray(bonus),
    );
    const floor = {
      floorId: "floor-1",
      definitionVersion: 1,
      explored,
      enemies: JSON.parse(user.ruins_enemies) ?? [],
      discoveries: JSON.parse(user.ruins_discoveries) ?? [],
      completed,
    };
    if (completed) floor.clearBonus = bonus;
    if (tile !== null && (tile === 2 || explored.includes(2)))
      unlocks.push({ user_id: user.id, floor_id: "floor-2" });
    user.ruins_state =
      tile === null
        ? null
        : { version: 1, currentFloor: "floor-1", floors: [floor] };
    if (stats) delete stats.clearBonus;
    user.ruins_stats = stats;
    for (const key of [
      "ruins_enemy_pending",
      "ruins_explored_tiles",
      "ruins_enemies",
      "ruins_discoveries",
    ])
      delete user[key];
  } else {
    user.ruins_state = JSON.parse(user.ruins_state);
    user.ruins_stats = JSON.parse(user.ruins_stats);
  }
}

function read(file, fn) {
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    return fn(db);
  } finally {
    db.close();
  }
}

export function capture(files) {
  const game = read(files.DATABASE_URL, (db) => {
    const rows = (sql) => db.prepare(sql).all();
    const tables = new Set(
      rows("SELECT name FROM sqlite_schema WHERE type='table'").map(
        (r) => r.name,
      ),
    );
    const optional = (name) =>
      tables.has(name) ? rows("SELECT * FROM " + name) : [];
    const users = rows("SELECT * FROM users ORDER BY id");
    const unlocks = optional("ruins_floor_unlocks");
    for (const user of users) normalizeUser(user, unlocks);
    const inventory = rows("SELECT * FROM inventory ORDER BY id").map(
      (row) => ({ protected: 0, ...row }),
    );
    return {
      users,
      inventory,
      unlocks,
      bosses: optional("ruins_boss_victories"),
      orders: optional("commerce_orders"),
      fishing: rows("SELECT * FROM fishing_state"),
      abundance: rows("SELECT * FROM fishing_abundance"),
      catches: rows("SELECT * FROM fishing_catch_observations"),
      observations: rows("SELECT * FROM fishing_observations"),
    };
  });
  const sessions = read(files.SESSION_DB_PATH, (db) =>
    db
      .prepare("SELECT id,expires_at,data FROM sessions ORDER BY id")
      .all()
      .map((row) => [row.expires_at, digest(row)]),
  );
  return { game, sessions };
}

// Ask the reviewed compiled rule what the original slots and HP should
// become against the refreshed catalog. Never use the seed's resulting HP
// as the input. Only the isolated rehearsal child runs this code.
export function reconcile(original, directory, env) {
  const slots = original.users.map((u) => ({
    id: u.id,
    exp: u.exp,
    characterClass: u.character_class,
    hp: u.hp,
    equippedWeaponId: u.equipped_weapon_id,
    equippedArmorId: u.equipped_armor_id,
    equippedAccessoryId: u.equipped_accessory_id,
  }));
  const result = spawnSync(
    process.execPath,
    [
      "-e",
      `
 const {db}=require("./dist/db");
 // Pinned rehearsals also exercise releases with the flat service layout.
 const {reconcileEquipment} = require("node:fs").existsSync("./dist/services/inventory/equipment.js")
   ? require("./dist/services/inventory/equipment")
   : require("./dist/services/equipment");
 const players=JSON.parse(require("node:fs").readFileSync(0,"utf8"));
 process.stdout.write(JSON.stringify(players.map(player=>reconcileEquipment(player,db))));`,
    ],
    {
      cwd: directory,
      env,
      input: JSON.stringify(slots),
      timeout: 30000,
      encoding: "utf8",
    },
  );
  requireValid(result.status === 0);
  const changes = JSON.parse(result.stdout);
  requireValid(changes.length === slots.length);
  original.users.forEach((user, i) => {
    const expected = { ...slots[i], ...changes[i] };
    user.hp = expected.hp;
    user.equipped_weapon_id = expected.equippedWeaponId;
    user.equipped_armor_id = expected.equippedArmorId;
    user.equipped_accessory_id = expected.equippedAccessoryId;
  });
}

// Seed may supply the missing legacy combat profile, but cannot replace
// an existing observation, change the receipt, or choose a different catch.
export function allowBackfill(original, updated) {
  for (const state of original.fishing) {
    const revision = state.pending_hostile_revision;
    if (revision === null) continue;
    const matches = (row) =>
      row.user_id === state.user_id && row.revision === revision;
    if (original.observations.some(matches)) continue;
    const receipt = JSON.parse(state.latest_receipt);
    const row = updated.observations.find(matches);
    const hp = JSON.parse(row?.encounter ?? "null")?.enemy?.hp;
    requireValid(
      row?.status === "pending" &&
        row.created_at === null &&
        row.resolved_at === null &&
        row.reward === null &&
        receipt.version === 1 &&
        receipt.revision === revision &&
        receipt.outcome.kind === "hostile" &&
        row.creature_id === receipt.outcome.creatureId &&
        row.habitat_id === receipt.setup.habitatId &&
        digest(canonical(JSON.parse(row.setup))) ===
          digest(canonical(receipt.setup)) &&
        Number.isSafeInteger(hp) &&
        hp > 0,
    );
    original.observations.push(row);
  }
}

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, canonical(value[key])]),
    );
  return value;
}

export function effects({ game, sessions }) {
  const rows = Object.values(game).map((table) =>
    table.map((row) => digest(canonical(row))).sort(),
  );
  return { game: digest(rows), sessions };
}

export function verifyEffects(expected, actual) {
  const now = Date.now();
  const active = (state) => state.sessions.filter(([expiry]) => expiry > now);
  requireValid(
    expected.game === actual.game &&
      digest(active(expected)) === digest(active(actual)),
  );
}
