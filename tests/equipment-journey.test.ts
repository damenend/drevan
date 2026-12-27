import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { insertMultiStatGear } from "./multi-stat-gear";

async function startMiraJourney(cleanup: AsyncDisposableStack) {
  const directory = mkdtempSync(path.join(tmpdir(), "drevan-equipment-"));
  cleanup.defer(() => rmSync(directory, { recursive: true, force: true }));
  const originalDirectory = process.cwd();
  process.chdir(directory);
  cleanup.defer(() => process.chdir(originalDirectory));

  // Isolate dotenv, the game database and the in-memory session before app imports.
  const originalEnv = process.env;
  const databasePath = path.join(directory, "game.sqlite");
  process.env = {
    ...originalEnv,
    NODE_ENV: "test",
    HOST: "127.0.0.1",
    PORT: "3000",
    SESSION_SECRET: "disposable-equipment-test",
    SESSION_DB_PATH: "",
    DATABASE_URL: databasePath,
  };
  cleanup.defer(() => {
    process.env = originalEnv;
  });

  const sqlite = new Database(databasePath);
  cleanup.defer(() => {
    sqlite.close();
  });
  sqlite.pragma("foreign_keys = ON");
  migrate(drizzle(sqlite), {
    migrationsFolder: path.resolve(__dirname, "../drizzle"),
  });
  sqlite.exec(`
    INSERT INTO items (name, description, type, effect, effect_value, level)
    VALUES ('Lesser Potion', 'Starter', 'consumable', 'heal', 10, NULL),
           ('Revival Potion', 'Starter', 'consumable', 'revive', 1, NULL),
           ('Sword +1', 'Legacy', 'weapon', 'attack_power', 1, 1);
  `);
  const { sword, band } = insertMultiStatGear(sqlite);
  const legacySword = sqlite
    .prepare<[], number>("SELECT id FROM items WHERE name = 'Sword +1'")
    .pluck()
    .get()!;

  const { db } = await import("../src/db/index.js");
  cleanup.defer(() => {
    db.$client.close();
  });
  const { users } = await import("../src/db/schema.js");
  const { getEffectiveLoadout } =
    await import("../src/services/inventory/equipment.js");
  const { app } = await import("../src/app.js");
  const server = cleanup.use(app.listen(0, "127.0.0.1"));
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const origin = `http://127.0.0.1:${address.port}`;

  let cookie = "";
  async function post(route: string, fields: Record<string, string>) {
    const response = await fetch(origin + route, {
      method: "POST",
      redirect: "manual",
      headers: { origin, cookie },
      body: new URLSearchParams(fields),
    });
    await response.text();
    return response;
  }

  const signup = await post("/signup", {
    name: "Mira",
    email: "mira@example.test",
    avatarModel: "female",
    password: "test password",
    passwordConfirmation: "test password",
  });
  assert.equal(signup.headers.get("location"), "/game");
  const session = signup.headers.get("set-cookie");
  assert.ok(session);
  cookie = session.split(";")[0];

  sqlite.exec(`
    UPDATE users SET exp = 0, character_class = 'melee', hp = 5, gold = 100;
    DELETE FROM inventory;
    INSERT INTO inventory (user_id, item_id, quantity, protected)
      SELECT users.id, items.id, 3, 1 FROM users CROSS JOIN items
      WHERE items.name IN ('Test Multi Sword', 'Test Multi Band', 'Sword +1', 'Lesser Potion');
  `);

  async function readPage(target: URL) {
    const page = await fetch(target, {
      headers: { cookie },
      redirect: "manual",
    });
    assert.equal(page.status, 200);
    return page.text();
  }

  return {
    sqlite,
    db,
    users,
    getEffectiveLoadout,
    sword,
    band,
    legacySword,
    origin,
    post,
    readPage,
  };
}

test("Mira must qualify for her sword and keeps only HP her gear supports", async () => {
  // Release resources in reverse order, including when setup or a request fails.
  await using cleanup = new AsyncDisposableStack();
  const {
    sqlite,
    db,
    users,
    getEffectiveLoadout,
    sword,
    band,
    legacySword,
    origin,
    post,
    readPage,
  } = await startMiraJourney(cleanup);

  function assertSaved(
    hp: number,
    weapon: number | null,
    accessory: number | null,
  ) {
    assert.deepEqual(
      sqlite
        .prepare(
          `
      SELECT hp, equipped_weapon_id AS weapon, equipped_armor_id AS armor,
        equipped_accessory_id AS accessory FROM users
    `,
        )
        .get(),
      { hp, weapon, armor: null, accessory },
    );
    assert.deepEqual(
      sqlite
        .prepare(
          `
      SELECT name, quantity, protected FROM inventory JOIN items ON items.id = inventory.item_id
      ORDER BY name
    `,
        )
        .all(),
      ["Lesser Potion", "Sword +1", "Test Multi Band", "Test Multi Sword"].map(
        (name) => ({ name, quantity: 3, protected: 1 }),
      ),
    );
  }

  async function changeGear(
    action: "equip" | "unequip",
    itemId: number,
    message: string,
  ) {
    const response = await post("/game/inventory/" + action, {
      itemId: String(itemId),
    });
    assert.equal(response.status, 303);
    const location = response.headers.get("location");
    assert.ok(location);
    const target = new URL(location, origin);
    assert.equal(target.origin, origin);
    assert.equal(target.pathname, "/game");
    assert.equal(
      target.searchParams.get("view"),
      action === "equip" ? "inventory" : "equipment",
    );
    assert.equal(target.hash, "#inventory-result");
    assert.equal(target.searchParams.get("message"), message);
    const html = await readPage(target);
    assert.ok(html.includes(`<span>${message}</span>`));
    return html;
  }

  assertSaved(5, null, null);
  await changeGear("equip", sword, "Your level is too low to equip this item.");
  assertSaved(5, null, null);
  sqlite.exec("UPDATE users SET exp = 210, character_class = 'ranged'");
  await changeGear("equip", sword, "Your class cannot equip this item.");
  assertSaved(5, null, null);

  sqlite.exec("UPDATE users SET character_class = 'melee'");
  await changeGear("equip", sword, "Item equipped.");
  assertSaved(5, sword, null);
  const injured = await changeGear("equip", band, "Item equipped.");
  assertSaved(5, sword, band);
  assert.match(injured, /id="quarters-hp" min="0" max="36" value="5"/);
  const player = db.select().from(users).get()!;
  assert.deepEqual(getEffectiveLoadout(player, db).stats, {
    attackPower: 16,
    defense: 3,
    speed: 7,
    maxHp: 36,
  });

  // Repeating the equip request must not consume another copy or heal Mira.
  await changeGear("equip", band, "Item equipped.");
  assertSaved(5, sword, band);

  const healed = await post("/game/hospital", {});
  assert.equal(healed.status, 302);
  assert.equal(healed.headers.get("location"), "/game/hospital?healed=31");
  const sanctum = await readPage(new URL("/game/hospital?healed=31", origin));
  assert.match(sanctum, /Sanctum restored 31 HP\./);
  assertSaved(36, sword, band);
  const inventoryPage = new URL("/game?view=inventory", origin);
  const snapshot = () => sqlite.prepare("SELECT * FROM users").all();
  const before = snapshot();
  const preview = await readPage(inventoryPage);
  assert.match(preview, /Already equipped/);
  assert.match(preview, /If equipped instead of <strong>Test Multi Sword/);
  assert.match(preview, /−3 Attack Power/);
  assert.match(preview, /−3 Defense/);
  assert.match(preview, /−2 Speed/);
  assert.deepEqual(snapshot(), before);
  assertSaved(36, sword, band);
  const switched = await changeGear("equip", legacySword, "Item equipped.");
  assertSaved(36, legacySword, band);
  assert.match(switched, /id="quarters-hp" min="0" max="36" value="36"/);
  assert.deepEqual(
    getEffectiveLoadout(db.select().from(users).get()!, db).stats,
    { attackPower: 13, defense: 0, speed: 5, maxHp: 36 },
  );
  assert.match(
    await readPage(inventoryPage),
    /View stat changes.*for Test Multi Sword/,
  );
  sqlite.exec("UPDATE users SET character_class='ranged'");
  await changeGear("equip", sword, "Your class cannot equip this item.");
  assertSaved(36, legacySword, band);
  assert.doesNotMatch(
    await readPage(inventoryPage),
    /Stat changes for Test Multi Sword/,
  );
  const capped = await changeGear("unequip", band, "Item unequipped.");
  assertSaved(31, legacySword, null);
  assert.match(capped, /id="quarters-hp" min="0" max="31" value="31"/);
});
