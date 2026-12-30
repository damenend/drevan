import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { once } from "node:events";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, beforeEach, test, type TestContext } from "node:test";
import Database from "better-sqlite3";
import { insertMultiStatGear } from "./multi-stat-gear";
import { inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import {
  classWeapons,
  materials,
  ruinsEquipment,
  salvagerCharm,
} from "../src/db/ruins-loot-catalog";
import {
  emptyRuinsStats,
  type RuinsClearBonus,
  type RuinsSummaryItem,
} from "../src/services/ruins/summary";
import { mineralDeposits, shovel } from "../src/db/ruins-mining-catalog";
import { readExpedition, type RuinsState } from "../src/services/ruins/state";
import type { RuinsDiscovery } from "../src/services/ruins/discoveries";
import {
  getRuinsFloor,
  getSavedRuinsFloor,
} from "../src/services/ruins/floors";
import { getRuinsEncounter, ruinsEnemies } from "../src/services/ruins/map";
import { getGameDate } from "../src/utils/game-date";
import crypto from "node:crypto";
import { syncBuiltinESMExports } from "node:module";

const originalDirectory = process.cwd();
const testDirectory = mkdtempSync(path.join(tmpdir(), "drevan-routes-"));
let sqlite: Database.Database;
let applicationDatabase: Database.Database;
let server: Server;
let baseUrl: string;
let cookie: string;
const firstMaterialId = 20;
const account = {
  name: "test-adventurer",
  email: "test@example.test",
  password: "test password",
  passwordConfirmation: "test password",
  avatarModel: "female",
};

before(async () => {
  // Pin the environment and path before importing anything that opens SQLite.
  mkdirSync(path.join(testDirectory, "data"));
  process.chdir(testDirectory);
  process.env.NODE_ENV = "test";
  process.env.HOST = "127.0.0.1";
  process.env.PORT = "3000";
  process.env.SESSION_SECRET = "drevan-route-test-secret";
  process.env.DATABASE_URL = path.join(testDirectory, "data/game.sqlite");
  process.env.SESSION_DB_PATH = "";
  // A stale local opt-in must leave the retired route unavailable.
  process.env.ENABLE_DEV_ADMIN = "true";

  sqlite = new Database("data/game.sqlite");
  sqlite.pragma("foreign_keys = ON");
  migrate(drizzle(sqlite), {
    migrationsFolder: path.resolve(__dirname, "../drizzle"),
  });
  sqlite.exec(`
    INSERT INTO items (id, name, description, price, type, effect, effect_value, level)
    VALUES (1, 'Lesser Potion', 'Test potion', 5, 'consumable', 'heal', 10, NULL),
           (2, 'Sword +1', 'Test sword', 100, 'weapon', 'attack_power', 1, 1),
           (3, 'Murkfin', 'Test fish', NULL, 'fish', NULL, NULL, NULL),
           (4, 'Recall Beacon', 'Test utility', NULL, 'utility', NULL, NULL, NULL),
           (5, 'Revival Potion', 'Test revival potion', 25, 'consumable', 'revive', 1, NULL);
    UPDATE items SET sell_price = 50 WHERE id = 2;
    UPDATE items SET sell_price = 1 WHERE id = 3;
  `);

  const insertMaterial = sqlite.prepare(`
    INSERT INTO items (id, name, description, type, sell_price, image)
    VALUES (?, ?, ?, 'material', ?, '/images/material-placeholder.webp')
  `);
  for (const [index, item] of materials.entries()) {
    insertMaterial.run(
      firstMaterialId + index,
      item.name,
      "Test material",
      item.sellPrice,
    );
  }

  const insertEquipment = sqlite.prepare(`
    INSERT INTO items (name, description, type, effect, effect_value, sell_price, price, level)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const item of ruinsEquipment) {
    insertEquipment.run(
      item.name,
      "Test equipment",
      item.type,
      item.effect,
      item.effectValue,
      item.sellPrice,
      item.price,
      item.level,
    );
  }

  applicationDatabase = (await import("../src/db/index.js")).db.$client;
  const { app } = await import("../src/app.js");
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  const signup = await post("/signup", account, "");
  assert.equal(signup.headers.get("location"), "/game");
  assert.equal(player().gold, 125);
  assert.equal(player().hp, 25);
  assert.deepEqual(
    sqlite
      .prepare(
        "SELECT legacy_unspent_points, character_class FROM users WHERE email = ?",
      )
      .get(account.email),
    { legacy_unspent_points: null, character_class: "unaligned" },
  );
  assert.deepEqual(ownedItems(), [
    { item_id: 1, quantity: 3 },
    { item_id: 5, quantity: 1 },
  ]);
  cookie = sessionCookie(signup);
});

after(async () => {
  if (server?.listening) {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
  applicationDatabase?.close();
  sqlite?.close();
  process.chdir(originalDirectory);
  rmSync(testDirectory, { recursive: true, force: true });
});

beforeEach(() => {
  sqlite.exec(`
    DELETE FROM crafting_goals;
    DELETE FROM commerce_orders;
    DELETE FROM inventory;
    DELETE FROM ruins_floor_unlocks;
    DELETE FROM ruins_boss_victories;
    DELETE FROM fishing_state;
    DELETE FROM fishing_abundance;
    DELETE FROM fishing_observations;
    DELETE FROM fishing_catch_observations;
    UPDATE users SET gold = 100, hp = 25, character_class = 'unaligned',
      exp = 0, aptitude_luck = 0, aptitude_dexterity = 0, aptitude_endurance = 0, aptitude_revision = 0, equipped_weapon_id = NULL, equipped_armor_id = NULL, equipped_accessory_id = NULL,
      fishing_casts_used = 0, fishing_cast_date = NULL,
      ruins_tile = NULL, ruins_revision = 0, recall_date = NULL,
      ruins_state = NULL, ruins_gold_claim_date = NULL,
      ruins_stats = NULL, ruins_summary = NULL;
  `);
});

function sessionCookie(response: Pick<Response, "headers">) {
  const header = response.headers.get("set-cookie");
  assert.ok(header);
  return header.split(";")[0];
}

/** Returns the rendered HTML and leaves redirects for the caller to inspect. */
async function request(route: string, options: RequestInit = {}) {
  const response = await fetch(baseUrl + route, {
    redirect: "manual",
    ...options,
  });
  const html = await response.text();
  return { status: response.status, headers: response.headers, html };
}

/** Posts as the signed-in player by default. Pass an empty cookie for guests. */
function post(
  route: string,
  body: object | URLSearchParams = {},
  session = cookie,
) {
  const form = body instanceof URLSearchParams;
  return request(route, {
    method: "POST",
    headers: {
      cookie: session,
      origin: baseUrl,
      "content-type": form
        ? "application/x-www-form-urlencoded"
        : "application/json",
    },
    body: form ? body : JSON.stringify(body),
  });
}

async function sellThroughReview(category = "all", page = 1) {
  const query = `?view=sell&category=${category}&page=${page}`;
  const screen = await request("/game/store" + query, { headers: { cookie } });
  const { html } = screen;
  const bulk = /name="bulk" value="([^"]+)"/.exec(html)?.[1];
  if (!bulk) {
    assert.match(html, /No items match|nothing available/i);
    return screen;
  }
  const review = await post("/game/store/bulk/review" + query, { bulk });
  const pageResult = await followAction(review);
  assert.match(pageResult.html, /Confirm sale/);
  const confirmation = await post("/game/store/bulk/confirm" + query, {
    order: bulk.split(".")[0],
  });
  assert.equal(
    confirmation.headers.get("location"),
    review.headers.get("location"),
  );
  assert.match((await followAction(confirmation)).html, /Sale complete/);
  return confirmation;
}

async function purchaseToken() {
  const { html } = await request("/game/store", { headers: { cookie } });
  const token = /name="review" value="([^"]+)"/.exec(html)?.[1];
  assert.ok(token);
  return token;
}

async function manualThroughReview(route: string, body: object) {
  const { html } = await request("/game/store?view=sell", {
    headers: { cookie },
  });
  const review = /name="review" value="([^"]+)"/.exec(html)![1];
  if (body instanceof URLSearchParams) body.set("review", review);
  const response = await post(
    route.replace("/sell", "/manual/review"),
    body instanceof URLSearchParams ? body : { ...body, review },
  );
  if (response.status !== 303) return response;
  assert.match((await followAction(response)).html, /Confirm sale/);
  return post(route.replace("/sell", "/manual/confirm"), {
    order: review.split(".")[0],
  });
}

async function buyThroughReview(route: string, body: object) {
  const review = await purchaseToken();
  if (body instanceof URLSearchParams) body.set("review", review);
  const response = await post(
    route.replace("/store", "/store/review"),
    body instanceof URLSearchParams ? body : { ...body, review },
  );
  const location = response.headers.get("location") ?? "";
  const order = new URL(location, baseUrl).searchParams.get("order");
  if (!order) return response;
  const page = await followAction(response);
  assert.match(page.html, /Confirm purchase/);
  return post(route.replace("/store", "/store/confirm"), { order });
}

/** Follows a gameplay action's result page as the signed-in player. */
async function followAction(response: Awaited<ReturnType<typeof post>>) {
  assert.equal(response.status, 303);
  const location = response.headers.get("location");
  assert.ok(location);
  assert.match(location, /^\/game(?:[/?#]|$)/);
  return request(location, { headers: { cookie } });
}

function player() {
  const row = sqlite
    .prepare<
      [string],
      {
        gold: number;
        hp: number;
        equipped_weapon_id: number | null;
        fishing_casts_used: number;
      }
    >(
      `SELECT gold, hp, equipped_weapon_id, fishing_casts_used
       FROM users WHERE email = ?`,
    )
    .get(account.email);
  assert.ok(row);
  return row;
}

function playerClass() {
  const row = sqlite
    .prepare<[string], { character_class: string }>(
      "SELECT character_class FROM users WHERE email = ?",
    )
    .get(account.email);
  assert.ok(row);
  return row.character_class;
}

function ownedItems() {
  return sqlite
    .prepare<[], { item_id: number; quantity: number }>(
      "SELECT item_id, quantity FROM inventory ORDER BY item_id",
    )
    .all();
}

test("game routes require sign-in and sign-in replaces the session", async () => {
  const guest = await request("/game/users");
  assert.equal(guest.headers.get("location"), "/");
  const duplicate = await post(
    "/signup",
    {
      ...account,
      name: account.name.toUpperCase(),
      email: "other@example.test",
    },
    "",
  );
  assert.equal(duplicate.status, 409);

  const login = await post("/login", account);
  const newCookie = sessionCookie(login);
  assert.notEqual(newCookie, cookie);
  assert.equal((await request("/game", { headers: { cookie } })).status, 302);
  cookie = newCookie;

  const home = await request("/game", { headers: { cookie } });
  assert.equal(home.status, 200);
  assert.match(home.html, /Test-Adventurer/);
  assert.match(home.html, /drevan-avatar-female\.webp/);
  assert.equal(
    (await request("/game/users/1", { headers: { cookie } })).status,
    200,
  );
  const missingProfile = await request("/game/users/999", {
    headers: { cookie },
  });
  assert.equal(missingProfile.status, 404);
  assert.ok(
    missingProfile.html.includes(
      '<a href="/game/users">Back to The Registry</a>',
    ),
  );
});

test("homepage renders only the requested authentication form", async () => {
  const login = await request("/");
  assert.equal(login.status, 200);
  assert.match(login.html, /action="\/login"/);
  assert.doesNotMatch(login.html, /action="\/signup"/);

  const signup = await request("/?view=register");
  assert.equal(signup.status, 200);
  assert.match(signup.html, /href="\/\?view=register" aria-current="page"/);
  assert.match(signup.html, /action="\/signup"/);
  assert.doesNotMatch(signup.html, /action="\/login"/);
  assert.match(
    signup.html,
    /<input\b(?=[^>]*\svalue="male")(?=[^>]*\schecked(?:="")?(?=\s|\/?>))[^>]*>/,
  );
});

test("signup errors restore safe values and identify the affected field", async () => {
  const signup = await post(
    "/signup",
    new URLSearchParams({ ...account, passwordConfirmation: "different" }),
    "",
  );
  assert.equal(signup.status, 400);
  assert.match(signup.html, /action="\/signup"/);
  assert.match(
    signup.html,
    /id="signup-passwordConfirmation"[^>]*aria-invalid="true"/,
  );
  assert.match(signup.html, /Passwords must match/);
  assert.match(
    signup.html,
    /<input\b(?=[^>]*\svalue="female")(?=[^>]*\schecked(?:="")?(?=\s|\/?>))[^>]*>/,
  );
  assert.ok(signup.html.includes(`value="${account.name}"`));
  assert.ok(signup.html.includes(`value="${account.email}"`));
  assert.ok(!signup.html.includes(account.password));
});

test("an incorrect password does not create an authenticated session", async () => {
  const login = await post(
    "/login",
    { ...account, password: "wrong password" },
    "",
  );
  assert.equal(login.status, 401);
  assert.match(login.html, /action="\/login"/);
  assert.match(login.html, /Invalid email or password/);
  assert.ok(!login.html.includes("wrong password"));
  assert.equal(login.headers.get("set-cookie"), null);
});

test("account forms reject cross-origin requests before changing session or account state", async () => {
  const accountCount = sqlite.prepare("SELECT count(*) FROM users").pluck();
  const before = accountCount.get();
  const signup = {
    ...account,
    name: "Another Adventurer",
    email: "another@example.test",
  };
  for (const [route, body, session] of [
    ["/login", account, ""],
    ["/signup", signup, ""],
    ["/logout", {}, cookie],
  ] as const) {
    const response = await request(route, {
      method: "POST",
      headers: {
        cookie: session,
        origin: "https://other.example.test",
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
    });
    assert.equal(response.status, 403, route);
    assert.equal(response.headers.get("set-cookie"), null, route);
  }
  assert.equal(accountCount.get(), before);
  assert.equal((await request("/game", { headers: { cookie } })).status, 200);
});

test("signup rolls back the account when starter supplies cannot be saved", async (t) => {
  const email = "failed-signup@example.test";
  t.mock.method(console, "error", () => {});
  sqlite.exec(`
    CREATE TRIGGER fail_starter_supplies BEFORE INSERT ON inventory
    BEGIN
      SELECT RAISE(ABORT, 'Test starter supply write failure');
    END;
  `);

  try {
    const signup = await post(
      "/signup",
      { ...account, name: "New Adventurer", email },
      "",
    );
    assert.equal(signup.status, 500);
    assert.equal(signup.headers.get("set-cookie"), null);
    assert.equal(
      sqlite.prepare("SELECT id FROM users WHERE email = ?").get(email),
      undefined,
    );
  } finally {
    sqlite.exec("DROP TRIGGER fail_starter_supplies;");
  }
});

test("Nexaris links to each location using its display name", async () => {
  const headers = { cookie };
  const message = "<b>Expedition feedback</b>";
  const nexaris = await request(
    `/game/nexaris?message=${encodeURIComponent(message)}`,
    { headers },
  );
  assert.equal(nexaris.status, 200);
  assert.equal(nexaris.headers.get("cache-control"), "no-store");
  assert.match(nexaris.headers.get("content-type") ?? "", /^text\/html\b/);
  assert.match(nexaris.html, /^<!doctype html>/i);
  assert.equal(nexaris.html.match(/<!doctype html>/gi)?.length, 1);
  assert.equal(nexaris.html.match(/<main\b/g)?.length, 1);
  assert.match(nexaris.html, /href="\/game\/nexaris" aria-current="page"/);
  assert.doesNotMatch(nexaris.html, /href="\/game\/admin"/);
  assert.match(nexaris.html, /&lt;b&gt;Expedition feedback&lt;\/b&gt;/);
  assert.ok(!nexaris.html.includes(message));

  for (const [route, name] of [
    ["/game", "The Quarters"],
    ["/game/arena", "Dominion"],
    ["/game/store", "Curious Emporium"],
    ["/game/crafting", "The Artificer"],
    ["/game/hospital", "Sanctum"],
    ["/game/users", "The Registry"],
    ["/game/reliquary", "The Reliquary"],
    ["/game/fishing", "The Driftwater"],
  ]) {
    assert.ok(nexaris.html.includes(`href="${route}">${name}</a>`));
    const location = await request(route, { headers });
    assert.equal(location.status, 200, route);
    assert.ok(location.html.includes(`<title>${name} | Drevan</title>`));
    assert.match(location.html, /href="\/game"[^>]*>The Quarters<\/a>/);
    assert.match(location.html, new RegExp(`<h1[^>]*>${name}</h1>`));
  }
});

test("The Conclave opens at level 3 and permits free class changes outside expeditions", async (t) => {
  const headers = { cookie };
  sqlite.exec("UPDATE users SET exp = 209");
  const locked = await request("/game/conclave", { headers });
  assert.equal(locked.status, 200);
  assert.doesNotMatch(locked.html, /name="characterClass"/);
  assert.match(locked.html, /Class selection opens at level 3/);
  const quarters = await request("/game", { headers });
  assert.match(quarters.html, /Class selection opens at level 3/);
  assert.doesNotMatch(quarters.html, /Choose a class at The Conclave/);

  const tooLow = await post("/game/conclave", { characterClass: "vanguard" });
  assert.equal(tooLow.headers.get("location"), "/game/conclave?err=true");
  assert.equal(playerClass(), "unaligned");

  sqlite.exec("UPDATE users SET exp = 200");
  t.mock.method(Math, "random", () => 0.99);
  const levelUp = await followAction(
    await post("/game/training", { level: 1 }),
  );
  assert.match(levelUp.html, /You reached level 3/);
  assert.equal(ruinsState().exp, 210);
  assert.equal(playerClass(), "unaligned");
  const unlocked = await request("/game", { headers });
  assert.match(
    unlocked.html,
    /href="\/game\/conclave">Choose a class at The Conclave/,
  );
  const available = await request("/game/conclave", { headers });
  assert.match(available.html, /name="characterClass"/);
  assert.match(
    available.html,
    /<input\b(?=[^>]*\svalue="vanguard")(?=[^>]*\srequired(?:="")?(?=\s|\/?>))[^>]*>/,
  );
  assert.match(available.html, />Vanguard</);
  assert.match(available.html, />Ranger</);
  assert.match(available.html, />Arcanist</);
  assert.match(available.html, /Reduces incoming attack damage by 10%/);
  assert.match(available.html, /Ignores 25% of the target/);
  assert.match(available.html, /20% chance to deal 25% more damage/);
  assert.doesNotMatch(available.html, />Melee<|>Ranged<|>Caster</);

  for (const characterClass of [undefined, "unaligned", "melee", "invalid"]) {
    const rejected = await post("/game/conclave", { characterClass });
    assert.equal(rejected.headers.get("location"), "/game/conclave?err=true");
    assert.equal(playerClass(), "unaligned");
  }

  sqlite.exec(
    "INSERT INTO inventory (user_id, item_id, quantity) VALUES (1, 2, 2)",
  );
  await post("/game/inventory/equip", { itemId: 2 });
  const beforeChoice = player();
  assert.equal(beforeChoice.equipped_weapon_id, 2);
  const selected = await post("/game/conclave", {
    characterClass: "vanguard",
  });
  assert.equal(selected.headers.get("location"), "/game/conclave?update=true");
  assert.equal(playerClass(), "melee");
  const meleeQuarters = await request("/game", { headers });
  assert.match(meleeQuarters.html, /Level 3 · Vanguard/);
  assert.deepEqual(player(), beforeChoice);
  const unchanged = await post("/game/conclave", {
    characterClass: "vanguard",
  });
  assert.equal(
    unchanged.headers.get("location"),
    "/game/conclave?unchanged=true",
  );
  assert.equal(playerClass(), "melee");

  await enterWithFixtureCaches();
  const blocked = await post("/game/conclave", { characterClass: "arcanist" });
  assert.match(blocked.headers.get("location") ?? "", /^\/game\/ruins/);
  assert.equal(playerClass(), "melee");
  await explore("exit");

  const beforeChange = player();
  const ownedBeforeChange = ownedItems();
  const changed = await post("/game/conclave", { characterClass: "arcanist" });
  assert.equal(changed.headers.get("location"), "/game/conclave?update=true");
  assert.equal(playerClass(), "caster");
  assert.deepEqual(player(), beforeChange);
  assert.deepEqual(ownedItems(), ownedBeforeChange);
  assert.equal(ruinsState().exp, 210);
  const casterQuarters = await request("/game", { headers });
  assert.match(casterQuarters.html, /Level 3 · Arcanist/);
  assert.match(casterQuarters.html, /<dt>Attack Power<\/dt>\s*<dd>\s*13<span/);
  assert.doesNotMatch(casterQuarters.html, /Attribute Point/);
  for (const route of [
    "/game/progression",
    "/game/conclave/reset-attributes",
  ]) {
    assert.equal((await post(route, {})).status, 404);
  }
});

test("the retired Admin route uses the game guards and leaves character state intact", async () => {
  const route = "/game/admin";
  const stats = { exp: 210, gold: 1 };
  const baseline = { ...player(), exp: ruinsState().exp };
  const guest = await request(route);
  assert.equal(guest.headers.get("location"), "/");
  assert.equal((await post(route, { stats }, "")).headers.get("location"), "/");

  const unknown = await request("/game/unknown-location", {
    headers: { cookie },
  });
  for (const response of [
    await request(route, { headers: { cookie } }),
    await post(route, { stats }),
  ]) {
    assert.equal(response.status, 404);
    assert.equal(response.html, unknown.html);
  }
  assert.equal(
    (await request(route, { method: "POST", headers: { cookie } })).status,
    403,
  );
  assert.deepEqual({ ...player(), exp: ruinsState().exp }, baseline);
});

test("equipment reconciliation clamps HP to the prospective level and preserves defeat", async () => {
  const { reconcileEquipment } =
    await import("../src/services/inventory/equipment.js");
  const database = drizzle(sqlite);
  const loadout = {
    id: 1,
    characterClass: "unaligned",
    equippedWeaponId: null,
    equippedArmorId: null,
    equippedAccessoryId: null,
  } as const;
  assert.deepEqual(
    reconcileEquipment({ ...loadout, exp: 210, hp: 25 }, database),
    { hp: 25 },
  );
  assert.deepEqual(
    reconcileEquipment({ ...loadout, exp: 0, hp: 31 }, database),
    { hp: 25 },
  );
  assert.deepEqual(
    reconcileEquipment({ ...loadout, exp: 210, hp: 0 }, database),
    { hp: 0 },
  );
  // A catalog ID alone cannot supply a missing copy or fill the wrong slot.
  const injured = { ...loadout, exp: 210, hp: 5 };
  assert.deepEqual(
    reconcileEquipment({ ...injured, equippedWeaponId: 2 }, database),
    { equippedWeaponId: null, hp: 5 },
  );
  sqlite.exec("INSERT INTO inventory (user_id,item_id,quantity) VALUES(1,2,1)");
  assert.deepEqual(
    reconcileEquipment({ ...injured, equippedArmorId: 2 }, database),
    { equippedArmorId: null, hp: 5 },
  );
});

test("profiles and encounters follow the current class after changes", async (t) => {
  sqlite.exec("UPDATE users SET exp = 210, hp = 31");
  sqlite.exec(`
    INSERT INTO items (id, name, description, type, level, equipment_modifiers)
      VALUES (800, 'Surge Fixture', 'Fixture', 'accessory', 3,
        '[{"effect":"arcane_surge_chance_bonus","value":500}]'),
             (801, 'Greater Surge Fixture', 'Fixture', 'accessory', 3,
        '[{"effect":"arcane_surge_chance_bonus","value":1000}]');
    INSERT INTO inventory (user_id, item_id, quantity) VALUES (1, 800, 3), (1, 801, 1);
  `);
  t.after(() =>
    sqlite.exec(`
    UPDATE users SET equipped_accessory_id = NULL WHERE equipped_accessory_id IN (800, 801);
    DELETE FROM inventory WHERE item_id IN (800, 801);
    DELETE FROM items WHERE id IN (800, 801);
  `),
  );
  await post("/game/inventory/equip", { itemId: 800 });
  assert.match(
    (await request("/game?view=equipment", { headers: { cookie } })).html,
    /\+5% Surge Chance/,
  );
  const random = t.mock.method(Math, "random", () => 0.99);
  const profile = async () =>
    (await request("/game/users/1", { headers: { cookie } })).html;
  const train = async (level = 1) =>
    (await followAction(await post("/game/training", { level }))).html;

  assert.match(await profile(), /<dt>Combat passive<\/dt>\s*<dd>None/);

  await post("/game/conclave", { characterClass: "vanguard" });
  assert.match(
    await profile(),
    /<dt>Combat passive<\/dt>\s*<dd>\s*Iron Resolve/,
  );
  assert.match(await train(5), /Iron Resolve \(−1 damage taken\)/);

  random.mock.mockImplementation(() => 0.075);
  await post("/game/conclave", { characterClass: "ranger" });
  assert.match(
    await profile(),
    /<dt>Combat passive<\/dt>\s*<dd>\s*Piercing Shot/,
  );
  const rangerBattle = await train();
  assert.doesNotMatch(rangerBattle, /Critical hit|Precision/);

  await post("/game/conclave", { characterClass: "arcanist" });
  assert.match(
    await profile(),
    /<dt>Combat passive<\/dt>\s*<dd>\s*Arcane Surge/,
  );
  assert.match(
    await profile(),
    /25% chance \(20% base \+ 5 percentage points from equipment\)/,
  );
  assert.match(
    (await request("/game", { headers: { cookie } })).html,
    /25% chance/,
  );
  assert.match(
    (await request("/game/conclave", { headers: { cookie } })).html,
    /25% chance/,
  );
  await post("/game/inventory/equip", { itemId: 801 });
  assert.match(await profile(), /30% chance/);
  await post("/game/inventory/unequip", { itemId: 801 });
  assert.match(await profile(), /20% chance to deal/);
  random.mock.mockImplementation(() => 0.22);
  assert.doesNotMatch(await train(), /Arcane Surge \(\+/);
  await post("/game/inventory/equip", { itemId: 800 });
  const arcanistBattle = await train();
  const surge = /Arcane Surge \(\+\d+ damage\)/;
  assert.match(arcanistBattle, surge);
  assert.doesNotMatch(arcanistBattle, /Precision \(made this hit critical\)/);

  sqlite.exec("UPDATE users SET character_class = 'unaligned'");
  assert.match(await profile(), /<dt>Combat passive<\/dt>\s*<dd>None/);
  assert.doesNotMatch(await train(), /Arcane Surge|Piercing Shot|Iron Resolve/);

  await post("/game/conclave", { characterClass: "arcanist" });
  sqlite.exec("UPDATE users SET hp = 31");
  await reachScavenger();
  await explore("move", 9);
  assert.match((await viewRuins()).html, surge);
});

test("Dominion and The Ruins use the same calculated player Attack Power", async (t) => {
  sqlite.exec(`
    UPDATE users SET equipped_weapon_id = 2, character_class = 'melee';
    INSERT INTO inventory (user_id, item_id, quantity) SELECT id, 2, 1 FROM users;
  `);
  t.mock.method(Math, "random", () => 0.1);
  const playerHit =
    /<td class="battle-actor battle-actor--player">[^<]+<\/td>\s*<td class="battle-log__target">[^<]+<\/td>\s*<td class="battle-log__damage">6<\/td>\s*<td class="text-muted">—<\/td>/;
  const dominion = await request("/game/arena", { headers: { cookie } });
  assert.match(dominion.html, /<dt>Attack Power<\/dt>\s*<dd>11<\/dd>/);
  assert.match(
    dominion.html,
    /id="dominion-status-hp"[^>]*max="25"[^>]*value="25"/,
  );
  assert.match(
    dominion.html,
    /id="dominion-status-xp"[^>]*max="60"[^>]*value="0"/,
  );
  assert.match(
    (await followAction(await post("/game/training", { level: 1 }))).html,
    playerHit,
  );
  await reachScavenger();
  await explore("move", 9);
  assert.match((await viewRuins()).html, playerHit);
});

function copyLegacyMigrations(firstPendingTag: string) {
  const repositoryFolder = path.resolve(__dirname, "../drizzle");
  const migrationsFolder = repositoryFolder;
  const legacyFolder = mkdtempSync(path.join(testDirectory, firstPendingTag));
  mkdirSync(path.join(legacyFolder, "meta"), { recursive: true });
  const journal = JSON.parse(
    readFileSync(path.join(migrationsFolder, "meta/_journal.json"), "utf8"),
  ) as {
    entries: { tag: string }[];
  };
  const firstPending = journal.entries.findIndex(
    ({ tag }) => tag === firstPendingTag,
  );
  assert.ok(firstPending > 0);
  journal.entries = journal.entries.slice(0, firstPending);
  for (const entry of journal.entries) {
    const migration = entry.tag + ".sql";
    copyFileSync(
      path.join(migrationsFolder, migration),
      path.join(legacyFolder, migration),
    );
  }
  writeFileSync(
    path.join(legacyFolder, "meta/_journal.json"),
    JSON.stringify(journal),
  );

  return { migrationsFolder, legacyFolder };
}

test("V2 upgrade archives legacy points, caps HP and preserves an active expedition", () => {
  const { legacyFolder } = copyLegacyMigrations("0020_natural_progression");
  const { legacyFolder: migrationsFolder } = copyLegacyMigrations(
    "0027_ruins_multi_floor",
  );
  const legacy = new Database(":memory:");
  try {
    const database = drizzle(legacy);
    migrate(database, { migrationsFolder: legacyFolder });
    legacy.exec(`
      INSERT INTO users (id, name, email, password_hash, exp, hp, fortitude, fortitude_points,
        strength_points, character_class, ruins_tile, ruins_revision, ruins_enemies, ruins_summary)
      VALUES (1, 'Old Adventurer', 'legacy-v1@example.test', 'fixture', 6300, 70, 20, 2,
        1, 'melee', 1, 8, '[{"enemyId":"vault-scavenger","tile":2}]', NULL),
        (2, 'Earlier Report', 'report-v1@example.test', 'fixture', 60, 0, 5, 0,
        0, 'unaligned', NULL, 9, NULL, '{"outcome":"defeat","remainingHp":0,"maximumHp":40}');
    `);
    legacy.exec("UPDATE users SET exp = -1 WHERE id = 2");
    assert.throws(
      () => migrate(database, { migrationsFolder }),
      (error: unknown) =>
        error instanceof Error &&
        error.cause instanceof Error &&
        /v2_progression_requires_safe_integers/.test(error.cause.message),
    );
    assert.equal(
      legacy.prepare("SELECT hp FROM users WHERE id = 1").pluck().get(),
      70,
    );
    legacy.exec("UPDATE users SET exp = 60 WHERE id = 2");
    migrate(database, { migrationsFolder });
    const readBalances = () =>
      legacy
        .prepare(
          "SELECT id, exp, hp, legacy_unspent_points FROM users ORDER BY id",
        )
        .all();
    assert.deepEqual(readBalances(), [
      { id: 1, exp: 6300, hp: 52, legacy_unspent_points: 6 },
      { id: 2, exp: 60, hp: 0, legacy_unspent_points: 1 },
    ]);
    assert.deepEqual(
      legacy
        .prepare(
          "SELECT character_class AS class, ruins_tile AS tile, ruins_revision AS revision, ruins_enemies AS enemies FROM users WHERE id = 1",
        )
        .get(),
      {
        class: "melee",
        tile: 1,
        revision: 8,
        enemies: '[{"enemyId":"vault-scavenger","tile":2}]',
      },
    );
    assert.equal(
      legacy
        .prepare("SELECT ruins_summary FROM users WHERE id = 2")
        .pluck()
        .get(),
      '{"outcome":"defeat","remainingHp":0,"maximumHp":40}',
    );
    legacy.exec("UPDATE users SET exp = 5148000 WHERE id = 1");
    migrate(database, { migrationsFolder });
    assert.deepEqual(readBalances()[0], {
      id: 1,
      exp: 5148000,
      hp: 52,
      legacy_unspent_points: 6,
    });
  } finally {
    legacy.close();
  }
});

test("Fortitude migration preserves spent HP points and current health", () => {
  const { migrationsFolder, legacyFolder } =
    copyLegacyMigrations("0011_fortitude");
  const legacy = new Database(":memory:");
  try {
    const database = drizzle(legacy);
    migrate(database, { migrationsFolder: legacyFolder });
    legacy.pragma("foreign_keys = ON");
    legacy.exec(`
      INSERT INTO users (name, email, password_hash, hp, max_hp, max_hp_points, speed, speed_points, exp)
      VALUES ('Legacy', 'legacy@example.test', 'fixture', 12, 25, 2, 7, 1, 480),
             ('Custom', 'custom@example.test', 'fixture', 29, 23, 2, 5, 0, 210);
      INSERT INTO items (name, description, type, effect, effect_value)
      VALUES ('Test item', 'Fixture', 'weapon', 'strength', 1);
      UPDATE users SET equipped_weapon_id = 1 WHERE id = 1;
      INSERT INTO inventory (user_id, item_id, quantity) VALUES (1, 1, 3);
    `);
    migrate(database, { migrationsFolder });
    const migrated = legacy
      .prepare(
        "SELECT hp, fortitude, fortitude_points, agility, agility_points, speed, speed_points, character_class, exp, legacy_unspent_points FROM users ORDER BY id",
      )
      .all();
    assert.deepEqual(migrated, [
      {
        hp: 12,
        fortitude: 5,
        fortitude_points: 2,
        agility: 7,
        agility_points: 1,
        speed: 8,
        speed_points: 0,
        character_class: "unaligned",
        exp: 480,
        legacy_unspent_points: 0,
      },
      {
        hp: 28,
        fortitude: 4,
        fortitude_points: 2,
        agility: 5,
        agility_points: 0,
        speed: 5,
        speed_points: 0,
        character_class: "unaligned",
        exp: 210,
        legacy_unspent_points: 0,
      },
    ]);
    assert.deepEqual(
      legacy.prepare("SELECT user_id, item_id, quantity FROM inventory").all(),
      [{ user_id: 1, item_id: 1, quantity: 3 }],
    );
    assert.deepEqual(
      legacy
        .prepare(
          "SELECT equipped_weapon_id, effect, effect_value FROM users JOIN items ON items.id = users.equipped_weapon_id",
        )
        .get(),
      { equipped_weapon_id: 1, effect: "attack_power", effect_value: 1 },
    );
    assert.deepEqual(legacy.pragma("foreign_key_check"), []);
  } finally {
    legacy.close();
  }
});

test("Emporium charges catalog prices and rejects invalid or unaffordable carts", async () => {
  const store = await request("/game/store", { headers: { cookie } });
  assert.equal(store.status, 200);
  assert.match(store.html, /Lesser Potion/);
  assert.doesNotMatch(store.html, /Murkfin/);

  const initial = player();
  for (const items of [
    { "item-1": [2] },
    { "item-1": 2, "item-3": 1 },
    { "1": 2 },
  ]) {
    await buyThroughReview("/game/store", { items });
    assert.deepEqual(player(), initial);
    assert.deepEqual(ownedItems(), []);
  }

  const tooExpensive = await buyThroughReview("/game/store", {
    items: { "item-1": 1, "item-2": 1 },
  });
  assert.match(tooExpensive.html, /You do not have enough gold/);
  assert.deepEqual(player(), initial);
  assert.deepEqual(ownedItems(), []);

  await buyThroughReview(
    "/game/store",
    new URLSearchParams({ "items[item-1]": "2", price: "0" }),
  );
  await buyThroughReview("/game/store", { items: { "item-1": 1 } });
  assert.deepEqual(ownedItems(), [{ item_id: 1, quantity: 3 }]);
  assert.equal(player().gold, 85);
});

test("Emporium filters purchase stock and keeps the selected category at checkout", async () => {
  const shop = (category: string) =>
    request(`/game/store?category=${category}`, { headers: { cookie } });
  const weapons = (await shop("weapon")).html;
  assert.match(weapons, /category=weapon#buy-heading" aria-current="page"/);
  assert.match(weapons, /action="\/game\/store\/review\?category=weapon"/);
  assert.match(weapons, / of Sword \+1/);
  assert.doesNotMatch(weapons, / of Lesser Potion| of Armor \+2/);
  assert.match((await shop("armor")).html, / of Armor \+2/);
  assert.match((await shop("consumables")).html, / of Lesser Potion/);
  assert.match(
    (await shop("unknown")).html,
    /href="\/game\/store#buy-heading" aria-current="page"/,
  );

  for (const category of ["materials", "other", "constructor"]) {
    assert.match(
      (await shop(category)).html,
      /href="\/game\/store#buy-heading" aria-current="page"/,
    );
  }
  const checkout = "/game/store?category=weapon";
  const empty = await buyThroughReview(checkout, {});
  assert.equal(
    empty.headers.get("location"),
    "/game/store?err=quantity&category=weapon",
  );
  const order = await buyThroughReview(checkout, { items: { "item-2": 1 } });
  assert.match(
    order.headers.get("location")!,
    /^\/game\/store\?order=[a-f0-9]{32}&category=weapon$/,
  );
  assert.deepEqual(ownedItems(), [{ item_id: 2, quantity: 1 }]);
  assert.equal(player().gold, 0);
});

test("Emporium buys owned fish at catalog prices and protects equipped gear", async () => {
  sqlite.exec(`
    INSERT INTO inventory (user_id, item_id, quantity)
    SELECT id, 2, 2 FROM users WHERE email = 'test@example.test'
    UNION ALL SELECT id, 3, 3 FROM users WHERE email = 'test@example.test';
    UPDATE users SET equipped_weapon_id = 2;
  `);

  const store = await request("/game/store", { headers: { cookie } });
  const sellSection = (
    await request("/game/store?view=sell", { headers: { cookie } })
  ).html;
  assert.doesNotMatch(store.html, /Murkfin|id="sell-form"/);
  assert.doesNotMatch(sellSection, /id="purchase-form"/);
  assert.match(sellSection, /Murkfin/);
  assert.match(sellSection, /id="sell-2"[^>]*max="1"[^>]*data-price="50"/);
  assert.equal((sellSection.match(/type="submit"/g) ?? []).length, 4);
  assert.match(sellSection, /id="sell-total"/);

  const equipment = (
    await request("/game?view=equipment", { headers: { cookie } })
  ).html;
  const bag = (await request("/game?view=inventory", { headers: { cookie } }))
    .html;
  assert.match(equipment, /Unequip Sword \+1/);
  const swordRow = bag
    .split('<li class="item-list__entry">')
    .slice(1)
    .find((row) => row.includes("Sword +1"));
  assert.ok(swordRow);
  assert.match(swordRow, /Owned: 2 · Spare: 1 · One copy equipped/);
  assert.match(
    swordRow,
    /Level 1<span class="visually-hidden"> — requirement met/,
  );
  assert.doesNotMatch(swordRow, /Equip Sword \+1/);
  assert.doesNotMatch(bag, /Unequip Sword \+1/);

  const initial = player();
  const inventory = ownedItems();
  for (const [items, status] of [
    [{ "item-3": 1, "item-2": 2 }, 409],
    [{ "item-2": 1, "item-1": 1 }, 409],
    [{ "item-2": 1, "item-3": 4 }, 409],
    [{ "item-3": 0 }, 400],
    [{ "item-3": 1.5 }, 400],
    [{ "item-3": [1] }, 400],
  ]) {
    assert.equal(
      (await manualThroughReview("/game/store/sell", { items })).status,
      status,
    );
    assert.deepEqual(player(), initial);
    assert.deepEqual(ownedItems(), inventory);
  }

  const sale = await manualThroughReview(
    "/game/store/sell",
    new URLSearchParams({
      "items[item-2]": "1",
      "items[item-3]": "2",
      "items[item-1]": "",
      sellPrice: "1000",
    }),
  );
  assert.equal(sale.status, 303);
  assert.match(sale.headers.get("location")!, /manual\?order=[a-f0-9]{32}$/);
  assert.equal(player().gold, 152);
  assert.equal(player().equipped_weapon_id, 2);
  assert.deepEqual(ownedItems(), [
    { item_id: 2, quantity: 1 },
    { item_id: 3, quantity: 1 },
  ]);
  const equippedSale = await manualThroughReview("/game/store/sell", {
    items: { "item-2": 1 },
  });
  assert.equal(equippedSale.status, 409);
  assert.ok(
    equippedSale.html.includes(
      '<a href="/game?view=equipment#equipped">Unequip in The Quarters</a>',
    ),
  );
  const afterSale = await request("/game/store?view=sell", {
    headers: { cookie },
  });
  assert.doesNotMatch(afterSale.html, /name="items\[item-2\]"/);

  await post("/game/inventory/unequip", { itemId: 2 });
  assert.equal(
    (await manualThroughReview("/game/store/sell", { items: { "item-2": 1 } }))
      .status,
    303,
  );
  assert.equal(player().gold, 202);
  assert.deepEqual(ownedItems(), [{ item_id: 3, quantity: 1 }]);
});

test("Emporium Sell all pays once for eligible spare copies", async () => {
  sqlite.exec(`
    INSERT INTO inventory (user_id, item_id, quantity)
    SELECT id, 1, 3 FROM users WHERE email = 'test@example.test'
    UNION ALL SELECT id, 2, 2 FROM users WHERE email = 'test@example.test'
    UNION ALL SELECT id, 3, 3 FROM users WHERE email = 'test@example.test'
    UNION ALL SELECT id, ${firstMaterialId}, 2 FROM users WHERE email = 'test@example.test';
    UPDATE users SET equipped_weapon_id = 2;
  `);

  const store = await request("/game/store?view=sell&category=weapon", {
    headers: { cookie },
  });
  assert.match(
    store.html,
    /action="\/game\/store\/bulk\/review\?view=sell&amp;category=weapon" method="POST"/,
  );
  assert.match(store.html, />Review sale of all weapons for 50 gold<\/button>/);

  const originalInventory = ownedItems();
  sqlite.exec(`UPDATE users SET gold = ${Number.MAX_SAFE_INTEGER}`);
  const atGoldLimit = await request("/game/store?view=sell", {
    headers: { cookie },
  });
  assert.match(
    atGoldLimit.html,
    /disabled(?:="")?>Review sale of all eligible items for 57 gold<\/button>/,
  );
  assert.match(
    atGoldLimit.html,
    /id="sell-all-limit"[^>]*>.*This sale would exceed the supported gold limit/,
  );
  assert.match(
    (await post("/game/store/sell-all")).headers.get("location")!,
    /err=legacy/,
  );
  const bulk = /name="bulk" value="([^"]+)"/.exec(atGoldLimit.html)![1];
  assert.match(
    (await post("/game/store/bulk/review", { bulk })).headers.get("location")!,
    /err=overflow/,
  );
  assert.equal(player().gold, Number.MAX_SAFE_INTEGER);
  assert.deepEqual(ownedItems(), originalInventory);

  sqlite.exec("UPDATE users SET gold = 100");
  assert.equal(
    (
      await post("/game/store/bulk/review", {
        bulk,
        items: { "item-1": 3 },
        sellPrice: 999,
      })
    ).status,
    400,
  );
  const reviewed = await post("/game/store/bulk/review", { bulk });
  const order = bulk.split(".")[0];
  const sales = await Promise.all(
    [1, 2].map(() => post("/game/store/bulk/confirm", { order })),
  );
  for (const result of sales)
    assert.equal(
      result.headers.get("location"),
      reviewed.headers.get("location"),
    );
  assert.equal(player().gold, 157);
  assert.equal(player().equipped_weapon_id, 2);
  assert.deepEqual(ownedItems(), [
    { item_id: 1, quantity: 3 },
    { item_id: 2, quantity: 1 },
  ]);

  const empty = await request("/game/store?sold=empty&view=sell", {
    headers: { cookie },
  });
  assert.match(
    empty.html,
    /notification--info[^>]*>.*You have nothing available to sell here/,
  );
  assert.doesNotMatch(empty.html, /action="\/game\/store\/bulk\/review"/);
});

test("The Quarters keeps one summary and uses its compact layout on management views", async () => {
  const get = (path: string) => request(path, { headers: { cookie } });
  const views = [
    ["/game", "Overview", "character-heading"],
    ["/game?view=aptitudes", "Aptitudes", "aptitudes"],
    ["/game?view=equipment", "Equipment", "equipped-heading"],
    ["/game?view=inventory", "Inventory", "inventory-heading"],
  ] as const;
  for (const [url, label, heading] of views) {
    const { status, html } = await get(url);
    assert.equal(status, 200);
    const summaryClass =
      label === "Overview"
        ? "quarters-summary"
        : "quarters-summary quarters-summary--compact";
    assert.deepEqual(html.match(/class="quarters-summary[^"]*"/g), [
      `class="${summaryClass}"`,
    ]);
    assert.equal(html.match(/id="quarters-hp"/g)?.length, 1);
    assert.match(
      html,
      /id="quarters-hp"[^>]*aria-describedby="quarters-hp-value"/,
    );
    assert.match(html, new RegExp(`aria-current="page">${label}</a>`));
    assert.match(html, new RegExp(`<h2[^>]*id="${heading}"`));
    for (const [, otherLabel, otherHeading] of views) {
      if (otherLabel !== label)
        assert.doesNotMatch(html, new RegExp(`<h2[^>]*id="${otherHeading}"`));
    }
  }
  const { html } = await get("/game");
  assert.match(html, /id="equipped" href="\/game\?view=equipment"/);
  assert.match(html, /id="inventory-heading" href="\/game\?view=inventory"/);
  assert.match(html, /id="aptitudes" href="\/game\?view=aptitudes"/);
  assert.match(
    (await get("/game?category=consumables")).html,
    /aria-current="page">Inventory/,
  );
  assert.match(
    (await get("/game?view=unknown")).html,
    /aria-current="page">Overview/,
  );
});

test("The Quarters filters materials and Emporium sells them at the direct catalog price", async (t) => {
  const field = `item-${firstMaterialId}`;
  const sale = (quantity: number) =>
    manualThroughReview("/game/store/sell", {
      items: { [field]: quantity },
      sellPrice: 999,
    });
  assert.equal((await sale(1)).status, 409);
  assert.equal(player().gold, 100);
  assert.deepEqual(ownedItems(), []);

  sqlite.exec(`
    INSERT INTO inventory (user_id, item_id, quantity)
    SELECT id, ${firstMaterialId}, 3 FROM users
    UNION ALL SELECT id, 1, 1 FROM users;
  `);
  const bag = await request("/game?category=materials", {
    headers: { cookie },
  });
  assert.match(
    bag.html,
    /category=materials#inventory-heading" aria-current="page"/,
  );
  assert.match(bag.html, /material-placeholder\.webp/);
  assert.match(bag.html, /Metal Scraps/);
  assert.match(bag.html, /Test material/);
  assert.match(bag.html, /Sells for 2 gold each/);
  assert.match(bag.html, /Quantity: 3</);
  assert.doesNotMatch(
    bag.html,
    /Lesser Potion|action="\/game\/inventory\/(use|equip)/,
  );

  const store = await request("/game/store", { headers: { cookie } });
  const sell = (await request("/game/store?view=sell", { headers: { cookie } }))
    .html;
  assert.doesNotMatch(store.html, /Metal Scraps/);
  assert.match(
    sell,
    new RegExp(`id="sell-${firstMaterialId}"[^>]*max="3"[^>]*data-price="2"`),
  );

  assert.equal(
    (
      await buyThroughReview("/game/store", { items: { [field]: 1 } })
    ).headers.get("location"),
    "/game/store?err=invalid",
  );
  const owned = ownedItems();
  for (const [quantity, status] of [
    [-1, 400],
    [0, 400],
    [1.5, 400],
    [4, 409],
  ]) {
    assert.equal((await sale(quantity)).status, status);
    assert.deepEqual(ownedItems(), owned);
    assert.equal(player().gold, 100);
  }

  t.mock.method(console, "error", () => {});
  sqlite.exec(`
    CREATE TRIGGER fail_material_sale BEFORE UPDATE OF gold ON users
    BEGIN
      SELECT RAISE(ABORT, 'Test material sale failure');
    END;
  `);
  try {
    assert.equal((await sale(2)).status, 500);
    assert.deepEqual(ownedItems(), owned);
    assert.equal(player().gold, 100);
  } finally {
    sqlite.exec("DROP TRIGGER fail_material_sale");
  }

  assert.match(
    (await sale(2)).headers.get("location")!,
    /manual\?order=[a-f0-9]{32}$/,
  );
  assert.equal(player().gold, 104);
  assert.deepEqual(ownedItems(), [
    { item_id: 1, quantity: 1 },
    { item_id: firstMaterialId, quantity: 1 },
  ]);
  assert.equal((await sale(1)).status, 303);
  assert.equal(player().gold, 106);
  const empty = await request("/game?category=materials", {
    headers: { cookie },
  });
  assert.match(empty.html, /No items match these filters/);
});

test("Emporium preserves stock when crediting sale gold fails", async (t) => {
  const initial = player();
  t.mock.method(console, "error", () => {});
  sqlite.exec(`
    INSERT INTO inventory (user_id, item_id, quantity)
    SELECT id, 3, 1 FROM users WHERE email = 'test@example.test';
    INSERT INTO inventory (user_id, item_id, quantity, protected)
    SELECT id, 2, 2, 1 FROM users WHERE email = 'test@example.test';
    CREATE TRIGGER fail_sale BEFORE UPDATE OF gold ON users
    BEGIN
      SELECT RAISE(ABORT, 'Test gold write failure');
    END;
  `);

  const before = sqlite.prepare("SELECT * FROM inventory ORDER BY id").all();
  try {
    assert.equal(
      (
        await manualThroughReview("/game/store/sell", {
          items: { "item-3": 1 },
        })
      ).status,
      500,
    );
    assert.deepEqual(player(), initial);
    assert.deepEqual(
      sqlite.prepare("SELECT * FROM inventory ORDER BY id").all(),
      before,
    );
  } finally {
    sqlite.exec("DROP TRIGGER fail_sale;");
  }
});

test("a failed or skipped inventory grant rolls back the Emporium gold deduction", async (t) => {
  const initial = player();
  const log = t.mock.method(console, "error", () => {});

  for (const failure of ["ABORT, 'Test inventory write failure'", "IGNORE"]) {
    sqlite.exec(`
      CREATE TRIGGER fail_purchase BEFORE INSERT ON inventory
      BEGIN
        SELECT RAISE(${failure});
      END;
    `);

    try {
      const purchase = await buyThroughReview("/game/store", {
        items: { "item-1": 1 },
      });
      assert.equal(purchase.status, 500, failure);
      assert.match(purchase.html, /Server error/);
      assert.deepEqual(player(), initial);
      assert.deepEqual(ownedItems(), []);
    } finally {
      sqlite.exec("DROP TRIGGER fail_purchase;");
    }
  }
  assert.equal(log.mock.callCount(), 2);
});

test("The Quarters filters available items and retains the category after actions", async () => {
  const view = (query = "?view=inventory") =>
    request(`/game${query}`, { headers: { cookie } });
  const empty = await view();
  assert.match(empty.html, /Your inventory is empty/);
  const equipment = await view("?view=equipment");
  assert.match(equipment.html, /No weapon equipped/);
  assert.match(equipment.html, /No armor equipped/);
  assert.match(empty.html, /id="quarters-hp" min="0" max="25" value="25"/);

  sqlite.exec(`
    UPDATE users SET hp = 3, exp = 60;
    INSERT INTO inventory (user_id, item_id, quantity)
    SELECT users.id, items.id, CASE items.id WHEN 3 THEN 9007199254740991 ELSE 1 END
    FROM users CROSS JOIN items WHERE items.id BETWEEN 1 AND 4;
  `);
  const all = await view("?category=unknown");
  assert.match(all.html, /aria-current="page">All items/);
  assert.match(
    all.html,
    /value="3" class="resource-meter__track resource-meter__track--critical"/,
  );
  assert.match((await view("?view=overview")).html, /Lifetime XP: 60/);

  const fish = await view("?category=fish");
  assert.match(fish.html, /aria-current="page">Fish/);
  assert.match(fish.html, /Murkfin/);
  assert.match(fish.html, /9,007,199,254,740,991/);
  const fishInventory = fish.html.match(
    /aria-labelledby="inventory-heading">[\s\S]*?<\/section>/,
  );
  assert.ok(fishInventory);
  assert.doesNotMatch(
    fishInventory[0],
    /Sword \+1|Lesser Potion|Recall Beacon/,
  );
  assert.match((await view("?category=other")).html, /Recall Beacon/);

  const consumables = await view("?category=consumables");
  assert.match(consumables.html, /10 HP capacity/);
  assert.match(
    consumables.html,
    /action="\/game\/inventory\/use\?category=consumables"/,
  );

  const use = await post("/game/inventory/use?category=consumables", {
    itemId: 1,
  });
  const useLocation = use.headers.get("location") ?? "";
  assert.equal(use.status, 303);
  assert.match(useLocation, /category=consumables/);
  const healed = await request(useLocation, { headers: { cookie } });
  assert.match(healed.html, /value="13" class="resource-meter__track"/);
  assert.match(healed.html, /No items match these filters/);

  const equip = await post("/game/inventory/equip?category=equipment", {
    itemId: 2,
  });
  const equipLocation = equip.headers.get("location") ?? "";
  assert.equal(equip.status, 303);
  assert.match(equipLocation, /category=equipment/);
  const equipped = await request(equipLocation, { headers: { cookie } });
  assert.match(equipped.html, /Item equipped/);
  assert.match(equipped.html, /No items match these filters/);
  const unequip = await post("/game/inventory/unequip?category=equipment", {
    itemId: 2,
  });
  const unequipLocation = unequip.headers.get("location") ?? "";
  assert.equal(unequip.status, 303);
  assert.match(unequipLocation, /category=equipment/);
  const unequipped = await request(unequipLocation, { headers: { cookie } });
  assert.match(unequipped.html, /Item unequipped/);
  assert.match(
    (await view("?category=equipment")).html,
    /aria-label="Equip Sword \+1"/,
  );
});

test("equipment requires the catalog level on the server", async () => {
  const woodenAxe = sqlite
    .prepare<[], { id: number }>("SELECT id FROM items WHERE name = 'Sword +2'")
    .get();
  assert.ok(woodenAxe);
  sqlite
    .prepare(
      `INSERT INTO inventory (user_id, item_id, quantity)
       SELECT id, ?, 1 FROM users WHERE email = ?`,
    )
    .run(woodenAxe.id, account.email);

  const inventory = await request("/game?category=weapons", {
    headers: { cookie },
  });
  assert.match(
    inventory.html,
    /Level 2<span class="visually-hidden"> — requirement not met/,
  );
  assert.doesNotMatch(inventory.html, /aria-label="Equip Sword \+2"/);

  const rejected = await post("/game/inventory/equip?category=weapons", {
    itemId: woodenAxe.id,
  });
  assert.match(
    rejected.headers.get("location") ?? "",
    /message=Your%20level%20is%20too%20low%20to%20equip%20this%20item/,
  );
  assert.equal(player().equipped_weapon_id, null);

  sqlite.exec("UPDATE users SET exp = 60;");
  const unlocked = await request("/game?category=weapon", {
    headers: { cookie },
  });
  assert.match(
    unlocked.html,
    /Level 2<span class="visually-hidden"> — requirement met/,
  );
  assert.match(unlocked.html, /aria-label="Equip Sword \+2"/);
  await post("/game/inventory/equip?category=weapons", {
    itemId: woodenAxe.id,
  });
  assert.equal(player().equipped_weapon_id, woodenAxe.id);

  const { reconcileEquipment } =
    await import("../src/services/inventory/equipment.js");
  assert.deepEqual(
    reconcileEquipment(
      {
        id: 1,
        exp: 0,
        hp: 28,
        characterClass: "unaligned",
        equippedWeaponId: woodenAxe.id,
        equippedArmorId: null,
        equippedAccessoryId: null,
      },
      drizzle(sqlite),
    ),
    { equippedWeaponId: null, hp: 25 },
  );
});

test("consumption, gear and Sanctum use current player state", async () => {
  await buyThroughReview("/game/store", { items: { "item-1": 1 } });
  await post("/game/inventory/use", { itemId: 1 });
  assert.deepEqual(ownedItems(), [{ item_id: 1, quantity: 1 }]);
  sqlite.exec("UPDATE users SET hp = 3;");

  await post("/game/inventory/use", { itemId: true });
  assert.deepEqual(ownedItems(), [{ item_id: 1, quantity: 1 }]);
  await post("/game/inventory/use", { itemId: 1 });
  assert.deepEqual(ownedItems(), []);
  await post("/game/inventory/equip", { itemId: 2 });
  assert.equal(player().equipped_weapon_id, null);

  const healed = await post("/game/hospital");
  assert.equal(healed.headers.get("location"), "/game/hospital?healed=12");
  assert.deepEqual(player(), {
    gold: 83,
    hp: 25,
    equipped_weapon_id: null,
    fishing_casts_used: 0,
  });

  sqlite
    .prepare("UPDATE users SET gold = 100 WHERE email = ?")
    .run(account.email);
  await buyThroughReview("/game/store", { items: { "item-2": 1 } });
  await post("/game/inventory/equip", { itemId: 2 });
  sqlite.exec(`
    INSERT INTO items (id, name, description, type, effect, effect_value)
    VALUES (6, 'Armor +1', 'Test armor', 'armor', 'defense', 3);
    INSERT INTO inventory (user_id, item_id, quantity) SELECT id, 6, 2 FROM users;
  `);
  await post("/game/inventory/equip", { itemId: 6 });
  const home = await request("/game", { headers: { cookie } });
  assert.match(home.html, /<dt>Attack Power<\/dt>\s*<dd>\s*11\s*<span/);
  assert.match(home.html, /<dt>Defense<\/dt>\s*<dd>\s*3\s*<span/);
  await post("/game/inventory/unequip", { itemId: 2 });
  assert.equal(player().equipped_weapon_id, null);
});

test("Revival Potions revive defeated players once and preserve normal healing", async () => {
  await buyThroughReview("/game/store?category=consumables", {
    items: { "item-1": 1, "item-5": 2 },
  });
  assert.equal(player().gold, 45);
  assert.deepEqual(ownedItems(), [
    { item_id: 1, quantity: 1 },
    { item_id: 5, quantity: 2 },
  ]);

  const inventory = await request("/game?category=consumables", {
    headers: { cookie },
  });
  assert.match(inventory.html, /Revival Potion/);
  assert.match(inventory.html, /Revives with 1 HP \(requires 0 HP\)/);
  assert.match(inventory.html, /aria-label="Use Revival Potion"/);

  await post("/game/inventory/use?category=consumables", { itemId: 5 });
  assert.equal(player().hp, 25);
  assert.deepEqual(ownedItems(), [
    { item_id: 1, quantity: 1 },
    { item_id: 5, quantity: 2 },
  ]);

  sqlite.exec("UPDATE users SET hp = 0;");
  const revival = await post("/game/inventory/use?category=consumables", {
    itemId: 5,
  });
  const revivalLocation = revival.headers.get("location");
  assert.ok(revivalLocation);
  const revived = await request(revivalLocation, { headers: { cookie } });
  assert.match(revived.html, /data-result-focus(?:="")?>.*Revived with 1 HP\./);
  assert.equal(player().hp, 1);
  assert.deepEqual(ownedItems(), [
    { item_id: 1, quantity: 1 },
    { item_id: 5, quantity: 1 },
  ]);

  await post("/game/inventory/use?category=consumables", { itemId: 5 });
  assert.equal(player().hp, 1);
  assert.deepEqual(ownedItems(), [
    { item_id: 1, quantity: 1 },
    { item_id: 5, quantity: 1 },
  ]);

  await post("/game/inventory/use?category=consumables", { itemId: 1 });
  assert.equal(player().hp, 11);
  assert.deepEqual(ownedItems(), [{ item_id: 5, quantity: 1 }]);

  sqlite.exec(
    "DELETE FROM inventory WHERE item_id = 5; UPDATE users SET hp = 0;",
  );
  await post("/game/inventory/use", { itemId: 5 });
  assert.equal(player().hp, 0);
  assert.deepEqual(ownedItems(), []);
});

test("a failed revival write leaves the Revival Potion in inventory", async (t) => {
  await buyThroughReview("/game/store", { items: { "item-5": 1 } });
  sqlite.exec("UPDATE users SET hp = 0;");
  const initial = player();
  t.mock.method(console, "error", () => {});
  sqlite.exec(`
    CREATE TRIGGER fail_revival BEFORE UPDATE OF hp ON users
    BEGIN
      SELECT RAISE(ABORT, 'Test revival write failure');
    END;
  `);

  try {
    assert.equal(
      (await post("/game/inventory/use", { itemId: 5 })).status,
      500,
    );
    assert.deepEqual(player(), initial);
    assert.deepEqual(ownedItems(), [{ item_id: 5, quantity: 1 }]);
  } finally {
    sqlite.exec("DROP TRIGGER fail_revival;");
  }
});

test("at zero HP, potions and healing are blocked until Sanctum revival", async () => {
  await buyThroughReview("/game/store", { items: { "item-1": 1 } });
  sqlite.exec("UPDATE users SET hp = 0, gold = 100;");
  const initial = player();

  await post("/game/inventory/use", { itemId: 1 });
  const training = await followAction(
    await post("/game/training", { level: 1 }),
  );
  assert.equal(training.status, 200);
  assert.match(training.html, /You must revive before returning to combat/);
  assert.match(training.html, /Revive at Sanctum/);
  assert.doesNotMatch(training.html, /action="\/game\/training"/);
  assert.equal(
    (await post("/game/hospital/heal")).headers.get("location"),
    "/game/hospital?err=heal",
  );
  assert.deepEqual(player(), initial);
  assert.deepEqual(ownedItems(), [{ item_id: 1, quantity: 1 }]);

  assert.equal(
    (await post("/game/hospital/revive")).headers.get("location"),
    "/game/hospital?revived=10",
  );
  assert.equal(player().hp, 1);
  assert.equal(player().gold, 90);

  assert.equal(
    (await post("/game/hospital/revive")).headers.get("location"),
    "/game/hospital?err=revive",
  );
  assert.equal(player().hp, 1);
  assert.equal(player().gold, 90);

  assert.equal(
    (await post("/game/hospital/heal")).headers.get("location"),
    "/game/hospital?healed=24",
  );
  assert.equal(player().hp, 25);
  assert.equal(player().gold, 66);
});

test("Sanctum quotes the available recovery and retains only the Driftwater return context", async () => {
  sqlite.exec("UPDATE users SET hp = 20, gold = 9");
  const view = await request("/game/hospital?from=driftwater", {
    headers: { cookie },
  });
  assert.match(view.html, /id="sanctum-hp" min="0" max="25" value="20"/);
  assert.match(
    view.html,
    /<dt>Healing cost<\/dt><dd id="sanctum-treatment-cost" class="currency">5 gold<\/dd>/,
  );
  assert.match(
    view.html,
    /<dt>Gold after healing<\/dt><dd class="currency">4<\/dd>/,
  );
  assert.match(view.html, /Return to The Driftwater/);
  assert.equal(player().gold, 9);
  const healed = await post("/game/hospital/heal?from=driftwater");
  assert.equal(
    healed.headers.get("location"),
    "/game/hospital?healed=5&from=driftwater",
  );
  assert.equal(player().gold, 4);
  assert.equal(player().hp, 25);

  sqlite.exec("UPDATE users SET hp = 10");
  const insufficient = await request("/game/hospital", { headers: { cookie } });
  assert.match(insufficient.html, /You do not have enough gold to heal/);
  assert.doesNotMatch(insufficient.html, /Gold after healing|>Heal<\/button>/);
  const failed = await post("/game/hospital/heal?from=https://example.test");
  assert.equal(failed.headers.get("location"), "/game/hospital?err=heal");
  assert.equal(player().hp, 10);
  assert.equal(player().gold, 4);
});

test("Sanctum emergency revival takes only the gold a defeated player has", async () => {
  for (const gold of [10, 5, 0]) {
    sqlite.exec(`UPDATE users SET hp = 0, gold = ${gold};`);
    const sanctum = await request("/game/hospital", {
      headers: { cookie },
    });
    assert.match(
      sanctum.html,
      new RegExp(
        `id="sanctum-treatment-cost" class="currency">${Math.min(gold, 10)} gold</dd>`,
      ),
    );
    assert.match(
      sanctum.html,
      /aria-describedby="sanctum-treatment-cost">Revive<\/button>/,
    );
    assert.doesNotMatch(sanctum.html, /action="\/game\/hospital\/heal"/);
    const revived = await post("/game/hospital/revive");
    assert.equal(
      revived.headers.get("location"),
      `/game/hospital?revived=${Math.min(gold, 10)}`,
    );
    assert.equal(player().hp, 1);
    assert.equal(player().gold, 0);
  }
});

test("a failed healing write leaves the potion in inventory", async (t) => {
  await buyThroughReview("/game/store", { items: { "item-1": 1 } });
  sqlite.exec("UPDATE users SET hp = 5;");
  const initial = player();
  t.mock.method(console, "error", () => {});
  sqlite.exec(`
    CREATE TRIGGER fail_heal BEFORE UPDATE OF hp ON users
    BEGIN
      SELECT RAISE(ABORT, 'Test healing write failure');
    END;
  `);

  try {
    assert.equal(
      (await post("/game/inventory/use", { itemId: 1 })).status,
      500,
    );
    assert.deepEqual(player(), initial);
    assert.deepEqual(ownedItems(), [{ item_id: 1, quantity: 1 }]);
  } finally {
    sqlite.exec("DROP TRIGGER fail_heal;");
  }
});

test("training rejects malformed levels and saves the fight result", async (t) => {
  const initial = player();
  const invalid = await post("/game/training", { level: true });
  assert.equal(invalid.headers.get("location"), "/game/arena");
  assert.deepEqual(player(), initial);

  t.mock.method(Math, "random", () => 0.25);
  const fight = await followAction(
    await post("/game/training", new URLSearchParams({ level: "1" })),
  );
  assert.equal(fight.status, 200);
  assert.match(fight.html, /Training Dummy/);
  assert.match(
    fight.html,
    /id="dominion-status-hp"[^>]*max="25"[^>]*value="24"/,
  );
  assert.match(
    fight.html,
    /id="dominion-status-xp"[^>]*max="60"[^>]*value="10"/,
  );
  assert.ok(
    fight.html.indexOf("Combat readiness") <
      fight.html.indexOf("Battle summary"),
  );
  assert.doesNotMatch(fight.html, /Loot:/);
  assert.deepEqual(ownedItems(), []);
  const refresh = await request("/game/training", { headers: { cookie } });
  assert.equal(refresh.headers.get("location"), "/game/arena");
  assert.deepEqual(player(), {
    gold: 110,
    hp: 24,
    equipped_weapon_id: null,
    fishing_casts_used: 0,
  });
});

test("a Dominion level-up updates maximum HP without healing on either request", async (t) => {
  sqlite.exec("UPDATE users SET hp = 18, exp = 50");
  t.mock.method(Math, "random", () => 0.99);
  const report = await followAction(await post("/game/training", { level: 1 }));
  assert.match(report.html, /You reached level 2/);
  assert.match(report.html, /You earned 1 Aptitude Point/);
  assert.match(
    (await request("/game", { headers: { cookie } })).html,
    /<strong>1<\/strong> Aptitude Point available/,
  );
  assert.match(
    report.html,
    /id="dominion-status-hp"[^>]*max="28"[^>]*value="16"/,
  );
  assert.match(report.html, /HP changed from 18 to 16/);
  const next = await request("/game/arena", { headers: { cookie } });
  assert.match(
    next.html,
    /id="dominion-status-hp"[^>]*max="28"[^>]*value="16"/,
  );
  const registry = await request("/game/users", { headers: { cookie } });
  assert.match(registry.html, /<td>2<\/td>/);
  assert.match(
    (await request("/game/users/1", { headers: { cookie } })).html,
    /<dt>Level<\/dt>\s*<dd>2<\/dd>/,
  );
  const healed = await post("/game/hospital");
  assert.equal(healed.headers.get("location"), "/game/hospital?healed=12");
  assert.equal(player().hp, 28);
});

test("discovery migration preserves an active expedition and its earned rewards", () => {
  const { legacyFolder } = copyLegacyMigrations(
    "0014_randomized_ruins_discoveries",
  );
  const { legacyFolder: migrationsFolder } = copyLegacyMigrations(
    "0027_ruins_multi_floor",
  );
  const legacy = new Database(":memory:");
  try {
    const database = drizzle(legacy);
    migrate(database, { migrationsFolder: legacyFolder });
    legacy.exec(`
      INSERT INTO users (id, name, email, password_hash, gold, hp, exp, ruins_tile, ruins_revision, ruins_enemy_pending, recall_date)
      VALUES (1, 'Legacy', 'legacy@example.test', 'unused', 168, 21, 30, 9, 12, 1, '2026-07-02');
      INSERT INTO items (id, name, description) VALUES (1, 'Lesser Potion', 'Test potion');
      INSERT INTO inventory (user_id, item_id, quantity) VALUES (1, 1, 4);
    `);
    const readState = () =>
      legacy
        .prepare(
          "SELECT gold, hp, exp, ruins_tile, ruins_revision, ruins_enemy_pending, recall_date FROM users",
        )
        .get();
    const before = readState();
    migrate(database, { migrationsFolder });
    assert.deepEqual(readState(), before);
    assert.deepEqual(legacy.prepare("SELECT quantity FROM inventory").get(), {
      quantity: 4,
    });
    assert.deepEqual(
      legacy
        .prepare("SELECT ruins_discoveries, ruins_gold_claim_date FROM users")
        .get(),
      { ruins_discoveries: null, ruins_gold_claim_date: null },
    );
  } finally {
    legacy.close();
  }
});

test("R2.2 migrates active Floor 1 saves and grants only evidenced unlocks", () => {
  const { migrationsFolder, legacyFolder } = copyLegacyMigrations(
    "0027_ruins_multi_floor",
  );
  const legacy = new Database(":memory:");
  try {
    legacy.pragma("foreign_keys = ON");
    const database = drizzle(legacy);
    migrate(database, { migrationsFolder: legacyFolder });
    const insert = legacy.prepare(`
      INSERT INTO users (id, name, email, password_hash, hp, gold, exp, recall_date,
        ruins_gold_claim_date, ruins_revision, ruins_tile, ruins_explored_tiles,
        ruins_enemies, ruins_discoveries, ruins_stats, ruins_summary)
      VALUES (?, ?, ?, 'fixture', 19, 212, 127, '2026-12-20', '2026-12-19',
        11, ?, ?, ?, ?, ?, ?)
    `);
    const potion = {
      id: 1,
      name: "Lesser Potion",
      image: null,
      quantity: 1,
      rarity: "common",
    } satisfies RuinsSummaryItem;
    const counters = {
      goldAcquired: 58,
      xpGained: 60,
      itemsAcquired: [potion],
      levelsGained: 1,
      enemiesEncountered: 5,
      enemiesDefeated: 5,
      discoveriesMade: 1,
      hpLost: 7,
      consumablesUsed: [
        { id: 1, name: "Lesser Potion", image: null, quantity: 2 },
        {
          id: 4,
          name: "Recall Beacon",
          image: "/images/recall-beacon.webp",
          quantity: 1,
        },
      ],
    };
    const bonus = { gold: 50, xp: 60, potion } satisfies RuinsClearBonus;
    const explored = Array.from({ length: 49 }, (_, tile) => tile);
    const claims = [
      { id: "gold-cache", tile: 1, claimed: true },
      { id: "potion-cache", tile: 14, claimed: false },
    ];
    const remaining = [{ enemyId: "vault-scavenger", tile: 9 }];
    const historical = '{"outcome":"exit","tilesExplored":49,"totalTiles":49}';
    insert.run(
      1,
      "Completed",
      "completed@example.test",
      8,
      JSON.stringify(explored),
      "[]",
      JSON.stringify(claims),
      JSON.stringify({ ...counters, clearBonus: bonus }),
      null,
    );
    insert.run(
      2,
      "At stairs",
      "stairs@example.test",
      2,
      null,
      null,
      null,
      null,
      null,
    );
    insert.run(
      3,
      "Inactive",
      "inactive@example.test",
      null,
      null,
      null,
      null,
      null,
      historical,
    );
    insert.run(
      4,
      "Early save",
      "early@example.test",
      7,
      "[0,7,2]",
      null,
      null,
      null,
      null,
    );
    insert.run(
      5,
      "Unfinished",
      "unfinished@example.test",
      1,
      "[0,1]",
      JSON.stringify(remaining),
      JSON.stringify(claims),
      JSON.stringify(counters),
      null,
    );
    legacy.exec(`
      INSERT INTO items (id, name, description) VALUES (1, 'Lesser Potion', 'Fixture');
      INSERT INTO inventory (user_id, item_id, quantity) VALUES (1, 1, 4);
    `);
    const readBalances = () =>
      legacy
        .prepare(
          `
      SELECT id, hp, gold, exp, recall_date, ruins_gold_claim_date, ruins_revision,
        ruins_tile, ruins_summary FROM users ORDER BY id
    `,
        )
        .all();
    const before = readBalances();
    migrate(database, { migrationsFolder });
    migrate(database, { migrationsFolder });
    assert.deepEqual(readBalances(), before);
    assert.deepEqual(legacy.prepare("SELECT quantity FROM inventory").all(), [
      { quantity: 4 },
    ]);
    assert.deepEqual(
      legacy
        .prepare("SELECT user_id FROM ruins_floor_unlocks ORDER BY user_id")
        .pluck()
        .all(),
      [1, 2, 4],
    );
    const read = legacy.prepare<
      [number],
      { ruins_state: string | null; ruins_stats: string | null }
    >("SELECT ruins_state, ruins_stats FROM users WHERE id = ?");
    const migrated = legacy
      .prepare<[], Parameters<typeof readExpedition>[0]>(
        "SELECT ruins_tile AS ruinsTile, ruins_revision AS ruinsRevision, ruins_state AS ruinsState, ruins_stats AS ruinsStats FROM users ORDER BY id",
      )
      .all();
    assert.deepEqual(
      migrated.map((row) => readExpedition(row).kind),
      ["active", "active", "outside", "active", "active"],
    );
    const visit = (id: number) =>
      (JSON.parse(read.get(id)!.ruins_state!) as RuinsState).floors[0];
    assert.deepEqual(visit(1), {
      floorId: "floor-1",
      definitionVersion: 1,
      explored,
      enemies: [],
      discoveries: claims,
      completed: true,
      clearBonus: bonus,
    });
    assert.deepEqual(JSON.parse(read.get(1)!.ruins_stats!), counters);
    assert.deepEqual(visit(2).explored, [2, 0]);
    assert.deepEqual(visit(2).enemies, []);
    assert.equal(read.get(3)!.ruins_state, null);
    assert.deepEqual(visit(4).explored, [0, 7, 2]);
    assert.deepEqual(visit(5).enemies, remaining);
    assert.deepEqual(visit(5).discoveries, claims);
    assert.equal(visit(5).clearBonus, undefined);
    assert.deepEqual(JSON.parse(read.get(5)!.ruins_stats!), counters);
    legacy.exec("DELETE FROM users WHERE id = 2");
    assert.deepEqual(
      legacy
        .prepare("SELECT user_id FROM ruins_floor_unlocks ORDER BY user_id")
        .pluck()
        .all(),
      [1, 4],
    );
    assert.deepEqual(legacy.pragma("foreign_key_check"), []);
  } finally {
    legacy.close();
  }
});

test("R2.2 rejects malformed active saves transactionally", () => {
  const { migrationsFolder, legacyFolder } = copyLegacyMigrations(
    "0027_ruins_multi_floor",
  );
  const legacy = new Database(":memory:");
  try {
    const database = drizzle(legacy);
    migrate(database, { migrationsFolder: legacyFolder });
    legacy.exec(`
      INSERT INTO users (id, name, email, password_hash, ruins_tile, ruins_explored_tiles)
      VALUES (1, 'At stairs', 'stairs@example.test', 'fixture', 2, '[0,1,2]'),
             (2, 'Malformed', 'malformed@example.test', 'fixture', 7, '[0,7]');
    `);
    const snapshot = () => ({
      users: legacy.prepare("SELECT * FROM users ORDER BY id").all(),
      schema: legacy.prepare("SELECT * FROM sqlite_schema ORDER BY name").all(),
      temporarySchema: legacy
        .prepare("SELECT * FROM sqlite_temp_schema ORDER BY name")
        .all(),
      migrations: legacy
        .prepare("SELECT * FROM __drizzle_migrations ORDER BY id")
        .all(),
    });
    const expectRollback = (fixture: string) => {
      const before = snapshot();
      assert.throws(
        () => migrate(database, { migrationsFolder }),
        (error: unknown) =>
          error instanceof Error &&
          error.cause instanceof Error &&
          /ruins_upgrade_requires_valid_floor_one_save/.test(
            error.cause.message,
          ),
        fixture,
      );
      assert.deepEqual(snapshot(), before, fixture);
    };
    for (const [corruption, reset] of [
      ["ruins_tile = -1", "ruins_tile = 7"],
      ["ruins_explored_tiles = '[0,49]'", "ruins_explored_tiles = '[0,7]'"],
      ["ruins_enemies = 'broken'", "ruins_enemies = NULL"],
      [
        `ruins_enemies = '[{"enemyId":"other","tile":8}]'`,
        "ruins_enemies = NULL",
      ],
      [
        `ruins_discoveries = '[{"id":"potion-cache","tile":2,"claimed":false}]'`,
        "ruins_discoveries = NULL",
      ],
      ["ruins_stats = '{}'", "ruins_stats = NULL"],
    ]) {
      legacy.exec(`UPDATE users SET ${corruption} WHERE id = 2`);
      expectRollback(corruption);
      legacy.exec(`UPDATE users SET ${reset} WHERE id = 2`);
    }

    const stats = emptyRuinsStats();
    const item: RuinsSummaryItem = {
      id: 1,
      name: "Lesser Potion",
      image: null,
      quantity: 1,
    };
    const setStats = legacy.prepare(
      "UPDATE users SET ruins_stats = ? WHERE id = 2",
    );
    for (const nested of [
      { itemsAcquired: [null] },
      { itemsAcquired: ["Lesser Potion"] },
      { itemsAcquired: [{ ...item, id: 0 }] },
      { itemsAcquired: [{ ...item, id: Number.MAX_SAFE_INTEGER + 1 }] },
      { itemsAcquired: [{ ...item, name: true }] },
      { itemsAcquired: [{ ...item, image: undefined }] },
      { itemsAcquired: [{ ...item, image: {} }] },
      { itemsAcquired: [{ ...item, rarity: null }] },
      { consumablesUsed: [null] },
      { consumablesUsed: [{ ...item, quantity: 0 }] },
      { consumablesUsed: [{ ...item, quantity: 1.5 }] },
      { consumablesUsed: [{ ...item, rarity: "alchemical" }] },
      { clearBonus: { gold: 50 } },
      { clearBonus: { gold: -1, xp: 60 } },
      { clearBonus: { gold: 50, xp: "60" } },
      { clearBonus: { gold: 50, xp: 60, potion: null } },
      { clearBonus: { gold: 50, xp: 60, potion: { name: "Lesser Potion" } } },
    ]) {
      const malformed = JSON.stringify({ ...stats, ...nested });
      setStats.run(malformed);
      expectRollback(malformed);
    }

    // A valid clear bonus can have capped rewards and no potion.
    const bonus = { gold: 0, xp: 0 };
    setStats.run(JSON.stringify({ ...stats, clearBonus: bonus }));
    migrate(database, { migrationsFolder });
    assert.equal(
      legacy.prepare("SELECT count(*) FROM ruins_floor_unlocks").pluck().get(),
      1,
    );
    const migratedBonus = legacy
      .prepare(
        "SELECT json_extract(ruins_state, '$.floors[0].clearBonus') FROM users WHERE id = 2",
      )
      .pluck()
      .get();
    assert.equal(migratedBonus, JSON.stringify(bonus));
  } finally {
    legacy.close();
  }
});

const ruinsPage = "/game/ruins";

/** A migrated visit without counters isolates location guards from entry rewards. */
function setGuardVisit() {
  sqlite.exec(`UPDATE users SET ruins_tile = 0,
    ruins_state = '{"version":1,"currentFloor":"floor-1","floors":[{"floorId":"floor-1","definitionVersion":1,"explored":[0],"enemies":[],"discoveries":[],"completed":false}]}'
    WHERE id = 1`);
}

function ruinsState() {
  return sqlite
    .prepare<
      [],
      {
        ruins_tile: number | null;
        ruins_revision: number;
        recall_date: string | null;
        ruins_gold_claim_date: string | null;
        ruins_state: string | null;
        ruins_stats: string | null;
        ruins_summary: string | null;
        exp: number;
        fortitude_points: number;
      }
    >(
      "SELECT ruins_tile, ruins_revision, recall_date, ruins_gold_claim_date, ruins_state, ruins_stats, ruins_summary, exp, fortitude_points FROM users WHERE email = 'test@example.test'",
    )
    .get()!;
}

/** Submits the current form revision by default. Pass an older revision to test a replay. */
function explore(
  action: string,
  destination?: number,
  revision = ruinsState().ruins_revision,
) {
  return post(ruinsPage + "/action", { action, destination, revision });
}

function viewRuins(session = cookie) {
  return request(ruinsPage, { headers: { cookie: session } });
}

function placedCaches(): RuinsDiscovery[] | null {
  const { ruins_state: json } = ruinsState();
  return json ? JSON.parse(json).floors[0].discoveries : null;
}

function expeditionSummary() {
  const json = ruinsState().ruins_summary;
  return json ? JSON.parse(json) : null;
}

function expeditionStats() {
  const json = ruinsState().ruins_stats;
  return json ? JSON.parse(json) : null;
}

async function enterWithFixtureCaches() {
  await explore("enter");
  assert.equal(ruinsState().ruins_tile, 0);
  sqlite
    .prepare(
      "UPDATE users SET ruins_state = json_set(ruins_state, '$.floors[0].discoveries', json(?))",
    )
    .run(
      JSON.stringify([
        { id: "gold-cache", tile: 1, claimed: false },
        { id: "potion-cache", tile: 14, claimed: false },
      ]),
    );
  sqlite
    .prepare(
      "UPDATE users SET ruins_state = json_set(ruins_state, '$.floors[0].enemies', json(?), '$.floors[0].explored', json(?))",
    )
    .run(
      JSON.stringify([{ enemyId: "vault-scavenger", tile: 9 }]),
      JSON.stringify([0]),
    );
}

async function reachScavenger() {
  await enterWithFixtureCaches();
  for (const tile of [1, 2]) await explore("move", tile);
  assert.equal(ruinsState().ruins_tile, 2);
}

test("shared 404 recovery follows the current player context, including tile zero", async () => {
  const missing = "/missing-page";
  const guest = await request(missing);
  assert.equal(guest.status, 404);
  assert.match(guest.html, /<a href="\/">Return to the homepage<\/a>/);

  const signedIn = await request(missing, { headers: { cookie } });
  assert.equal(signedIn.status, 404);
  assert.match(signedIn.html, /<a href="\/game">Return to The Quarters<\/a>/);

  await explore("enter");
  assert.equal(ruinsState().ruins_tile, 0);
  const before = [ruinsState(), player().hp, ownedItems()];
  const active = await request(missing, { headers: { cookie } });
  assert.equal(active.status, 404);
  const recovery = active.html.match(
    /<a href="([^"]+)">Return to The Ruins<\/a>/,
  );
  assert.equal(recovery?.[1], ruinsPage);
  assert.doesNotMatch(active.html, /Return to The Quarters/);
  const resumed = await request(recovery![1], { headers: { cookie } });
  assert.equal(resumed.status, 200);
  assert.equal(resumed.headers.get("location"), null);
  assert.match(resumed.html, /data-position="0"/);

  const blocked = await request("/game", { headers: { cookie } });
  assert.equal(blocked.status, 303);
  assert.match(
    blocked.headers.get("location") ?? "",
    /^\/game\/ruins\?message=/,
  );
  assert.deepEqual([ruinsState(), player().hp, ownedItems()], before);
});

test("a minimal receipt uses live HP and preserves guarded navigation during another expedition", async () => {
  await explore("enter");
  const exit = await explore("exit");
  assert.equal(exit.headers.get("location"), "/game/ruins/summary");
  const readReceipt = () =>
    request("/game/ruins/summary", { headers: { cookie } });
  const minimal = await readReceipt();
  assert.match(
    minimal.html,
    /Returned to Nexaris[\s\S]*HP at expedition end<\/strong> 25 \/ 25/,
  );
  assert.match(
    minimal.html,
    /Begin another expedition[\s\S]*href="\/game\/nexaris">Return to Nexaris/,
  );
  assert.match(
    minimal.html,
    /No rewards earned\.[\s\S]*Tiles explored[\s\S]*1 \/ 49/,
  );
  assert.doesNotMatch(
    minimal.html,
    /Current HP|Rewards acquired|Consumables used/,
  );
  const saved = ruinsState().ruins_summary;

  sqlite.exec("UPDATE users SET hp = 14");
  const injured = await readReceipt();
  assert.match(
    injured.html,
    /HP at expedition end<\/strong> 25 \/ 25[\s\S]*Current HP<\/strong> 14 \/ 25/,
  );
  assert.match(
    injured.html,
    /<a class="button" href="\/game\/hospital">Heal at Sanctum[\s\S]*Begin another expedition/,
  );
  await post("/game/hospital/heal");
  assert.equal(player().hp, 25);
  assert.doesNotMatch((await readReceipt()).html, /Heal at Sanctum|Current HP/);

  await explore("enter");
  assert.equal(ruinsState().ruins_summary, null);
  // Normal entry replaces the latest receipt. Restore a snapshot to exercise
  // the guarded view when existing data contains both records.
  sqlite.prepare("UPDATE users SET ruins_summary = ?").run(saved);
  assert.match(
    (await readReceipt()).html,
    /<a class="button" href="\/game\/ruins">Resume expedition[\s\S]*href="\/game\/nexaris">Return to Nexaris/,
  );
  assert.doesNotMatch(
    (await readReceipt()).html,
    /Begin another expedition|at Sanctum/,
  );
  const guarded = await request("/game/nexaris", { headers: { cookie } });
  assert.equal(guarded.status, 303);
  assert.match(
    guarded.headers.get("location") ?? "",
    /^\/game\/ruins\?message=/,
  );
  assert.equal(ruinsState().ruins_summary, saved);
});

test("Reliquary locations preserve the accounts and leave expedition discoveries concealed", async () => {
  const { html } = await request("/game/reliquary", { headers: { cookie } });
  assert.match(html, /The Great Unmaking/);
  assert.match(html, /href="#locations-heading"/);
  const guide = html.split('<article aria-labelledby="locations-heading">')[1];
  assert.ok(guide);
  for (const name of [
    "drevan-ruins-banner",
    "drevan-ruins-interior",
    "sanctum",
  ]) {
    assert.ok(guide.includes(`src="/images/${name}.webp"`));
  }
  assert.match(guide, /href="\/game\/ruins"/);
  assert.match(guide, /href="\/game\/hospital"/);
  assert.doesNotMatch(
    html,
    /Calder|Vhar|Floor 2|supply locker|research apparatus|calibration note/i,
  );
  const entrance = (await viewRuins()).html;
  assert.doesNotMatch(entrance, /drevan-ruins-|locations-heading/);
  assert.match(entrance, /Enter The Ruins/);
  await explore("enter");
  const start = (await viewRuins()).html;
  for (const { enemy, portrait, description } of ruinsEnemies) {
    for (const page of [html, entrance, start]) {
      assert.ok(!page.includes(portrait));
      assert.ok(!page.includes(enemy.name));
      assert.ok(!page.includes(description));
    }
  }
});

test("Ruins entrance, adjacency, discoveries, replay protection, and normal exit", async (t) => {
  const rolls = [0, 0.24];
  const random = t.mock.method(Math, "random", () => rolls.shift() ?? 0.99);
  assert.equal((await request(ruinsPage)).headers.get("location"), "/");
  assert.match(
    (await request("/game/nexaris", { headers: { cookie } })).html,
    /href="\/game\/ruins"/,
  );
  assert.match((await viewRuins()).html, /Enter The Ruins/);
  await explore("enter");
  const start = await viewRuins();
  assert.equal(start.status, 200);
  assert.match(start.html, /Position \(0, 0\)/);
  assert.match(
    start.html,
    /class="ruins-map" data-ruins-map(?:="")? data-position="0" data-size="7"[^>]* action="\/game\/ruins\/action"/,
  );
  assert.match(
    start.html,
    /data-player-tile(?:="")? role="img" aria-label="Your position \(0, 0\), entrance and exit"/,
  );
  assert.match(start.html, /<script type="module" src="\/js\/ruins-map\.js"/);
  assert.match(
    start.html,
    /aria-label="Move east to \(1, 0\)"[^>]*><span class="ruins-tile__symbol ruins-tile__symbol--move" data-symbol="•" aria-hidden="true"></,
  );
  assert.doesNotMatch(
    start.html,
    /gold discovery|item discovery|gold-cache|potion-cache|ruins-tile--gold|ruins-tile--item|loose slab|cracked supply case/i,
  );
  sqlite
    .prepare(
      "UPDATE users SET ruins_state = json_set(ruins_state, '$.floors[0].discoveries', json(?), '$.floors[0].enemies', json(?))",
    )
    .run(
      JSON.stringify([
        { id: "gold-cache", tile: 1, claimed: false },
        { id: "potion-cache", tile: 14, claimed: false },
      ]),
      JSON.stringify([{ enemyId: "vault-scavenger", tile: 9 }]),
    );
  const originalCaches = placedCaches();
  assert.deepEqual(originalCaches, [
    { id: "gold-cache", tile: 1, claimed: false },
    { id: "potion-cache", tile: 14, claimed: false },
  ]);
  await explore("enter", undefined, 0);
  assert.deepEqual(placedCaches(), originalCaches);
  assert.equal(random.mock.callCount(), 28);
  assert.doesNotMatch(
    start.html,
    /ruins-tile--enemy|>X<|X: Enemy|enemy encounter/i,
  );
  assert.equal(
    (start.html.match(/class="ruins-tile(?: |")/g) ?? []).length,
    49,
  );
  assert.equal((start.html.match(/name="destination"/g) ?? []).length, 2);
  assert.deepEqual(ownedItems(), [{ item_id: 4, quantity: 1 }]);

  for (const invalid of [-1, 2, 8, 49]) {
    await explore("move", invalid);
    assert.equal(ruinsState().ruins_tile, 0);
  }

  const revision = ruinsState().ruins_revision;
  const moves = await Promise.all([
    explore("move", 1, revision),
    explore("move", 1, revision),
  ]);
  assert.equal(
    moves.filter((r) => r.headers.get("location")?.includes("collect")).length,
    1,
  );
  const goldLocation = moves
    .map((move) => move.headers.get("location") ?? "")
    .find((location) => location.includes("collect"));
  assert.ok(goldLocation);
  const goldPage = await request(goldLocation, { headers: { cookie } });
  assert.match(
    goldPage.html,
    /data-position="1" data-size="7" data-restore-focus/,
  );
  assert.match(goldPage.html, /notification--success[\s\S]*You collect 8 gold/);
  assert.match(goldPage.html, /<strong>Discovery\.<\/strong>/);
  assert.equal(player().gold, 108);
  assert.deepEqual(ownedItems(), [{ item_id: 4, quantity: 1 }]);
  assert.doesNotMatch(goldPage.html, /cracked supply case|potion-cache/);
  const refreshed = (await viewRuins()).html;
  assert.match(refreshed, /Position \(1, 0\)/);
  assert.match(refreshed, /You already collected this cache/);
  assert.doesNotMatch(refreshed, /<strong>Discovery\.<\/strong>/);
  const refusedExit = await followAction(await explore("exit"));
  assert.match(refusedExit.html, /Return to this floor’s entrance/);
  assert.doesNotMatch(refusedExit.html, /<strong>Discovery\.<\/strong>/);
  assert.equal(placedCaches()?.[0].claimed, true);
  assert.equal(ruinsState().ruins_tile, 1);

  await explore("move", 0);
  const oldReward = await request(goldLocation, { headers: { cookie } });
  assert.doesNotMatch(
    oldReward.html,
    /You collect 8 gold|<strong>Discovery\.<\/strong>/,
  );
  await explore("move", 7);
  assert.match(
    (await viewRuins()).html,
    /ruins-empty[^>]*>There’s nothing to do here/,
  );
  const discovery = await explore("move", 14);
  const itemLocation = discovery.headers.get("location");
  assert.ok(itemLocation);
  const itemPage = await request(itemLocation, { headers: { cookie } });
  assert.match(
    itemPage.html,
    /notification--success[\s\S]*You collect 1 × Lesser Potion/,
  );
  assert.match(itemPage.html, /src="\/images\/potion-cache\.webp"/);
  assert.deepEqual(ownedItems(), [
    { item_id: 1, quantity: 1 },
    { item_id: 4, quantity: 1 },
  ]);
  for (const tile of [7, 0]) await explore("move", tile);
  assert.equal(
    (await explore("exit")).headers.get("location"),
    "/game/ruins/summary",
  );
  assert.equal(ruinsState().ruins_tile, null);
  assert.equal(placedCaches(), null);
  const summaryPage = await request("/game/ruins/summary", {
    headers: { cookie },
  });
  assert.match(summaryPage.html, /Returned to Nexaris/);
  assert.match(summaryPage.html, /8 gold/);
  assert.match(summaryPage.html, /Lesser Potion/);
  assert.match(summaryPage.html, /Tiles explored[\s\S]*4 \/ 49/);
  assert.match(summaryPage.html, /Discoveries made[\s\S]*2/);
  assert.equal(expeditionSummary().goldAcquired, 8);
  assert.equal(expeditionSummary().discoveriesMade, 2);
  const historical = {
    id: 9999,
    name: "Archived Expedition Relic",
    image: null,
    quantity: 2,
  };
  sqlite
    .prepare(
      `
    UPDATE users SET ruins_summary = json_set(ruins_summary, '$.itemsAcquired', json(?))
  `,
    )
    .run(JSON.stringify([historical]));
  const archive = await request("/game/ruins/summary", { headers: { cookie } });
  assert.match(
    archive.html,
    /Archived Expedition Relic<\/strong><\/div><\/div><span class="text-muted">Quantity: 2/,
  );
  await explore("enter");
  assert.notDeepEqual(placedCaches(), originalCaches);
  assert.equal(ruinsState().ruins_tile, 0);
  assert.deepEqual(ownedItems(), [
    { item_id: 1, quantity: 1 },
    { item_id: 4, quantity: 1 },
  ]);
});

test("Ruins location survives logout and login, and other gameplay is blocked", async () => {
  sqlite.exec(
    "INSERT INTO inventory (user_id, item_id, quantity) SELECT id, 2, 1 FROM users",
  );
  await post("/game/inventory/equip", { itemId: 2 });
  await enterWithFixtureCaches();
  await explore("move", 7);
  const beforeLogout = placedCaches();
  const logout = await post("/logout");
  assert.equal(logout.headers.get("location"), "/");
  assert.equal((await viewRuins()).headers.get("location"), "/");
  const login = await post("/login", account, "");
  assert.equal(login.headers.get("location"), ruinsPage);
  cookie = sessionCookie(login);
  assert.deepEqual(placedCaches(), beforeLogout);
  assert.match((await viewRuins()).html, /Position \(0, 1\)/);

  for (const path of [
    "/game",
    "/game/nexaris",
    "/game/store",
    "/game/hospital",
    "/game/admin",
    "/game/fishing",
    "/game/arena",
  ]) {
    const blocked = await request(path, { headers: { cookie } });
    assert.match(
      blocked.headers.get("location") ?? "",
      /^\/game\/ruins\?message=/,
    );
  }

  for (const [path, body] of [
    ["/game/hospital", {}],
    ["/game/training", { level: 1 }],
    ["/game/store", { quantities: { 1: 1 } }],
    ["/game/store/sell", {}],
    ["/game/store/manual/review", {}],
    ["/game/store/manual/confirm", {}],
    ["/game/store/manual/edit", {}],
    ["/game/store/manual/cancel", {}],

    ["/game/store/sell-all", {}],
    ["/game/store/bulk/review", {}],
    ["/game/store/bulk/confirm", {}],
    ["/game/store/bulk/cancel", {}],
    ["/game/inventory/equip", { itemId: 2 }],
    ["/game/inventory/unequip", { itemId: 2 }],
    ["/game/admin", { stats: { gold: 999 } }],
    ["/game/fishing", {}],
    ["/game/fishing/net", {}],
  ] as const) {
    assert.match(
      (await post(path, body)).headers.get("location") ?? "",
      /^\/game\/ruins\?message=/,
    );
  }
  assert.equal(player().equipped_weapon_id, 2);
  assert.equal(player().gold, 100);
  assert.equal(player().hp, 25);
});

test("Ruins Recall Beacon is permanent and resets at midnight Central time", async (t) => {
  t.mock.timers.enable({
    apis: ["Date"],
    now: new Date("2026-07-03T04:59:59Z"),
  });
  await enterWithFixtureCaches();
  await explore("move", 1);
  assert.match(
    (await explore("recall")).headers.get("location") ?? "",
    /^\/game\/ruins\/summary/,
  );
  assert.equal(ruinsState().ruins_tile, null);
  assert.equal(ruinsState().recall_date, "2026-07-02");
  assert.equal(player().gold, 108);
  assert.deepEqual(ownedItems(), [{ item_id: 4, quantity: 1 }]);
  assert.equal(expeditionSummary().outcome, "recall");
  assert.deepEqual(expeditionSummary().consumablesUsed, [
    { id: 4, name: "Recall Beacon", image: null, quantity: 1 },
  ]);

  await enterWithFixtureCaches();
  assert.match((await viewRuins()).html, /on cooldown/);
  await explore("recall");
  assert.equal(ruinsState().ruins_tile, 0);

  t.mock.timers.tick(1000);
  assert.match((await viewRuins()).html, /Recall Beacon available/);
  await explore("recall");
  assert.equal(ruinsState().ruins_tile, null);
  assert.equal(ruinsState().recall_date, "2026-07-03");
});

test("a failed Ruins move rolls back the discovery and allows a retry", async (t) => {
  await enterWithFixtureCaches();
  await explore("move", 7);
  assert.equal(ruinsState().ruins_tile, 7);
  const initial = ruinsState();
  const supplies = ownedItems();
  t.mock.method(console, "error", () => {});
  sqlite.exec(`
    CREATE TRIGGER fail_discovery BEFORE UPDATE OF ruins_tile ON users
    BEGIN
      SELECT RAISE(ABORT, 'Test movement write failure');
    END;
  `);

  try {
    assert.equal((await explore("move", 14)).status, 500);
    assert.deepEqual(ruinsState(), initial);
    assert.deepEqual(ownedItems(), supplies);
  } finally {
    sqlite.exec("DROP TRIGGER fail_discovery;");
  }

  assert.equal((await explore("move", 14, initial.ruins_revision)).status, 303);
  assert.equal(ruinsState().ruins_tile, 14);
  assert.deepEqual(ownedItems(), [
    { item_id: 1, quantity: 1 },
    { item_id: 4, quantity: 1 },
  ]);
});

test("cache claims survive revisits and gold is available again at Central midnight", async (t) => {
  t.mock.timers.enable({
    apis: ["Date"],
    now: new Date("2026-07-03T04:59:59Z"),
  });
  await enterWithFixtureCaches();
  for (const tile of [1, 0, 1, 0, 7, 14, 7, 14, 7, 0])
    await explore("move", tile);
  assert.equal(player().gold, 108);
  assert.equal(ownedItems()[0].quantity, 1);
  assert.ok(placedCaches()?.every(({ claimed }) => claimed));
  await explore("exit");

  await enterWithFixtureCaches();
  const blocked = await followAction(await explore("move", 1));
  assert.match(blocked.html, /after midnight Central time/);
  assert.equal(player().gold, 108);
  assert.equal(placedCaches()?.[0].claimed, false);

  t.mock.timers.tick(1000);
  for (const tile of [0, 1, 0, 7, 14]) await explore("move", tile);
  assert.equal(player().gold, 116);
  assert.equal(ruinsState().ruins_gold_claim_date, "2026-07-03");
  assert.equal(ownedItems()[0].quantity, 2);
  await explore("recall");
  assert.equal(placedCaches(), null);
  assert.equal(ruinsState().ruins_gold_claim_date, "2026-07-03");

  await enterWithFixtureCaches();
  await explore("move", 1);
  assert.equal(player().gold, 116);
});

test("capped gold and full inventory leave caches available for retry", async () => {
  await enterWithFixtureCaches();
  sqlite.prepare("UPDATE users SET gold = ?").run(Number.MAX_SAFE_INTEGER);
  sqlite
    .prepare(
      "INSERT INTO inventory (user_id, item_id, quantity) SELECT id, 1, ? FROM users",
    )
    .run(Number.MAX_SAFE_INTEGER);
  const capped = await followAction(await explore("move", 1));
  assert.match(capped.html, /cannot carry any more gold/);
  assert.doesNotMatch(capped.html, /<strong>Discovery\.<\/strong>/);
  assert.equal(ruinsState().ruins_gold_claim_date, null);
  for (const tile of [0, 7]) await explore("move", tile);
  assert.match(
    (await followAction(await explore("move", 14))).html,
    /cannot carry any more of this item/,
  );
  assert.ok(placedCaches()?.every(({ claimed }) => !claimed));

  sqlite.prepare("UPDATE users SET gold = ?").run(Number.MAX_SAFE_INTEGER - 3);
  sqlite
    .prepare("UPDATE inventory SET quantity = ? WHERE item_id = 1")
    .run(Number.MAX_SAFE_INTEGER - 1);
  for (const tile of [7, 14, 7, 0]) await explore("move", tile);
  assert.match(
    (await followAction(await explore("move", 1))).html,
    /You collect 3 gold/,
  );
  assert.equal(player().gold, Number.MAX_SAFE_INTEGER);
  assert.equal(ownedItems()[0].quantity, Number.MAX_SAFE_INTEGER);
  assert.ok(placedCaches()?.every(({ claimed }) => claimed));
});

test("an expedition already underway before migration receives no caches until re-entry", async () => {
  sqlite.exec(
    `UPDATE users SET ruins_tile = 0, ruins_revision = 5, gold = 116,
       ruins_state = '{"version":1,"currentFloor":"floor-1","floors":[{"floorId":"floor-1","definitionVersion":1,"explored":[0],"enemies":[],"discoveries":[],"completed":false}]}'`,
  );
  for (const tile of [1, 0, 7, 14, 7, 0]) await explore("move", tile);
  assert.equal(player().gold, 116);
  assert.deepEqual(ownedItems(), []);
  assert.deepEqual(placedCaches(), []);
  await explore("exit");
  await explore("enter");
  assert.equal(placedCaches()?.length, 4);
});

test("entering an occupied Ruins tile fights and clears the enemy once", async (t) => {
  sqlite.exec("UPDATE users SET exp = 30");
  const random = t.mock.method(Math, "random", () => 0);
  await reachScavenger();
  assert.equal(player().hp, 25);
  assert.equal(ruinsState().exp, 30);
  random.mock.mockImplementation(() => 0.99);
  const beforeFight = placedCaches();
  const revision = ruinsState().ruins_revision;
  await Promise.all([
    explore("move", 9, revision),
    explore("move", 9, revision),
  ]);
  assert.equal(ruinsState().ruins_tile, 9);
  assert.deepEqual(placedCaches(), beforeFight);
  assert.equal(ruinsState().exp, 60);
  // The route to the Scavenger collects 8 gold before the maximum 35-gold win.
  assert.equal(player().gold, 100 + 8 + 35);
  assert.equal(player().hp, 21);
  assert.deepEqual(
    {
      goldAcquired: expeditionStats().goldAcquired,
      xpGained: expeditionStats().xpGained,
      levelsGained: expeditionStats().levelsGained,
      enemiesEncountered: expeditionStats().enemiesEncountered,
      enemiesDefeated: expeditionStats().enemiesDefeated,
      hpLost: expeditionStats().hpLost,
    },
    {
      goldAcquired: 43,
      xpGained: 30,
      levelsGained: 1,
      enemiesEncountered: 1,
      enemiesDefeated: 1,
      hpLost: 4,
    },
  );
  const report = (await viewRuins()).html;
  assert.match(report, /wins\./);
  assert.doesNotMatch(report, /Loot:/);
  assert.match(
    report,
    /Surroundings[\s\S]*Reward: 35 gold, 30 XP[\s\S]*<details class="disclosure battle-details">/,
  );
  assert.match(report, /max="28" value="21"/);
  const next = (await viewRuins()).html;
  assert.doesNotMatch(next, /wins\./);
  assert.match(next, /max="28" value="21"/);
  await explore("move", 2);
  await explore("move", 9);
  assert.equal(ruinsState().exp, 60);
});

test("the last unexplored square awards the completion bonus once", async () => {
  await explore("enter");
  const explored = Array.from({ length: 49 }, (_, tile) => tile).filter(
    (tile) => tile !== 2,
  );
  sqlite
    .prepare(
      "UPDATE users SET ruins_tile = 1, ruins_state = json_set(ruins_state, '$.floors[0].explored', json(?), '$.floors[0].enemies', json('[]'), '$.floors[0].discoveries', json('[]'))",
    )
    .run(JSON.stringify(explored));
  assert.equal(expeditionStats().clearBonus, undefined);

  const revision = ruinsState().ruins_revision;
  await Promise.all([
    explore("move", 2, revision),
    explore("move", 2, revision),
  ]);
  const cleared = (await viewRuins()).html;
  assert.match(
    cleared,
    /Floor 1 cleared[\s\S]*50 gold, 60 XP, 1 × Lesser Potion/,
  );
  assert.match(cleared, /max="28" value="25"/);
  assert.match((await viewRuins()).html, /max="28" value="25"/);

  for (const tile of [1, 2, 1, 0]) await explore("move", tile);
  await explore("exit");
  const summary = expeditionSummary();
  assert.equal(player().gold, 150);
  assert.equal(ruinsState().exp, 60);
  assert.deepEqual(ownedItems(), [
    { item_id: 1, quantity: 1 },
    { item_id: 4, quantity: 1 },
  ]);
  assert.deepEqual(summary.clearBonus, summary.floors[0].clearBonus);
  assert.deepEqual(summary.itemsAcquired, [summary.clearBonus.potion]);
  assert.equal(summary.goldAcquired, 50);
  assert.equal(summary.xpGained, 60);
  assert.match(
    (await request("/game", { headers: { cookie } })).html,
    /<strong>1<\/strong> Aptitude Point available/,
  );
  assert.equal(summary.levelsGained, 1);
  assert.equal(summary.tilesExplored, 49);
  const page = await request("/game/ruins/summary", { headers: { cookie } });
  assert.equal(page.status, 200);
  assert.match(page.html, /Expedition complete[\s\S]*Floor 1 cleared/);
  assert.doesNotMatch(page.html, /enemy-placeholder\.webp|battle-encounter/);
  await explore("enter");
  assert.equal(expeditionStats().clearBonus, undefined);
});

test("full exploration still requires clearing the last enemy", async (t) => {
  await explore("enter");
  sqlite
    .prepare(
      `UPDATE users SET ruins_state = json_set(ruins_state, '$.floors[0].explored', json(?),
        '$.floors[0].discoveries', json('[]'), '$.floors[0].enemies', json('[{"enemyId":"vault-scavenger","tile":7}]')),
        exp = 30`,
    )
    .run(JSON.stringify(Array.from({ length: 49 }, (_, tile) => tile)));
  t.mock.method(Math, "random", () => 0.99);
  await explore("move", 1);
  await explore("move", 0);
  assert.equal(expeditionStats().clearBonus, undefined);

  await explore("move", 7);
  const stats = expeditionStats();
  assert.equal(stats.enemiesDefeated, 1);
  assert.equal(stats.goldAcquired, 85);
  assert.equal(stats.xpGained, 90);
  assert.equal(stats.levelsGained, 1);
  assert.equal(player().gold, 185);
  assert.equal(ruinsState().exp, 120);
  assert.match(
    (await viewRuins()).html,
    /Floor 1 cleared[\s\S]*Reward: 35 gold, 30 XP/,
  );
});

function equipmentId(name: (typeof ruinsEquipment)[number]["name"]) {
  return sqlite
    .prepare<[string], { id: number }>("SELECT id FROM items WHERE name = ?")
    .get(name)!.id;
}

test("a Scavenger victory stacks and reports multiple drops once even if replayed", async (t) => {
  const sword = equipmentId("Sword +2");
  const armor = equipmentId("Armor +2");
  sqlite.exec(`
    INSERT INTO inventory (user_id, item_id, quantity) SELECT id, 1, 2 FROM users
    UNION ALL SELECT id, ${firstMaterialId}, 2 FROM users
    UNION ALL SELECT id, ${sword}, 1 FROM users;
  `);
  t.mock.method(Math, "random", () => 0);
  await reachScavenger();
  const revision = ruinsState().ruins_revision;

  await explore("move", 9, revision);
  await explore("move", 9, revision);
  assert.deepEqual(ownedItems(), [
    { item_id: 1, quantity: 3 },
    { item_id: 4, quantity: 1 },
    ...materials.slice(0, 8).map((_, index) => ({
      item_id: firstMaterialId + index,
      quantity: index === 0 ? 3 : 1,
    })),
    { item_id: sword, quantity: 2 },
    { item_id: equipmentId("Sword +3"), quantity: 1 },
    { item_id: armor, quantity: 1 },
    { item_id: equipmentId("Armor +3"), quantity: 1 },
  ]);
  assert.equal(player().gold, 100 + 8 + 25);
  assert.equal(ruinsState().exp, 30);
  const report = (await viewRuins()).html;
  assert.match(report, /Reward: 25 gold, 30 XP/);
  assert.match(
    report,
    /aria-labelledby="battle-loot-label"><li>Lesser Potion ×1<\/li><li>Metal Scraps ×1<\/li><li>Frayed Circuitry ×1<\/li>/,
  );
  assert.match(report, /<li>Sword \+2 ×1<\/li><li>Armor \+2 ×1<\/li>/);
  assert.doesNotMatch((await viewRuins()).html, /Lesser Potion ×/);

  assert.match(
    (await post("/game/inventory/equip", { itemId: sword })).headers.get(
      "location",
    ) ?? "",
    /^\/game\/ruins/,
  );
  await explore("recall");
  sqlite.exec("UPDATE users SET exp = 60;");
  const weapons = (
    await request("/game?category=weapon", { headers: { cookie } })
  ).html;
  assert.match(weapons, /Equip Sword \+2/);
  assert.doesNotMatch(weapons, /Equip Armor \+2/);
  const armorPage = (
    await request("/game?category=armor", { headers: { cookie } })
  ).html;
  assert.match(armorPage, /Equip Armor \+2/);
  assert.doesNotMatch(armorPage, /Equip Sword \+2/);

  const { getEffectiveStats } =
    await import("../src/services/inventory/equipment.js");
  const { db } = await import("../src/db/index.js");
  const { users } = await import("../src/db/schema.js");
  const readStats = () => getEffectiveStats(db.select().from(users).get()!);
  const base = readStats();
  await post("/game/inventory/equip?category=weapon", { itemId: sword });
  await post("/game/inventory/equip?category=armor", { itemId: armor });
  assert.deepEqual(readStats(), {
    ...base,
    attackPower: base.attackPower + 2,
    defense: base.defense + 4,
  });
  const gold = player().gold;
  assert.equal(
    (
      await manualThroughReview("/game/store/sell", {
        items: { [`item-${sword}`]: 2 },
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await manualThroughReview("/game/store/sell", {
        items: { [`item-${sword}`]: 1 },
      })
    ).status,
    303,
  );
  assert.equal(player().gold, gold + 15);
  await post("/game/inventory/unequip?category=weapon", { itemId: sword });
  await post("/game/inventory/unequip?category=armor", { itemId: armor });
  assert.deepEqual(readStats(), base);
});

test("a Scavenger loot roll at the cutoff grants no potion", async (t) => {
  t.mock.method(Math, "random", () => 0.2);
  await reachScavenger();

  await explore("move", 9);
  assert.equal(ruinsState().exp, 30);
  assert.deepEqual(ownedItems(), [
    { item_id: 4, quantity: 1 },
    { item_id: firstMaterialId, quantity: 1 },
    { item_id: firstMaterialId + 1, quantity: 1 },
  ]);
  assert.doesNotMatch((await viewRuins()).html, /Lesser Potion ×/);
});

test("a full potion stack leaves the Scavenger victory and other loot intact", async (t) => {
  sqlite
    .prepare(
      "INSERT INTO inventory (user_id, item_id, quantity) SELECT id, 1, ? FROM users",
    )
    .run(Number.MAX_SAFE_INTEGER);
  t.mock.method(Math, "random", () => 0.1);
  await reachScavenger();

  await explore("move", 9);
  assert.equal(ruinsState().exp, 30);
  assert.deepEqual(ownedItems(), [
    { item_id: 1, quantity: Number.MAX_SAFE_INTEGER },
    { item_id: 4, quantity: 1 },
    { item_id: firstMaterialId, quantity: 1 },
    { item_id: firstMaterialId + 1, quantity: 1 },
    { item_id: firstMaterialId + 2, quantity: 1 },
  ]);
  assert.doesNotMatch((await viewRuins()).html, /Lesser Potion ×/);
});

test("a failed Ruins reward write rolls back loot and leaves the encounter pending", async (t) => {
  t.mock.method(Math, "random", () => 0);
  t.mock.method(console, "error", () => {});
  await reachScavenger();
  const initial = player();
  const expedition = ruinsState();
  const owned = ownedItems();
  sqlite.exec(`
    CREATE TRIGGER fail_ruins_reward BEFORE UPDATE OF exp ON users
    BEGIN
      SELECT RAISE(ABORT, 'Test Ruins reward write failure');
    END;
  `);
  try {
    assert.equal((await explore("move", 9)).status, 500);
    assert.deepEqual(player(), initial);
    assert.deepEqual(ruinsState(), expedition);
    assert.deepEqual(ownedItems(), owned);
    assert.doesNotMatch((await viewRuins()).html, /Loot:/);
  } finally {
    sqlite.exec("DROP TRIGGER fail_ruins_reward");
  }
  assert.equal((await explore("move", 9)).status, 303);
  assert.equal(ruinsState().exp, 30);
  assert.match((await viewRuins()).html, /Metal Scraps ×1/);
});

test("Ruins defeat preserves earlier rewards, returns to Nexaris, and requires healing", async (t) => {
  sqlite.exec("UPDATE users SET hp = 1");
  t.mock.method(Math, "random", () => 0);
  await reachScavenger();
  const fight = await explore("move", 9);
  assert.equal(fight.headers.get("location"), "/game/ruins/summary");
  assert.equal(ruinsState().ruins_tile, null);
  assert.equal(placedCaches(), null);
  assert.ok(ruinsState().ruins_gold_claim_date);
  assert.equal(ruinsState().exp, 0);
  assert.equal(player().hp, 0);
  assert.equal(player().gold, 108);
  assert.deepEqual(ownedItems(), [{ item_id: 4, quantity: 1 }]);
  const defeat = await request("/game/ruins/summary", { headers: { cookie } });
  assert.match(defeat.html, /Expedition ended in defeat/);
  assert.match(
    defeat.html,
    /<a class="button" href="\/game\/hospital">Revive at Sanctum/,
  );
  assert.doesNotMatch(defeat.html, /Begin another expedition/);
  assert.match(defeat.html, /Battle summary/);
  assert.match(defeat.html, /Vault Scavenger/);
  assert.equal(
    defeat.html.match(
      /<img\b[^>]*\bsrc="\/images\/ruins-vault-scavenger\.webp"/g,
    )?.length,
    1,
  );
  assert.equal(expeditionSummary().terminalBattle?.playerHp, 0);
  assert.match(
    (await request("/game/ruins/summary", { headers: { cookie } })).html,
    /Battle summary/,
  );
  assert.equal(expeditionSummary().enemiesEncountered, 1);
  assert.equal(expeditionSummary().enemiesDefeated, 0);
  assert.equal(expeditionSummary().hpLost, 1);
  await explore("enter");
  assert.equal(ruinsState().ruins_tile, null);
  sqlite.exec(
    "INSERT INTO inventory (user_id, item_id, quantity) SELECT id, 1, 1 FROM users",
  );
  await post("/game/inventory/use", { itemId: 1 });
  assert.equal(player().hp, 0);
  await post("/game/hospital/revive");
  const revived = await request("/game/ruins/summary", { headers: { cookie } });
  assert.match(
    revived.html,
    /Expedition ended in defeat[\s\S]*HP at expedition end<\/strong> 0 \/ 25/,
  );
  assert.match(
    revived.html,
    /Current HP<\/strong> 1 \/ 25[\s\S]*Heal at Sanctum[\s\S]*Begin another expedition/,
  );
  assert.doesNotMatch(revived.html, /Revive at Sanctum/);
  await explore("enter");
  assert.equal(ruinsState().ruins_tile, 0);
});

test("Ruins draw applies damage but ends the expedition without combat rewards", async (t) => {
  const encounter = getRuinsEncounter("vault-scavenger");
  const originalEnemy = { ...encounter.enemy };
  Object.assign(encounter.enemy, { hp: 100000, attackPower: 1, speed: 1 });
  t.after(() => {
    Object.assign(encounter.enemy, originalEnemy);
  });
  sqlite.exec("UPDATE users SET hp = 322, exp = 5148000");
  t.mock.method(Math, "random", () => 0.5);

  await reachScavenger();
  assert.equal(
    (await explore("move", 9)).headers.get("location"),
    "/game/ruins/summary",
  );
  assert.equal(ruinsState().ruins_tile, null);
  assert.equal(player().gold, 108);
  assert.equal(placedCaches(), null);
  assert.ok(ruinsState().ruins_gold_claim_date);
  assert.equal(ruinsState().exp, 5148000);
  assert.ok(player().hp > 0 && player().hp < 322);
  assert.deepEqual(ownedItems(), [{ item_id: 4, quantity: 1 }]);
  const draw = await request("/game/ruins/summary", { headers: { cookie } });
  assert.match(draw.html, /Expedition ended in stalemate/);
  assert.match(draw.html, /The battle ended in a draw/);
  assert.match(draw.html, /<\/span> encountered\./);
  assert.equal(
    draw.html.match(/<img\b[^>]*\bsrc="\/images\/ruins-vault-scavenger\.webp"/g)
      ?.length,
    1,
  );
  assert.equal(expeditionSummary().terminalBattle?.playerHp, player().hp);
  assert.equal(expeditionSummary().enemiesEncountered, 1);
  assert.equal(expeditionSummary().enemiesDefeated, 0);
  assert.equal(expeditionSummary().hpLost, 322 - player().hp);
});

test("Ruins permit healing but block the retired allocation route", async () => {
  sqlite.exec("UPDATE users SET hp = 20, exp = 60");
  sqlite.exec(
    "INSERT INTO inventory (user_id, item_id, quantity) SELECT id, 1, 2 FROM users",
  );
  await enterWithFixtureCaches();
  await explore("move", 7);
  const before = await viewRuins();
  assert.match(
    before.html,
    /Quantity: 2[\s\S]*aria-label="Use Lesser Potion"[^>]*>Use/,
  );
  assert.match(before.html, /10 HP capacity/);
  assert.match(before.html, /max="28" value="20"/);
  assert.doesNotMatch(before.html, /Unspent Attribute Points/);
  const bulk = await post("/game/progression", {
    allocations: { fortitude: 1 },
  });
  assert.match(
    bulk.headers.get("location") ?? "",
    /^\/game\/ruins\?message=Leave/,
  );
  assert.equal(player().hp, 20);
  assert.match(
    (await post("/game/inventory/use", { itemId: 1 })).headers.get(
      "location",
    ) ?? "",
    /Restored%208%20HP/,
  );
  assert.equal(player().hp, 28);
  assert.deepEqual(expeditionStats().consumablesUsed, [
    { id: 1, name: "Lesser Potion", image: null, quantity: 1 },
  ]);
  assert.match((await viewRuins()).html, /max="28" value="28"/);
  assert.equal(ruinsState().ruins_tile, 7);
  assert.deepEqual(ownedItems(), [
    { item_id: 1, quantity: 1 },
    { item_id: 4, quantity: 1 },
  ]);

  sqlite.exec("UPDATE users SET hp = 0");
  await post("/game/inventory/use", { itemId: 1 });
  assert.equal(player().hp, 0);
  assert.deepEqual(ownedItems(), [
    { item_id: 1, quantity: 1 },
    { item_id: 4, quantity: 1 },
  ]);
});

test("Ruins marks the discovered stairs and shows descent only on the stairs", async () => {
  await enterWithFixtureCaches();
  const entrance = (await viewRuins()).html;
  assert.doesNotMatch(
    entrance,
    /ruins-tile--stairs|ruins-descend-stairs\.webp/,
  );
  assert.doesNotMatch(entrance, /Descend to Floor 2/);

  await explore("move", 1);
  const discovered = (await followAction(await explore("move", 2))).html;
  assert.match(discovered, /Floor 2 permanently unlocked/);
  assert.match(
    discovered,
    /ruins-tile--explored ruins-tile--stairs ruins-tile--player" data-player-tile(?:="")? role="img" aria-label="Your position \(2, 0\), stairs to Floor 2"[^>]*><img[^>]*ruins-descend-stairs\.webp[^>]*\/><span class="ruins-tile__symbol" data-symbol="↓2" aria-hidden="true"><\/span><img[^>]*ruins-player-marker\.webp/,
  );
  assert.match(discovered, /id="ruins-floor">Floor 1</);
  assert.match(
    discovered,
    /<button type="submit" value="descend" name="action">Descend to Floor 2<\/button>/,
  );

  await explore("move", 1);
  const nearby = (await viewRuins()).html;
  assert.match(
    nearby,
    /aria-label="Move east to \(2, 0\), stairs to Floor 2"[^>]*><img[^>]*ruins-descend-stairs\.webp[^>]*\/><span class="ruins-tile__symbol" data-symbol="↓2" aria-hidden="true"></,
  );
  assert.doesNotMatch(nearby, /Descend to Floor 2/);
});

function savedRuinsMap(): RuinsState | null {
  const json = ruinsState().ruins_state;
  return json ? JSON.parse(json) : null;
}

function enterFloor(floorId: string) {
  return post(ruinsPage + "/action", {
    action: "enter",
    floorId,
    revision: ruinsState().ruins_revision,
  });
}

test("Ruins unlocks direct entry and restores independent floor visits and shared supplies", async (t) => {
  const beforeEntry = ruinsState();
  assert.doesNotMatch((await viewRuins()).html, /name="floorId"/);
  for (const floorId of ["floor-2", "floor-3", "constructor"]) {
    assert.match(
      (await followAction(await enterFloor(floorId))).html,
      /unavailable for entry/,
    );
    assert.deepEqual(ruinsState(), beforeEntry);
  }
  assert.deepEqual(ownedItems(), []);

  await enterWithFixtureCaches();
  const fromEntrance = ruinsState();
  await explore("ascend");
  await explore("descend");
  await explore("move", 49);
  assert.deepEqual(ruinsState(), fromEntrance);
  await explore("move", 1);
  await explore("move", 2);
  await explore("move", 1);
  await explore("move", 2);
  assert.deepEqual(
    sqlite.prepare("SELECT user_id, floor_id FROM ruins_floor_unlocks").all(),
    [{ user_id: 1, floor_id: "floor-2" }],
  );
  const first = savedRuinsMap()!.floors[0];
  assert.equal(first.discoveries[0].claimed, true);
  assert.equal(first.enemies.length, 1);
  const revision = ruinsState().ruins_revision;
  const stats = expeditionStats();
  const inventoryBefore = ownedItems();
  sqlite.exec("UPDATE users SET hp = 11");
  const random = t.mock.method(Math, "random", () => 0);
  await Promise.all([
    explore("descend", undefined, revision),
    explore("descend", undefined, revision),
  ]);
  assert.equal(ruinsState().ruins_revision, revision + 1);
  assert.equal(ruinsState().ruins_tile, 1);
  assert.equal(savedRuinsMap()!.currentFloor, "floor-2");
  const second = savedRuinsMap()!.floors[1];
  assert.deepEqual(second.explored, [1]);
  assert.equal(second.enemies.length, 11);
  assert.deepEqual(
    second.discoveries.map(({ id }) => id),
    ["cobalt-deposit", "quartz-deposit"],
  );
  assert.doesNotMatch((await viewRuins()).html, /Resonance Drone|potion-cache/);
  await explore("exit");
  assert.equal(ruinsState().ruins_revision, revision + 1);
  await explore("ascend");
  assert.equal(ruinsState().ruins_tile, 2);
  assert.deepEqual(savedRuinsMap()!.floors[0], first);

  const populationRolls = random.mock.callCount();
  await explore("descend");
  assert.equal(random.mock.callCount(), populationRolls);
  assert.deepEqual(savedRuinsMap()!.floors[1], second);
  assert.equal(player().hp, 11);
  assert.deepEqual(expeditionStats(), stats);
  assert.deepEqual(ownedItems(), inventoryBefore);

  await explore("move", 0);
  await explore("exit");
  assert.equal(savedRuinsMap(), null);
  assert.equal(expeditionStats(), null);
  assert.deepEqual(expeditionSummary().floors, [
    {
      floorId: "floor-1",
      name: "Floor 1",
      tilesExplored: 3,
      totalTiles: 49,
      completed: false,
    },
    {
      floorId: "floor-2",
      name: "Floor 2",
      tilesExplored: 2,
      totalTiles: 39,
      completed: false,
    },
  ]);
  assert.equal(expeditionSummary().deepestFloor, "floor-2");
  assert.match((await viewRuins()).html, /<option value="floor-2">Floor 2/);
  await enterFloor("floor-2");
  assert.equal(ruinsState().ruins_tile, 0);
  assert.deepEqual(
    savedRuinsMap()!.floors.map(({ floorId }) => floorId),
    ["floor-2"],
  );
  await explore("move", 1);
  await explore("ascend");
  assert.deepEqual(savedRuinsMap()!.floors[1].explored, [2]);
  await explore("descend");
  await explore("recall");
  assert.equal(expeditionSummary().outcome, "recall");
  assert.deepEqual(
    expeditionSummary().floors.map(
      ({ floorId }: { floorId: string }) => floorId,
    ),
    ["floor-2", "floor-1"],
  );
  assert.equal(expeditionSummary().consumablesUsed[0].name, "Recall Beacon");
  assert.equal(savedRuinsMap(), null);

  await explore("enter");
  await explore("recall");
  assert.equal(savedRuinsMap()!.currentFloor, "floor-1");
  assert.equal(expeditionSummary(), null);
});

test("Ruins rolls back unlocks and travel and rejects a competing SQLite writer", async () => {
  await enterWithFixtureCaches();
  await explore("move", 1);
  const beforeUnlock = ruinsState();
  sqlite.exec(`
    CREATE TRIGGER fail_stair BEFORE UPDATE OF ruins_tile ON users
    WHEN NEW.ruins_tile = 2 BEGIN SELECT RAISE(ABORT, 'stair write failed'); END;
  `);
  try {
    assert.equal((await explore("move", 2)).status, 500);
    assert.deepEqual(ruinsState(), beforeUnlock);
    assert.equal(
      sqlite.prepare("SELECT count(*) FROM ruins_floor_unlocks").pluck().get(),
      0,
    );
  } finally {
    sqlite.exec("DROP TRIGGER fail_stair");
  }
  await explore("move", 2);
  const beforeTravel = ruinsState();
  const inventoryBeforeTravel = ownedItems();
  sqlite.exec(`
    CREATE TRIGGER fail_travel BEFORE UPDATE OF ruins_state ON users
    WHEN json_extract(NEW.ruins_state, '$.currentFloor') = 'floor-2'
    BEGIN SELECT RAISE(ABORT, 'travel write failed'); END;
  `);
  try {
    assert.equal((await explore("descend")).status, 500);
    assert.deepEqual(ruinsState(), beforeTravel);
    assert.deepEqual(ownedItems(), inventoryBeforeTravel);
  } finally {
    sqlite.exec("DROP TRIGGER fail_travel");
  }

  const { actInRuins } = await import("../src/services/ruins/ruins.js");
  const competing = new Database(process.env.DATABASE_URL!, { timeout: 0 });
  try {
    const database = drizzle(competing);
    sqlite.exec("BEGIN IMMEDIATE");
    try {
      assert.throws(
        () =>
          actInRuins(
            1,
            beforeTravel.ruins_revision,
            { kind: "descend" },
            database,
          ),
        { code: "SQLITE_BUSY" },
      );
    } finally {
      sqlite.exec("ROLLBACK");
    }
    assert.deepEqual(ruinsState(), beforeTravel);
    await explore("descend");
    const committed = ruinsState();
    const stale = actInRuins(
      1,
      beforeTravel.ruins_revision,
      { kind: "descend" },
      database,
    );
    assert.match(stale.message ?? "", /expedition has moved on/);
    assert.deepEqual(ruinsState(), committed);
  } finally {
    competing.close();
  }
});

test("Floor 2 completion and Floor 1 rewards remain independent across travel", async () => {
  await enterWithFixtureCaches();
  sqlite
    .prepare(
      `
    UPDATE users SET ruins_tile = 1, ruins_state = json_set(ruins_state,
      '$.floors[0].enemies', json('[]'), '$.floors[0].explored', json(?))
  `,
    )
    .run(
      JSON.stringify(
        Array.from({ length: 49 }, (_, tile) => tile).filter(
          (tile) => tile !== 2,
        ),
      ),
    );
  await explore("move", 2);
  await explore("descend");
  sqlite
    .prepare(
      `
    UPDATE users SET ruins_state = json_set(ruins_state,
      '$.floors[1].enemies', json('[{"enemyId":"containment-architect","tile":48}]'), '$.floors[1].explored', json(?))
  `,
    )
    .run(
      JSON.stringify(
        [...getRuinsFloor("floor-2")!.walkable].filter((tile) => tile !== 2),
      ),
    );
  await explore("move", 2);
  assert.equal(savedRuinsMap()!.floors[1].completed, true);
  await explore("move", 1);
  await explore("ascend");
  await explore("descend");
  await explore("move", 2);
  await explore("recall");
  const summary = expeditionSummary();
  assert.deepEqual(
    summary.floors.map(({ completed }: { completed: boolean }) => completed),
    [true, true],
  );
  assert.equal(summary.goldAcquired, 50);
  assert.equal(summary.xpGained, 60);
  assert.equal(summary.itemsAcquired.length, 1);
  assert.equal(summary.itemsAcquired[0].quantity, 1);
  assert.equal(summary.tilesExplored, 88);
  assert.equal(summary.totalTiles, 88);
  assert.equal(summary.floors[1].totalTiles, 39);
  const receipt = await openReceipt();
  assert.equal(receipt.status, 200);
  assert.match(
    receipt.html,
    /Emergency extraction[\s\S]*88 \/ 88[\s\S]*Floors visited/,
  );
});

test("Floor 2 movement resolves a concealed ordinary encounter and grants only its rewards", async (t) => {
  await reachScavenger();
  await explore("descend");
  sqlite.exec(
    `UPDATE users SET exp = 6300, hp = 52, ruins_state = json_set(ruins_state, '$.floors[1].discoveries', json('[]'), '$.floors[1].enemies', json('[{"enemyId":"ruptured-specimen","tile":2}]'))`,
  );
  assert.doesNotMatch(
    (await viewRuins()).html,
    /ruptured-specimen|Ruptured Specimen|Frenzy/,
  );
  const before = expeditionStats();
  const inventoryBefore = ownedItems();
  t.mock.method(Math, "random", () => 0.25);
  const battle = await followAction(await explore("move", 2));
  assert.match(battle.html, /Ruptured Specimen<\/span> encountered/);
  assert.match(battle.html, /activates Frenzy\. Attack Power rises to 15/);
  assert.match(battle.html, /Metal Scraps ×1/);
  assert.deepEqual(savedRuinsMap()!.floors[1].enemies, []);
  const after = expeditionStats();
  assert.equal(after.enemiesDefeated, before.enemiesDefeated + 1);
  assert.equal(after.goldAcquired - before.goldAcquired, 58);
  assert.equal(after.xpGained - before.xpGained, 70);
  assert.deepEqual(ownedItems(), [
    ...inventoryBefore,
    { item_id: firstMaterialId, quantity: 1 },
  ]);
});

test("Floor 2 draw ends the trip and preserves the permanent unlock", async (t) => {
  const encounter = getRuinsEncounter("hemovore");
  const originalEnemy = { ...encounter.enemy };
  Object.assign(encounter.enemy, { hp: 100000, attackPower: 1, speed: 1 });
  t.after(() => Object.assign(encounter.enemy, originalEnemy));
  sqlite.exec("UPDATE users SET hp = 322, exp = 5148000");
  await reachScavenger();
  await explore("descend");
  sqlite.exec(
    `UPDATE users SET ruins_state = json_set(ruins_state, '$.floors[1].discoveries', json('[]'), '$.floors[1].enemies', json('[{"enemyId":"hemovore","tile":2}]'))`,
  );
  t.mock.method(Math, "random", () => 0.5);
  assert.equal(savedRuinsMap()!.floors[1].enemies[0].tile, 2);
  const draw = await explore("move", 2);
  assert.equal(draw.headers.get("location"), "/game/ruins/summary");
  assert.equal(expeditionSummary().outcome, "draw");
  assert.equal(expeditionSummary().terminalFloor, "floor-2");
  assert.equal(expeditionSummary().goldAcquired, 8);
  assert.equal(expeditionSummary().xpGained, 0);
  assert.match(
    (await followAction(draw)).html,
    /uses Regeneration and restores/,
  );
  assert.equal(savedRuinsMap(), null);
  await enterFloor("floor-2");
  assert.equal(savedRuinsMap()!.currentFloor, "floor-2");
});

test("Floor 2 terrain and optional interactions are enforced by the current saved visit", async () => {
  await reachScavenger();
  await explore("descend");
  sqlite.exec(
    `UPDATE users SET ruins_state = json_set(ruins_state, '$.floors[1].enemies', json('[]'))`,
  );

  const entrance = (await viewRuins()).html;
  assert.match(entrance, /ruins-tile--wall/);
  assert.match(entrance, /ruins-tile--flooded/);
  assert.match(entrance, /\(3, 0\), wall/);
  assert.match(entrance, /\(4, 3\), flooded terrain/);
  assert.doesNotMatch(
    entrance,
    /locker|apparatus|supply-locker|research-apparatus/i,
  );
  const beforeRemote = ruinsState();
  const remote = await followAction(await explore("interact"));
  assert.match(remote.html, /nothing to interact with here/);
  assert.deepEqual(ruinsState(), beforeRemote);

  await explore("move", 2);
  const beforeWall = ruinsState();
  assert.doesNotMatch(
    (await viewRuins()).html,
    /name="destination" value="3"|value="3"[^>]*name="destination"/,
  );
  await explore("move", 3);
  assert.deepEqual(ruinsState(), beforeWall);
  for (const tile of [9, 10, 11, 18]) await explore("move", tile);
  const beforeWater = ruinsState();
  await explore("move", 25);
  assert.deepEqual(ruinsState(), beforeWater);
  for (const tile of [11, 4, 5, 6]) await explore("move", tile);
  assert.match((await viewRuins()).html, /Open supply locker/);
  assert.equal(expeditionStats().discoveriesMade, 1);
  assert.equal(
    ownedItems().some(({ item_id }) => item_id === 1),
    false,
  );

  sqlite
    .prepare(
      "INSERT INTO inventory (user_id, item_id, quantity) VALUES (1, 1, ?)",
    )
    .run(Number.MAX_SAFE_INTEGER);
  const beforeFull = ruinsState();
  const full = await followAction(await explore("interact"));
  assert.match(full.html, /cannot carry any more/);
  assert.match(full.html, /Open supply locker/);
  assert.deepEqual(ruinsState(), beforeFull);
  sqlite.exec("UPDATE inventory SET quantity = 1 WHERE item_id = 1");

  sqlite.exec(`CREATE TRIGGER fail_locker BEFORE UPDATE OF ruins_state ON users
    WHEN json_type(NEW.ruins_state, '$.floors[1].claimedInteractions') = 'array'
    BEGIN SELECT RAISE(ABORT, 'locker write failed'); END`);
  try {
    assert.equal((await explore("interact")).status, 500);
    assert.deepEqual(ruinsState(), beforeFull);
    assert.equal(
      ownedItems().find(({ item_id }) => item_id === 1)?.quantity,
      1,
    );
  } finally {
    sqlite.exec("DROP TRIGGER fail_locker");
  }
  const revision = ruinsState().ruins_revision;
  const submissions = await Promise.all([
    explore("interact", undefined, revision),
    explore("interact", undefined, revision),
  ]);
  assert.ok(
    submissions.some((response) =>
      /You.collect/.test(
        decodeURIComponent(response.headers.get("location") ?? ""),
      ),
    ),
  );
  assert.equal(ruinsState().ruins_revision, revision + 1);
  const beforeDuplicate = ruinsState();
  await explore("interact");
  assert.deepEqual(ruinsState(), beforeDuplicate);
  assert.equal(ownedItems().find(({ item_id }) => item_id === 1)?.quantity, 2);
  assert.deepEqual(savedRuinsMap()!.floors[1].claimedInteractions, [
    "supply-locker",
  ]);

  for (const tile of [5, 4, 11, 10, 9, 2, 1]) await explore("move", tile);
  await explore("ascend");
  await explore("descend");
  assert.deepEqual(savedRuinsMap()!.floors[1].claimedInteractions, [
    "supply-locker",
  ]);
  for (const tile of [2, 9, 10, 17, 24, 23, 22, 29, 28, 35, 42])
    await explore("move", tile);
  assert.equal(ruinsState().ruins_tile, 42);
  const research = (await viewRuins()).html;
  assert.match(research, /Examine research apparatus/);
  assert.doesNotMatch(research, /calibration note|someone has drawn two/);
  assert.match(research, /src="\/images\/research-apparatus\.webp"/);
  const stats = expeditionStats();
  const hp = player().hp;
  const examined = await followAction(await explore("interact"));
  assert.match(examined.html, /Etched runes circle a cracked lens/);
  assert.match(examined.html, /someone has drawn two/);
  assert.doesNotMatch(
    (await viewRuins()).html,
    /Etched runes circle a cracked lens/,
  );
  assert.deepEqual(expeditionStats(), stats);
  assert.equal(player().hp, hp);

  await explore("recall");
  assert.equal(expeditionSummary().discoveriesMade, 2);
  assert.deepEqual(expeditionSummary().itemsAcquired, [
    { id: 1, name: "Lesser Potion", image: null, quantity: 1 },
  ]);
  await enterFloor("floor-2");
  assert.equal(savedRuinsMap()!.floors[0].definitionVersion, 5);
  assert.equal(savedRuinsMap()!.floors[0].claimedInteractions, undefined);
  sqlite.exec(
    `UPDATE users SET ruins_state = json_set(ruins_state, '$.floors[0].enemies', json('[]'))`,
  );
  for (const tile of [1, 2, 9, 10, 11, 4, 5, 6]) await explore("move", tile);
  assert.match((await viewRuins()).html, /Open supply locker/);
  await explore("interact");
  assert.equal(ownedItems().find(({ item_id }) => item_id === 1)?.quantity, 3);
});

for (const version of [1, 2, 3, 4]) {
  test(`an existing Floor 2 v${version} visit keeps its geometry, population and summary denominator`, async () => {
    await reachScavenger();
    await explore("descend");
    const saved = savedRuinsMap()!;
    const previous = saved.floors[1];
    Object.assign(previous, {
      definitionVersion: version,
      discoveries: [],
      explored: version === 1 ? [1, 2, 3] : [1, 2],
      enemies: [{ tile: 20, enemyId: "vault-scavenger" }],
    });
    sqlite
      .prepare("UPDATE users SET ruins_tile = ?, ruins_state = ?")
      .run(version === 1 ? 3 : 2, JSON.stringify(saved));
    const { html } = await viewRuins();
    assert.equal((await viewRuins()).status, 200);
    if (version !== 1) assert.match(html, /ruins-tile--wall/);
    else
      assert.doesNotMatch(
        html,
        /ruins-tile--wall|ruins-tile--flooded|supply locker|research apparatus/,
      );
    if (version === 1) await explore("move", 2);
    await explore("move", 1);
    await explore("ascend");
    await explore("descend");
    assert.deepEqual(savedRuinsMap()!.floors[1], previous);
    await explore("move", 0);
    await explore("exit");
    const totalTiles = version === 1 ? 49 : 39;
    assert.equal(expeditionSummary().floors[1].totalTiles, totalTiles);
    assert.equal(expeditionSummary().totalTiles, 49 + totalTiles);
    const entry = await viewRuins();
    assert.equal(entry.html.match(/<option value="floor-2">/g)?.length, 1);
    await enterFloor("floor-2");
    assert.match((await viewRuins()).html, /ruins-tile--wall/);
  });
}

test("historical expedition summaries still render their original denominator", async () => {
  sqlite.prepare("UPDATE users SET ruins_summary = ?").run(
    JSON.stringify({
      outcome: "exit",
      tilesExplored: 14,
      totalTiles: 49,
      goldAcquired: 8,
      xpGained: 0,
      itemsAcquired: [],
      levelsGained: 0,
      enemiesEncountered: 0,
      enemiesDefeated: 0,
      discoveriesMade: 1,
      hpLost: 0,
      consumablesUsed: [],
      remainingHp: 25,
      maximumHp: 25,
    }),
  );
  const { html } = await request("/game/ruins/summary", {
    headers: { cookie },
  });
  assert.match(html, /<progress[^>]*max="49" value="14"/);
  assert.doesNotMatch(html, /Floors visited/);
});

test("a Dominion win credits only the gold and XP that fit in their balances", async (t) => {
  sqlite
    .prepare("UPDATE users SET gold = ?, exp = ?")
    .run(Number.MAX_SAFE_INTEGER - 2, Number.MAX_SAFE_INTEGER - 3);
  t.mock.method(Math, "random", () => 0.25);

  const fight = await followAction(await post("/game/training", { level: 1 }));

  assert.equal(fight.status, 200);
  assert.match(fight.html, /Reward: 2 gold, 3 XP/);
  assert.equal(ruinsState().exp, Number.MAX_SAFE_INTEGER);
  assert.equal(player().gold, Number.MAX_SAFE_INTEGER);
});

test("rendered pages expose a primary heading, main landmark, and skip target", async () => {
  for (const [route, session] of [
    ["/", ""],
    ["/?view=register", ""],
    ...[
      "/game",
      "/game/nexaris",
      "/game/arena",
      "/game/hospital",
      "/game/store",
      "/game/reliquary",
      "/game/users",
      "/game/users/1",
      "/game/fishing",
      "/game/ruins",
      "/game/users/9999999",
    ].map((route) => [route, cookie]),
  ]) {
    const { html } = await request(route, { headers: { cookie: session } });
    assert.equal(html.match(/<h1\b/g)?.length, 1, route);
    assert.match(html, /<html lang="en">/, route);
    assert.match(html, /href="#main-content"/, route);
    assert.match(html, /<main id="main-content" tabindex="-1">/, route);

    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
    assert.equal(ids.length, new Set(ids).size, route);
    for (const [, references] of html.matchAll(
      /\s(?:for|aria-labelledby|aria-describedby)="([^"]+)"/g,
    )) {
      for (const id of references.split(/\s+/)) {
        assert.ok(ids.includes(id), `${route} references missing ID ${id}`);
      }
    }
  }
});

test("Emporium gives explicit result feedback for purchase and empty selection", async () => {
  const empty = await followAction(
    await buyThroughReview("/game/store", { items: {} }),
  );
  assert.match(
    empty.html,
    /data-result-focus(?:="")?>.*Enter a whole quantity/,
  );

  const purchased = await followAction(
    await buyThroughReview("/game/store", { items: { "item-1": 1 } }),
  );
  assert.match(
    purchased.html,
    /data-result-focus(?:="")?>.*Purchase complete\./,
  );
  assert.deepEqual(ownedItems(), [{ item_id: 1, quantity: 1 }]);
});

function seedCatalog(
  databasePath = path.join(testDirectory, "data/game.sqlite"),
) {
  execFileSync(process.execPath, ["--import", "tsx", "src/db/seed.ts"], {
    cwd: originalDirectory,
    env: { ...process.env, DATABASE_URL: databasePath },
  });
}

test("equipment renaming preserves IDs and owned copies when tier names overlap", () => {
  const { migrationsFolder, legacyFolder } = copyLegacyMigrations(
    "0019_numbered_equipment",
  );
  const databasePath = path.join(testDirectory, "data/legacy-equipment.sqlite");
  const legacy = new Database(databasePath);
  try {
    const database = drizzle(legacy);
    migrate(database, { migrationsFolder: legacyFolder });
    legacy.pragma("foreign_keys = ON");
    legacy.exec(`
      INSERT INTO items (id, name, description, type, level, effect, effect_value)
      VALUES (1, 'Rusted Sword', 'Fixture', 'weapon', 1, 'attack_power', 1),
             (2, 'Sword +1', 'Fixture', 'weapon', 20, 'attack_power', 9),
             (3, 'Armor +9', 'Fixture', 'armor', 100, 'defense', 26);
      INSERT INTO users (id, name, email, password_hash, exp, equipped_weapon_id, equipped_armor_id)
      VALUES (1, 'Legacy gear', 'legacy-gear@example.test', 'fixture', 5148000, 2, 3);
      INSERT INTO inventory (user_id, item_id, quantity) VALUES (1, 1, 1), (1, 2, 2), (1, 3, 1);
    `);
    const readPlayers = () =>
      legacy
        .prepare(
          "SELECT id, exp, hp, character_class, equipped_weapon_id, equipped_armor_id FROM users",
        )
        .all();
    const readInventory = () =>
      legacy
        .prepare(
          "SELECT id, user_id, item_id, quantity FROM inventory ORDER BY id",
        )
        .all();
    const readGear = () =>
      legacy
        .prepare(
          "SELECT id, name, level, effect_value FROM items WHERE id <= 3 ORDER BY id",
        )
        .all();
    const players = readPlayers();
    const inventory = readInventory();
    const expectedGear = [
      { id: 1, name: "Sword +1", level: 1, effect_value: 1 },
      { id: 2, name: "Sword +7", level: 20, effect_value: 9 },
      { id: 3, name: "Armor +15", level: 100, effect_value: 26 },
    ];

    migrate(database, { migrationsFolder });
    assert.deepEqual(readGear(), expectedGear);
    seedCatalog(databasePath);
    assert.deepEqual(readGear(), expectedGear);
    assert.deepEqual(readPlayers(), players);
    assert.deepEqual(readInventory(), inventory);
    assert.equal(
      legacy
        .prepare(
          "SELECT count(*) FROM items WHERE type IN ('weapon', 'armor') AND required_class IS NULL AND fishing_key IS NULL AND equipment_modifiers IS NULL",
        )
        .pluck()
        .get(),
      30,
    );
  } finally {
    legacy.close();
  }
});

test("new catalog items are seeded and purchasable through Emporium", async () => {
  const readCatalog = (database: Database.Database) =>
    database.prepare("SELECT * FROM items ORDER BY id").all();
  const readIdentities = () =>
    sqlite.prepare("SELECT id, name FROM items ORDER BY id").all();
  const savedIdentities = readIdentities();
  sqlite.exec(`
    UPDATE users SET exp = 6300, equipped_weapon_id = 2;
    INSERT INTO inventory (user_id, item_id, quantity) VALUES (1, 2, 2);
  `);
  const savedPlayer = sqlite.prepare("SELECT * FROM users").get();
  const savedInventory = ownedItems();
  seedCatalog();
  const seededCatalog = readCatalog(sqlite);
  seedCatalog();
  assert.deepEqual(readCatalog(sqlite), seededCatalog);
  assert.deepEqual(
    readIdentities().slice(0, savedIdentities.length),
    savedIdentities,
  );
  assert.deepEqual(sqlite.prepare("SELECT * FROM users").get(), savedPlayer);
  assert.deepEqual(ownedItems(), savedInventory);
  assert.deepEqual(
    sqlite
      .prepare(
        "SELECT DISTINCT type, description FROM items WHERE fishing_key IS NULL AND equipment_modifiers IS NULL ORDER BY type, description",
      )
      .all(),
    [
      {
        type: "accessory",
        description: salvagerCharm.description,
      },
      {
        type: "accessory",
        description: "A heavy seal taken from a Warden's armor.",
      },
      {
        type: "accessory",
        description: "An inscribed band that helps travelers endure the road.",
      },
      {
        type: "accessory",
        description:
          "The fractured mechanisms within the signet continue to anticipate movements its wearer has yet to make.",
      },
      { type: "armor", description: "A standard Emporium armor set." },
      { type: "consumable", description: "A standard potion." },
      { type: shovel.type, description: shovel.description },
      {
        type: "material",
        description: mineralDeposits["quartz-deposit"].material.description,
      },
      {
        type: "material",
        description: mineralDeposits["cobalt-deposit"].material.description,
      },
      {
        type: "material",
        description: mineralDeposits["ferrite-deposit"].material.description,
      },
      { type: "material", description: "A material from The Ruins." },
      {
        type: "material",
        description: mineralDeposits["copper-deposit"].material.description,
      },
      {
        type: "utility",
        description: "A reusable tool for returning from The Ruins.",
      },
      { type: "weapon", description: classWeapons[0].description },
      { type: "weapon", description: "A standard Emporium sword." },
      { type: "weapon", description: classWeapons[2].description },
      { type: "weapon", description: classWeapons[1].description },
    ],
  );
  for (const type of ["weapon", "armor"]) {
    assert.deepEqual(
      sqlite
        .prepare(
          "SELECT price, sell_price FROM items WHERE type = ? AND level IN (1, 2) ORDER BY level",
        )
        .all(type),
      [
        { price: 20, sell_price: 10 },
        { price: 30, sell_price: 15 },
      ],
    );
  }
  sqlite.exec(
    "UPDATE users SET equipped_weapon_id = NULL; DELETE FROM inventory",
  );

  const addedGearSql = `
    SELECT name, type, level, effect, effect_value, price, sell_price, image
    FROM items WHERE level > 10 AND fishing_key IS NULL AND equipment_modifiers IS NULL ORDER BY level, type DESC
  `;
  const expectedGear = Array.from({ length: 9 }, (_, index) => {
    const tier = index + 1;
    const prices = {
      level: 10 + tier * 10,
      price: 180 + 120 * tier,
      sell_price: 90 + 60 * tier,
    };
    return [
      {
        ...prices,
        name: `Sword +${tier + 6}`,
        type: "weapon",
        effect: "attack_power",
        effect_value: 6 + 3 * tier,
        image: "/images/rusted-sword.webp",
      },
      {
        ...prices,
        name: `Armor +${tier + 6}`,
        type: "armor",
        effect: "defense",
        effect_value: 8 + 2 * tier,
        image: "/images/worn-leather-armor.webp",
      },
    ];
  }).flat();
  assert.deepEqual(sqlite.prepare(addedGearSql).all(), expectedGear);
  const freshPath = path.join(testDirectory, "data/fresh-catalog.sqlite");
  const fresh = new Database(freshPath);
  try {
    migrate(drizzle(fresh), {
      migrationsFolder: path.resolve(originalDirectory, "drizzle"),
    });
    seedCatalog(freshPath);
    assert.deepEqual(fresh.prepare(addedGearSql).all(), expectedGear);
  } finally {
    fresh.close();
  }

  const fishStock = await request("/game/store?category=fish", {
    headers: { cookie },
  });
  for (const fish of ["Murkfin", "Glassscale", "Bog Shrimp", "Frost Goby"]) {
    assert.match(fishStock.html, new RegExp(`data-item-name="${fish}"`));
  }
  assert.doesNotMatch(
    fishStock.html,
    /data-item-name="(Astral Koi|Bread Ball)"/,
  );

  const stock = (await request("/game/store", { headers: { cookie } })).html;
  assert.deepEqual(
    sqlite
      .prepare(
        "SELECT type, effect, effect_value, price, description, image FROM items WHERE name = 'Revival Potion'",
      )
      .get(),
    {
      type: "consumable",
      effect: "revive",
      effect_value: 1,
      price: 25,
      description: "A standard potion.",
      image: "/images/potion.webp",
    },
  );
  assert.match(stock, / of Revival Potion/);
  const gearStock = await Promise.all(
    ["weapon", "armor"].flatMap((category) =>
      [1, 2].map((page) =>
        request(`/game/store?category=${category}&page=${page}`, {
          headers: { cookie },
        }),
      ),
    ),
  );
  const cart: Record<string, number> = {};
  const purchased: { item_id: number; quantity: number }[] = [];
  let total = 0;
  for (const item of ruinsEquipment) {
    const id = equipmentId(item.name);
    assert.deepEqual(
      sqlite
        .prepare(
          "SELECT type, effect, effect_value, price, sell_price, image, level FROM items WHERE id = ?",
        )
        .get(id),
      {
        type: item.type,
        effect: item.effect,
        effect_value: item.effectValue,
        price: item.price,
        sell_price: item.sellPrice,
        level: item.level,
        image:
          item.type === "weapon"
            ? "/images/rusted-sword.webp"
            : "/images/worn-leather-armor.webp",
      },
    );
    assert.ok(
      gearStock.some(({ html }) =>
        html.includes(` of ${item.name}</span></label>`),
      ),
    );
    cart[`item-${id}`] = 1;
    purchased.push({ item_id: id, quantity: 1 });
    total += item.price;
  }
  const tooExpensive = await buyThroughReview("/game/store", { items: cart });
  assert.match(tooExpensive.html, /You do not have enough gold/);
  assert.deepEqual(ownedItems(), []);
  sqlite.exec("UPDATE users SET gold = 1000");
  const purchase = await buyThroughReview("/game/store", { items: cart });
  assert.match(
    purchase.headers.get("location")!,
    /^\/game\/store\?order=[a-f0-9]{32}$/,
  );
  assert.equal(player().gold, 1000 - total);
  assert.deepEqual(
    ownedItems(),
    purchased.sort((a, b) => a.item_id - b.item_id),
  );
  sqlite.exec("UPDATE users SET exp = 1000000000");
  for (const category of ["weapon", "armor"] as const) {
    const inventory = await request(`/game?category=${category}`, {
      headers: { cookie },
    });
    for (const item of ruinsEquipment) {
      const action = `aria-label="Equip ${item.name}"`;
      assert.equal(inventory.html.includes(action), item.type === category);
    }
  }
});

test("The Artificer previews one player's supplies without spending them", async () => {
  seedCatalog();
  const url = "/game/crafting";
  const visit = () => request(url, { headers: { cookie } });
  assert.equal((await request(url)).headers.get("location"), "/");

  sqlite.exec("UPDATE users SET gold = 0 WHERE id = 1");
  const empty = await visit();
  assert.equal(empty.status, 200);
  assert.equal(empty.headers.get("cache-control"), "no-store");
  assert.match(empty.html, /Gatelatch/);
  assert.match(empty.html, /Level 2.*requirement not met/);
  assert.doesNotMatch(empty.html, /View stat changes|Take a Shovel to Floor 1/);
  assert.match(
    empty.html,
    /You still need 2 Copper Ore, 2 Ferrite Ore, and 15 gold\./,
  );
  assert.match(empty.html, /action="\/game\/crafting\/track"/);
  assert.match(empty.html, /name="recipeKey" value="gatelatch"/);
  assert.doesNotMatch(empty.html, /action="\/game\/crafting\/clear"/);

  sqlite.exec(`
    UPDATE users SET gold = 40 WHERE id = 1;
    INSERT INTO inventory (user_id, item_id, quantity)
      SELECT 1, id, CASE name WHEN 'Copper Ore' THEN 3 ELSE 2 END
      FROM items WHERE name IN ('Copper Ore', 'Ferrite Ore');
  `);
  const before = ownedItems();
  const ready = await visit();
  assert.match(ready.html, /You have everything for this recipe/);
  assert.match(ready.html, /3 owned · 1 left/);
  assert.match(ready.html, /2 owned · 0 left/);
  assert.match(ready.html, /Crafting fee<\/dt><dd[^>]*>15 gold/);
  assert.match(ready.html, /Ingredient sale value<\/dt><dd>14 gold/);
  assert.match(ready.html, /Combined value<\/dt><dd>29 gold/);
  assert.match(ready.html, /Gold after crafting<\/dt><dd>25</);
  // A fresh page issues a distinct signed form for each affordable recipe.
  const withoutTokens = (html: string) =>
    html.replace(/name="token" value="[^"]+"/g, 'name="token"');
  const refreshed = (await visit()).html;
  assert.notEqual(refreshed, ready.html);
  assert.equal(withoutTokens(refreshed), withoutTokens(ready.html));
  assert.deepEqual(ownedItems(), before);
  assert.equal(player().gold, 40);

  sqlite.exec(`
    UPDATE inventory SET protected = 1
    WHERE user_id = 1 AND item_id = (SELECT id FROM items WHERE name = 'Ferrite Ore');
  `);
  const protectedOre = await visit();
  assert.match(protectedOre.html, /2 owned \(protected\) · 0 usable/);
  assert.match(protectedOre.html, /You still need 2 usable Ferrite Ore\./);
  assert.match(protectedOre.html, /href="\/game\?view=inventory"/);
  assert.doesNotMatch(protectedOre.html, /Gold after crafting|\d left/);

  sqlite.exec(`
    UPDATE inventory SET protected = 0 WHERE user_id = 1;
    INSERT INTO inventory (user_id, item_id, quantity)
      SELECT 1, id, ${Number.MAX_SAFE_INTEGER} FROM items WHERE name = 'Gatelatch';
  `);
  const full = await visit();
  assert.match(full.html, /Make room in your inventory for 1 Gatelatch/);
  assert.doesNotMatch(full.html, /Gold after crafting|You have everything/);
  setGuardVisit();
  const blocked = await visit();
  assert.equal(blocked.status, 303);
  assert.match(blocked.headers.get("location") ?? "", /^\/game\/ruins\?/);
});

test("The Artificer shows one shared mining clue only while tracking missing ore", async () => {
  seedCatalog();
  const goal = await followAction(
    await post("/game/crafting/track", { recipeKey: "gatelatch" }),
  );
  assert.equal(goal.html.match(/Take a Shovel to Floor 1\./g)?.length, 1);
  assert.match(goal.html, /Look for two different seams\./);
  assert.doesNotMatch(goal.html, /View stat changes/);
  const cleared = await followAction(await post("/game/crafting/clear"));
  assert.doesNotMatch(cleared.html, /Take a Shovel to Floor 1/);
});

test("The Artificer compares Gatelatch with a worn band without changing the player", async () => {
  seedCatalog();
  const band = gearId("Wayfarer Band");
  const gatelatch = gearId("Gatelatch");
  sqlite
    .prepare(
      "INSERT INTO inventory (user_id, item_id, quantity) VALUES (1, ?, 1)",
    )
    .run(band);
  sqlite
    .prepare(
      "UPDATE users SET exp = 60, hp = 33, equipped_accessory_id = ? WHERE id = 1",
    )
    .run(band);
  const before = player();
  const inventory = ownedItems();
  const { html } = await request("/game/crafting", { headers: { cookie } });
  assert.match(html, /If equipped instead of <strong>Wayfarer Band/);
  assert.match(html, /gear-preview__gain">\+1 Attack Power/);
  assert.match(html, /gear-preview__loss">−2 Max HP/);
  assert.match(html, /Stat changes for Gatelatch/);
  assert.match(html, /Equipping this would lower HP from 33 to 31/);
  assert.deepEqual(player(), before);
  assert.equal(equippedAccessory(), band);
  assert.deepEqual(ownedItems(), inventory);

  // Check the forecast against a real equipment change in this disposable save.
  sqlite
    .prepare(
      "INSERT INTO inventory (user_id, item_id, quantity) VALUES (1, ?, 1)",
    )
    .run(gatelatch);
  await post("/game/inventory/equip", { itemId: gatelatch });
  assert.equal(equippedAccessory(), gatelatch);
  assert.equal(player().hp, 31);
  const equipped = await request("/game/crafting", { headers: { cookie } });
  assert.match(equipped.html, /Already equipped/);
  assert.doesNotMatch(equipped.html, /Equipping this would lower HP/);
});

test("The Artificer remembers one player's goal and recalculates shortages after a sale", async (t) => {
  seedCatalog();
  const url = "/game/crafting";
  const visit = async (session = cookie) =>
    (await request(url, { headers: { cookie: session } })).html;
  const other = {
    ...account,
    name: "Ore seeker",
    email: "ore-seeker@example.test",
  };
  const otherSession = sessionCookie(await post("/signup", other, ""));
  t.after(() => {
    sqlite.prepare("DELETE FROM users WHERE email = ?").run(other.email);
  });
  const otherId = sqlite
    .prepare<[string], number>("SELECT id FROM users WHERE email = ?")
    .pluck()
    .get(other.email);
  assert.ok(otherId);
  sqlite.exec(`
    INSERT INTO inventory (user_id, item_id, quantity, protected)
      SELECT 1, id, 2, name = 'Copper Ore' FROM items WHERE name IN ('Copper Ore','Ferrite Ore');
    INSERT INTO crafting_goals VALUES (1, 'retired');
  `);
  const supplies = () =>
    sqlite
      .prepare(
        "SELECT item_id, quantity, protected FROM inventory WHERE user_id=1 ORDER BY item_id",
      )
      .all();
  const before = supplies();
  const gold = player().gold;
  assert.doesNotMatch(await visit(), /Clear tracking/);
  const form = new URLSearchParams({
    recipeKey: "gatelatch",
    userId: String(otherId),
  });
  for (let attempt = 0; attempt < 2; attempt++) {
    const tracked = await followAction(await post(url + "/track", form));
    assert.match(tracked.html, /Tracking Gatelatch\./);
    assert.match(tracked.html, /Clear tracking for Gatelatch/);
    assert.match(tracked.html, /You still need 2 usable Copper Ore\./);
    assert.doesNotMatch(tracked.html, /Take a Shovel to Floor 1/);
  }
  assert.doesNotMatch(await visit(otherSession), /Clear tracking/);
  await post(url + "/clear", { userId: 1 }, otherSession);
  assert.match(await visit(), /Clear tracking for Gatelatch/);
  assert.deepEqual(supplies(), before);
  assert.equal(player().gold, gold);

  await sellThroughReview("materials");
  const afterSale = await visit();
  assert.match(afterSale, /Clear tracking for Gatelatch/);
  assert.match(afterSale, /Take a Shovel to Floor 1/);
  assert.match(
    afterSale,
    /You still need 2 usable Copper Ore and 2 Ferrite Ore\./,
  );
  const remaining = supplies();
  const proceeds = player().gold;
  for (let attempt = 0; attempt < 2; attempt++) {
    const cleared = await followAction(
      await post(url + "/clear", new URLSearchParams()),
    );
    assert.match(cleared.html, /No recipe is tracked\./);
    assert.doesNotMatch(cleared.html, /Clear tracking/);
  }
  assert.deepEqual(supplies(), remaining);
  assert.equal(player().gold, proceeds);
});

test("The Artificer preserves goals for invalid keys, guests and expeditions", async () => {
  seedCatalog();
  sqlite.exec("INSERT INTO crafting_goals VALUES (1,'gatelatch')");
  const goal = () =>
    sqlite
      .prepare("SELECT recipe_key FROM crafting_goals WHERE user_id=1")
      .pluck()
      .get();
  for (const recipeKey of [undefined, ["gatelatch"], "retired"]) {
    const result = await followAction(
      await post("/game/crafting/track", { recipeKey }),
    );
    assert.match(result.html, /That recipe is unavailable/);
    assert.equal(goal(), "gatelatch");
  }
  setGuardVisit();
  for (const action of ["track", "clear"]) {
    const route = "/game/crafting/" + action;
    const body = { recipeKey: "gatelatch" };
    assert.equal((await post(route, body, "")).headers.get("location"), "/");
    const blocked = await post(route, body);
    assert.equal(blocked.status, 303);
    assert.match(blocked.headers.get("location") ?? "", /^\/game\/ruins\?/);
    assert.equal(goal(), "gatelatch");
  }
});

test("Emporium milestone equipment uses level gates and protects equipped copies", async () => {
  seedCatalog();
  const itemId = sqlite
    .prepare<[string], number>("SELECT id FROM items WHERE name = ?")
    .pluck();
  const sword = itemId.get("Sword +15")!;
  const armor = itemId.get("Armor +15")!;
  const weaponStock = (
    await request("/game/store?category=weapon", { headers: { cookie } })
  ).html;
  assert.ok(
    weaponStock.indexOf(" of Sword +1</span></label>") <
      weaponStock.indexOf(" of Sword +6"),
  );
  assert.ok(
    weaponStock.indexOf(" of Sword +6") <
      weaponStock.indexOf(" of Sword +7</span></label>"),
  );
  const lastWeaponPage = (
    await request("/game/store?category=weapon&page=2", { headers: { cookie } })
  ).html;
  const finalTier = lastWeaponPage
    .split('<li class="item-list__entry">')
    .slice(1)
    .find((row) => row.includes("Sword +15"));
  assert.ok(finalTier);
  assert.match(finalTier, />\+33 Attack Power</);
  assert.match(
    finalTier,
    /Level 100<span class="visually-hidden"> — requirement not met/,
  );
  assert.match(finalTier, />1,260 gold<\/strong> each/);
  assert.doesNotMatch(weaponStock, / of Armor \+15/);

  sqlite.exec("UPDATE users SET gold = 5000, exp = 5147999");
  await buyThroughReview("/game/store", {
    items: { [`item-${sword}`]: 2, [`item-${armor}`]: 1 },
  });
  assert.equal(player().gold, 1220);
  for (const itemId of [sword, armor]) {
    const rejected = await post("/game/inventory/equip", { itemId });
    assert.match(
      rejected.headers.get("location") ?? "",
      /Your%20level%20is%20too%20low%20to%20equip%20this%20item/,
    );
  }
  assert.equal(player().equipped_weapon_id, null);
  sqlite.exec("UPDATE users SET exp = 5148000");
  for (const itemId of [sword, armor]) {
    await post("/game/inventory/equip", { itemId });
  }
  const quarters = (
    await request("/game?view=equipment", { headers: { cookie } })
  ).html;
  assert.match(quarters, /Sword \+15/);
  assert.match(quarters, /Armor \+15/);
  const { getEffectiveStats } =
    await import("../src/services/inventory/equipment.js");
  const { db } = await import("../src/db/index.js");
  const { users } = await import("../src/db/schema.js");
  assert.deepEqual(getEffectiveStats(db.select().from(users).get()!), {
    attackPower: 142,
    maxHp: 322,
    speed: 5,
    defense: 26,
  });

  assert.equal(
    (
      await manualThroughReview("/game/store/sell", {
        items: { [`item-${sword}`]: 2 },
      })
    ).status,
    409,
  );
  await sellThroughReview();
  assert.equal(player().gold, 1850);
  assert.equal(player().equipped_weapon_id, sword);
  assert.deepEqual(ownedItems(), [
    { item_id: sword, quantity: 1 },
    { item_id: armor, quantity: 1 },
  ]);
});

test("larger Emporium potions heal living players, including in The Ruins", async () => {
  seedCatalog();
  const potion = sqlite.prepare<
    [string],
    {
      id: number;
      price: number;
      effect: string;
      effect_value: number;
      level: number | null;
      image: string;
    }
  >(
    "SELECT id, price, effect, effect_value, level, image FROM items WHERE name = ?",
  );
  const { id: superior, ...superiorItem } = potion.get("Superior Potion")!;
  const { id: supreme, ...supremeItem } = potion.get("Supreme Potion")!;
  const shared = {
    effect: "heal",
    level: null,
    image: "/images/greater-potion.webp",
  };
  assert.deepEqual(superiorItem, { ...shared, price: 90, effect_value: 180 });
  assert.deepEqual(supremeItem, { ...shared, price: 150, effect_value: 300 });
  const stock = (
    await request("/game/store?category=consumables", { headers: { cookie } })
  ).html;
  assert.match(stock, / of Superior Potion/);
  assert.match(stock, / of Supreme Potion/);
  sqlite.exec("UPDATE users SET gold = 500, hp = 0");
  await buyThroughReview("/game/store?category=consumables", {
    items: { [`item-${superior}`]: 1, [`item-${supreme}`]: 2 },
  });
  assert.equal(player().gold, 110);
  await post("/game/inventory/use", { itemId: supreme });
  assert.equal(player().hp, 0);
  assert.deepEqual(ownedItems(), [
    { item_id: superior, quantity: 1 },
    { item_id: supreme, quantity: 2 },
  ]);
  sqlite.exec("UPDATE users SET exp = 5148000, hp = 1");
  await post("/game/inventory/use", { itemId: superior });
  assert.equal(player().hp, 181);
  await enterWithFixtureCaches();
  await Promise.all([
    post("/game/inventory/use", { itemId: supreme }),
    post("/game/inventory/use", { itemId: supreme }),
  ]);
  assert.equal(player().hp, 322);
  assert.deepEqual(expeditionStats().consumablesUsed, [
    {
      id: supreme,
      name: "Supreme Potion",
      image: shared.image,
      quantity: 1,
    },
  ]);
  assert.deepEqual(
    ownedItems().filter(({ item_id }) => item_id !== 4),
    [{ item_id: supreme, quantity: 1 }],
  );
});

test("signup rejects invalid addresses and duplicate normalized emails without granting starter supplies", async () => {
  const baselineAccounts = sqlite
    .prepare("SELECT count(*) FROM users")
    .pluck()
    .get();
  const invalid = await post(
    "/signup",
    { ...account, name: "Invalid Player", email: 'invalid"<b>' },
    "",
  );
  assert.equal(invalid.status, 400);
  assert.match(invalid.html, /Enter a valid email address/);
  assert.match(invalid.html, /value="invalid&quot;&lt;b&gt;"/);
  assert.doesNotMatch(invalid.html, /invalid"<b>/);
  const duplicate = await post(
    "/signup",
    {
      ...account,
      name: "Duplicate Player",
      email: ` ${account.email.toUpperCase()} `,
    },
    "",
  );
  assert.equal(duplicate.status, 409);
  assert.equal(
    sqlite.prepare("SELECT count(*) FROM users").pluck().get(),
    baselineAccounts,
  );
  assert.deepEqual(ownedItems(), []);
});

test("unavailable signup keeps its account creation recovery link", async () => {
  sqlite.exec("UPDATE items SET name = 'Unavailable test potion' WHERE id = 5");
  try {
    const signup = await post(
      "/signup",
      {
        ...account,
        email: "unavailable-signup@example.test",
      },
      "",
    );
    assert.equal(signup.status, 503);
    assert.match(signup.html, /Signup is temporarily unavailable/);
    assert.match(
      signup.html,
      /<a href="\/\?view=register">Return to account creation<\/a>/,
    );
  } finally {
    sqlite.exec("UPDATE items SET name = 'Revival Potion' WHERE id = 5");
  }
});

test("game forms require same-origin submissions before changing state", async () => {
  const baseline = player();
  const baselineItems = ownedItems();
  const route = "/game/store/review";
  const body = new URLSearchParams({
    "items[item-1]": "1",
    review: await purchaseToken(),
  });
  for (const origin of [undefined, "null", "http://other.example.test"]) {
    const result = await request(route, {
      method: "POST",
      headers: {
        cookie,
        ...(origin === undefined ? {} : { origin }),
      },
      body,
    });
    assert.equal(result.status, 403);
    // Origin checks run before a valid session's player is loaded.
    assert.match(result.html, /<a href="\/">Return to the homepage<\/a>/);
  }
  assert.deepEqual(player(), baseline);
  assert.deepEqual(ownedItems(), baselineItems);
  const sameOrigin = await request(route, {
    method: "POST",
    headers: { cookie, referer: baseUrl + route },
    body,
  });
  const order = new URL(
    sameOrigin.headers.get("location")!,
    baseUrl,
  ).searchParams.get("order");
  assert.ok(order);
  assert.equal(player().gold, baseline.gold);
  await post("/game/store/confirm", { order });
  assert.equal(player().gold, baseline.gold - 5);
  assert.deepEqual(ownedItems(), [{ item_id: 1, quantity: 1 }]);
});

test("concurrent purchases can only spend the same gold once", async () => {
  sqlite.exec("UPDATE users SET gold = (SELECT price FROM items WHERE id = 2)");
  const responses = await Promise.all(
    Array.from({ length: 2 }, () =>
      buyThroughReview("/game/store", { items: { "item-2": 1 } }),
    ),
  );
  assert.deepEqual(
    responses
      .map(({ headers, html }) => {
        if (html.includes("You do not have enough gold")) return "gold";
        const result = new URL(headers.get("location")!, baseUrl);
        return result.searchParams.has("order")
          ? "ordered"
          : result.searchParams.get("err");
      })
      .sort(),
    ["gold", "ordered"],
  );
  assert.equal(player().gold, 0);
  assert.deepEqual(ownedItems(), [{ item_id: 2, quantity: 1 }]);
});

test("concurrent sales only pay for the spare copy of equipped gear once", async () => {
  const initialGold = player().gold;
  sqlite
    .prepare(
      "INSERT INTO inventory (user_id, item_id, quantity) SELECT id, 2, 2 FROM users WHERE email = ?",
    )
    .run(account.email);
  await post("/game/inventory/equip", { itemId: 2 });
  const sellPrice = sqlite
    .prepare<[], number>("SELECT sell_price FROM items WHERE id = 2")
    .pluck()
    .get();
  assert.ok(sellPrice && sellPrice > 0);

  const responses = await Promise.all(
    Array.from({ length: 2 }, () =>
      manualThroughReview("/game/store/sell", { items: { "item-2": 1 } }),
    ),
  );
  assert.equal(
    (
      await Promise.all(
        responses.map(
          async (response) =>
            response.status === 303 &&
            /Sale complete/.test((await followAction(response)).html),
        ),
      )
    ).filter(Boolean).length,
    1,
  );
  assert.equal(player().gold, initialGold + sellPrice);
  assert.deepEqual(ownedItems(), [{ item_id: 2, quantity: 1 }]);
  assert.equal(
    sqlite
      .prepare("SELECT equipped_weapon_id FROM users WHERE email = ?")
      .pluck()
      .get(account.email),
    2,
  );
});

test("a pending victory report follows its own Ruins revision", async (t) => {
  t.mock.method(Math, "random", () => 0);
  await reachScavenger();
  await explore("move", 9);
  assert.equal(ruinsState().exp, 30);
  // A second tab can move before the victory page loads in the first tab.
  await explore("move", 2);
  const nextTile = await viewRuins();
  assert.match(nextTile.html, /data-position="2"/);
  assert.doesNotMatch(nextTile.html, /Battle summary|Vault Scavenger/);
  assert.equal(ruinsState().exp, 30);
});

test("a new adventurer can earn a first Dominion reward and recover at Sanctum", async (t) => {
  const email = "first-expedition@example.test";
  const signup = await post(
    "/signup",
    { ...account, name: "New Adventurer", email },
    "",
  );
  assert.equal(signup.headers.get("location"), "/game");
  const session = sessionCookie(signup);
  t.after(() => {
    sqlite.prepare("DELETE FROM users WHERE email = ?").run(email);
  });
  const state = () =>
    sqlite
      .prepare("SELECT hp, exp, gold FROM users WHERE email = ?")
      .get(email);
  assert.deepEqual(state(), { hp: 25, exp: 0, gold: 125 });
  assert.match(
    (await request("/game", { headers: { cookie: session } })).html,
    /Level 1 · Unaligned/,
  );
  assert.match(
    (await request("/game/nexaris", { headers: { cookie: session } })).html,
    /href="\/game\/arena">Dominion/,
  );

  // The dummy opens and deals two damage. The starter's first attack wins.
  t.mock.method(Math, "random", () => 0.99);
  const training = await post("/game/training", { level: 1 }, session);
  assert.equal(training.headers.get("location"), "/game/training");
  assert.match(
    (await request("/game/training", { headers: { cookie: session } })).html,
    /Reward: 10 gold, 10 XP/,
  );
  assert.deepEqual(state(), { hp: 23, exp: 10, gold: 135 });

  const healing = await post("/game/hospital/heal", {}, session);
  assert.equal(healing.headers.get("location"), "/game/hospital?healed=2");
  assert.deepEqual(state(), { hp: 25, exp: 10, gold: 133 });
});

function gearId(name: string) {
  return sqlite
    .prepare<[string], number>("SELECT id FROM items WHERE name = ?")
    .pluck()
    .get(name)!;
}

function equippedAccessory() {
  return sqlite
    .prepare("SELECT equipped_accessory_id FROM users WHERE id = 1")
    .pluck()
    .get();
}

test("early class weapons are stocked, enforce eligibility, and survive catalog refreshes", async () => {
  seedCatalog();
  const [hammer, bow, staff] = classWeapons.map(({ name }) => gearId(name));
  const sword = gearId("Sword +6");
  const owned = sqlite.prepare(
    "INSERT INTO inventory (user_id, item_id, quantity) VALUES (1, ?, 2)",
  );
  owned.run(sword);
  // Match the older catalog price on an owned, equipped copy before refreshing.
  sqlite.prepare("UPDATE items SET price = 180 WHERE id = ?").run(sword);
  sqlite
    .prepare("UPDATE users SET exp = 6300, equipped_weapon_id = ? WHERE id = 1")
    .run(sword);
  seedCatalog();
  seedCatalog();
  assert.equal(gearId("Sword +6"), sword);
  assert.equal(player().equipped_weapon_id, sword);
  assert.deepEqual(ownedItems(), [{ item_id: sword, quantity: 2 }]);
  assert.deepEqual(
    sqlite
      .prepare("SELECT price, sell_price FROM items WHERE id = ?")
      .get(sword),
    {
      price: 150,
      sell_price: 90,
    },
  );

  sqlite.exec(
    "UPDATE users SET gold = 200, exp = 60, character_class = 'unaligned', equipped_weapon_id = NULL",
  );
  const stock = (
    await request("/game/store?category=weapon", { headers: { cookie } })
  ).html;
  for (const { name } of classWeapons)
    assert.ok(stock.includes(` of ${name}</span></label>`));
  assert.match(
    (
      await buyThroughReview("/game/store", {
        items: {
          [`item-${hammer}`]: 1,
          [`item-${bow}`]: 1,
          [`item-${staff}`]: 1,
        },
      })
    ).headers.get("location")!,
    /order=[a-f0-9]{32}/,
  );
  assert.equal(player().gold, 35);
  assert.match(
    (await post("/game/inventory/equip", { itemId: hammer })).headers.get(
      "location",
    ) ?? "",
    /level%20is%20too%20low/,
  );

  sqlite.exec("UPDATE users SET exp = 210");
  assert.match(
    (await post("/game/inventory/equip", { itemId: hammer })).headers.get(
      "location",
    ) ?? "",
    /class%20cannot%20equip/,
  );
  await post("/game/conclave", { characterClass: "vanguard" });
  await post("/game/inventory/equip", { itemId: hammer });
  assert.equal(player().equipped_weapon_id, hammer);
  assert.match(
    (await request("/game", { headers: { cookie } })).html,
    /<dt>Defense<\/dt>\s*<dd>7<span/,
  );
  await post("/game/conclave", { characterClass: "arcanist" });
  assert.equal(player().equipped_weapon_id, null);
  await post("/game/inventory/equip", { itemId: staff });
  assert.equal(player().equipped_weapon_id, staff);
  assert.equal(player().hp, 25);
  assert.match(
    (await request("/game", { headers: { cookie } })).html,
    /max="37" value="25"/,
  );

  const kept = ownedItems();
  seedCatalog();
  assert.equal(gearId("Resonant Staff"), staff);
  assert.equal(player().equipped_weapon_id, staff);
  assert.deepEqual(ownedItems(), kept);
});

test("Named merchant gear specializes the active class and uses normal trade safeguards", async () => {
  seedCatalog();
  const rod = gearId("Pulse Rod");
  const lens = gearId("Surveyor Lens");
  const chip = gearId("Dormant Microchip");
  const ferrite = gearId("Overseer's Ferrite");
  const get = (route: string) => request(route, { headers: { cookie } });
  const equip = (itemId: number) => post("/game/inventory/equip", { itemId });
  sqlite.exec("UPDATE users SET gold = 500, character_class = 'caster'");

  const stock = await get("/game/store?category=weapon");
  assert.match(stock.html, /Pulse Rod/);
  assert.match(stock.html, /\+5% Surge Chance/);
  assert.match(
    (await equip(rod)).headers.get("location") ?? "",
    /do%20not%20have/,
  );
  assert.equal(
    (
      await buyThroughReview("/game/store", {
        items: { [`item-${rod}`]: 2, [`item-${lens}`]: 1 },
      })
    ).status,
    303,
  );
  assert.equal(player().gold, 250);
  assert.match(
    (await equip(rod)).headers.get("location") ?? "",
    /level%20is%20too%20low/,
  );

  sqlite.exec("UPDATE users SET exp = 6300, character_class = 'ranged'");
  assert.match(
    (await equip(rod)).headers.get("location") ?? "",
    /class%20cannot%20equip/,
  );
  await post("/game/conclave", { characterClass: "arcanist" });
  await equip(rod);
  await equip(lens);
  assert.equal(player().equipped_weapon_id, rod);
  assert.equal(equippedAccessory(), lens);
  const equipment = await get("/game?view=equipment");
  assert.match(equipment.html, /\+3 Attack Power/);
  assert.match(equipment.html, /\+5% Surge Chance/);
  assert.match(equipment.html, /\+4 Luck/);
  assert.match((await get("/game")).html, /25%/);

  await post("/game/inventory/protect", { itemId: rod });
  assert.equal(
    (
      await manualThroughReview("/game/store/sell", {
        items: { [`item-${rod}`]: 1 },
      })
    ).status,
    409,
  );
  await post("/game/conclave", { characterClass: "ranger" });
  assert.equal(player().equipped_weapon_id, null);
  assert.equal(equippedAccessory(), lens);
  assert.ok(
    ownedItems().some(
      ({ item_id, quantity }) => item_id === rod && quantity === 2,
    ),
  );

  sqlite
    .prepare(
      "INSERT INTO inventory (user_id, item_id, quantity) VALUES (1, ?, 2), (1, ?, 1)",
    )
    .run(chip, ferrite);
  const balance = player().gold;
  assert.equal(
    (
      await manualThroughReview("/game/store/sell", {
        items: { [`item-${chip}`]: 2, [`item-${ferrite}`]: 1 },
      })
    ).status,
    303,
  );
  assert.equal(player().gold, balance + 37);
});

test("Floor 1 class and accessory drops survive replay, equip, and buyback", async (t) => {
  seedCatalog();
  const bow = gearId("Patrol Longbow");
  const hammer = gearId("Bulwark Hammer");
  const charm = gearId(salvagerCharm.name);
  const buckle = gearId("Vault Runner's Buckle");
  const sword = gearId("Sword +2");
  const armor = gearId("Armor +2");
  sqlite
    .prepare(
      "UPDATE users SET exp = 210, hp = 31, character_class = 'ranged', equipped_weapon_id = ?, equipped_armor_id = ?",
    )
    .run(sword, armor);
  sqlite
    .prepare(
      "INSERT INTO inventory (user_id, item_id, quantity) VALUES (1, ?, 1), (1, ?, 1), (1, ?, 1)",
    )
    .run(sword, armor, buckle);
  t.mock.method(Math, "random", () => 0);
  await reachScavenger();
  sqlite
    .prepare(
      "UPDATE users SET ruins_state = json_set(ruins_state, '$.floors[0].enemies', json(?))",
    )
    .run(
      JSON.stringify([
        { enemyId: "fractured-sentinel", tile: 9 },
        { enemyId: "vault-scavenger", tile: 10 },
      ]),
    );
  const before = ruinsState().ruins_revision;
  await explore("move", 9, before);
  await explore("move", 9, before);
  const report = (await viewRuins()).html;
  assert.match(report, /Patrol Longbow ×1.*item-rarity--uncommon/);
  assert.ok(
    ownedItems().some(
      ({ item_id, quantity }) => item_id === bow && quantity === 1,
    ),
  );
  assert.match(report, /Vault Runner&#x27;s Buckle ×1/);
  assert.equal(
    ownedItems().find(({ item_id }) => item_id === buckle)?.quantity,
    2,
  );
  await explore("move", 10);
  assert.match(
    (await viewRuins()).html,
    /Salvager Charm ×1.*item-rarity--uncommon/,
  );
  for (const tile of [9, 2, 1, 0]) await explore("move", tile);
  await explore("exit");
  assert.match(
    (await request("/game/ruins/summary", { headers: { cookie } })).html,
    /Salvager Charm/,
  );
  await post("/game/inventory/equip", { itemId: bow });
  await post("/game/inventory/equip", { itemId: charm });
  assert.equal(player().equipped_weapon_id, bow);
  assert.equal(equippedAccessory(), charm);
  const balance = player().gold;
  assert.equal(
    (
      await manualThroughReview("/game/store/sell", {
        items: { [`item-${hammer}`]: 1 },
      })
    ).status,
    303,
  );
  assert.equal(player().gold, balance + 27);
  assert.equal(
    (
      await manualThroughReview("/game/store/sell", {
        items: { [`item-${charm}`]: 1 },
      })
    ).status,
    409,
  );
});

test("accessories stack with weapon and armor, preserve HP and protect the equipped copy", async (t) => {
  seedCatalog();
  const band = gearId("Wayfarer Band");
  const sword = gearId("Sword +1");
  const armor = gearId("Armor +1");
  sqlite.exec("UPDATE users SET gold = 200");

  await post("/game/inventory/equip", { itemId: band }).then((response) => {
    assert.match(response.headers.get("location") ?? "", /do%20not%20have/);
  });
  const stock = await request("/game/store?category=accessory", {
    headers: { cookie },
  });
  assert.match(stock.html, /Wayfarer Band[\s\S]*item-rarity--common/);
  assert.match(stock.html, /Max HP/);
  const purchase = await buyThroughReview("/game/store", {
    items: { [`item-${band}`]: 2, [`item-${sword}`]: 1, [`item-${armor}`]: 1 },
  });
  assert.match(
    purchase.headers.get("location")!,
    /^\/game\/store\?order=[a-f0-9]{32}$/,
  );
  for (const itemId of [sword, armor, band]) {
    assert.match(
      (await post("/game/inventory/equip", { itemId })).headers.get(
        "location",
      ) ?? "",
      /Item%20equipped/,
    );
  }
  assert.equal(equippedAccessory(), band);
  assert.equal(player().hp, 25);

  const arena = await request("/game/arena", { headers: { cookie } });
  assert.match(arena.html, /max="30"[^>]*value="25"/);
  assert.match(arena.html, /<dt>Attack Power<\/dt>\s*<dd>11<\/dd>/);
  assert.match(arena.html, /<dt>Defense<\/dt>\s*<dd>3<\/dd>/);
  assert.equal(
    (await post("/game/hospital")).headers.get("location"),
    "/game/hospital?healed=5",
  );

  sqlite.exec("UPDATE users SET exp = 50");
  t.mock.method(Math, "random", () => 0.99);
  const fight = await followAction(await post("/game/training", { level: 1 }));
  assert.match(fight.html, /max="33"[^>]*value="28"/);

  assert.equal(
    (
      await manualThroughReview("/game/store/sell", {
        items: { [`item-${band}`]: 2 },
      })
    ).status,
    409,
  );
  assert.match(
    (await sellThroughReview()).headers.get("location")!,
    /bulk\?order=/,
  );
  assert.deepEqual(
    ownedItems(),
    [sword, armor, band]
      .sort((left, right) => left - right)
      .map((item_id) => ({ item_id, quantity: 1 })),
  );
  assert.equal(
    (
      await manualThroughReview("/game/store/sell", {
        items: { [`item-${band}`]: 1 },
      })
    ).status,
    409,
  );
  await post("/game/inventory/unequip", { itemId: band });
  assert.equal(equippedAccessory(), null);
  assert.equal(player().hp, 28);
  assert.match(
    (
      await manualThroughReview("/game/store/sell", {
        items: { [`item-${band}`]: 1 },
      })
    ).headers.get("location")!,
    /manual\?order=[a-f0-9]{32}$/,
  );
});

test("item lists show each equip requirement while allowing trade in ineligible gear", async (t) => {
  const gear = Number(
    sqlite
      .prepare(
        `
      INSERT INTO items (name, description, type, price, sell_price, effect,
        effect_value, level, required_class, rarity)
      VALUES ('Test Vanguard Gear', 'Gear for a route fixture.', 'accessory',
        20, 10, 'max_hp', 2, 3, 'melee', 'uncommon')
    `,
      )
      .run().lastInsertRowid,
  );
  t.after(() => {
    sqlite.prepare("DELETE FROM inventory WHERE item_id = ?").run(gear);
    sqlite.prepare("DELETE FROM items WHERE id = ?").run(gear);
  });
  const category = "category=accessory";
  const get = (path: string) => request(path, { headers: { cookie } });
  const selectGear = { items: { [`item-${gear}`]: 1 } };

  const buy = await get(`/game/store?${category}`);
  assert.match(
    buy.html,
    /Level 3<span class="visually-hidden"> — requirement not met/,
  );
  assert.match(
    buy.html,
    /Vanguard<span class="visually-hidden"> — requirement not met/,
  );
  assert.match(buy.html, /Gear for a route fixture\./);
  assert.match(buy.html, /\+2 Max HP/);
  assert.equal(
    (await buyThroughReview(`/game/store?${category}`, selectGear)).status,
    303,
  );
  assert.deepEqual(ownedItems(), [{ item_id: gear, quantity: 1 }]);

  const rejected = await post("/game/inventory/equip", { itemId: gear });
  assert.match(
    rejected.headers.get("location")!,
    /Your%20level%20is%20too%20low/,
  );
  assert.equal(equippedAccessory(), null);

  for (const [xp, characterClass, levelMet, classMet] of [
    [60, "ranged", false, false],
    [60, "melee", false, true],
    [210, "ranged", true, false],
    [210, "melee", true, true],
  ] as const) {
    sqlite
      .prepare("UPDATE users SET exp = ?, character_class = ?")
      .run(xp, characterClass);
    const bag = await get(`/game?${category}`);
    for (const path of [
      `/game?${category}&eligible=1`,
      `/game/store?${category}&eligible=1`,
    ]) {
      const result = await get(path);
      assert.equal(
        result.html.includes("Test Vanguard Gear"),
        levelMet && classMet,
      );
    }
    for (const [label, met] of [
      ["Level 3", levelMet],
      ["Vanguard", classMet],
    ] as const) {
      assert.ok(
        bag.html.includes(
          `${label}<span class="visually-hidden"> — requirement ${met ? "met" : "not met"}</span>`,
        ),
      );
    }
    assert.equal(
      bag.html.includes('aria-label="Equip Test Vanguard Gear"'),
      levelMet && classMet,
    );
  }

  await post("/game/conclave", { characterClass: "ranger" });
  const sale = (
    await get(`/game/store?view=sell&${category}&eligible=1`)
  ).html.split('<section id="sell"')[1];
  assert.match(
    sale,
    /Vanguard<span class="visually-hidden"> — requirement not met/,
  );
  assert.match(sale, /Gear for a route fixture\./);
  assert.match(sale, /\+2 Max HP/);
  assert.match(sale, /Available: 1/);
  assert.equal(
    (await manualThroughReview("/game/store/sell", selectGear)).status,
    303,
  );
  assert.deepEqual(ownedItems(), []);
});

test("Warden Seal rarity follows loot and ineligible gear goes back to inventory", async (t) => {
  seedCatalog();
  const band = gearId("Wayfarer Band");
  const seal = gearId("Warden Seal");
  await buyThroughReview("/game/store?category=accessory", {
    items: { [`item-${band}`]: 1 },
  });
  await post("/game/inventory/equip", { itemId: band });
  sqlite.exec("UPDATE users SET exp = 200, hp = 33");
  t.mock.method(Math, "random", () => 0);
  await enterWithFixtureCaches();
  sqlite.exec(
    `UPDATE users SET ruins_state = json_set(ruins_state, '$.floors[0].enemies', json('[{"enemyId":"alloy-warden","tile":7}]'), '$.floors[0].discoveries', json('[]'))`,
  );
  const fight = await explore("move", 7);
  assert.match(fight.headers.get("location") ?? "", /^\/game\/ruins/);
  assert.equal(ruinsState().exp, 250);
  const report = await viewRuins();
  assert.match(
    report.html,
    /Warden Seal ×1 \(<span class="item-rarity item-rarity--uncommon">Uncommon/,
  );
  assert.match(report.html, /max="36"/);
  await explore("recall");
  const summary = await request("/game/ruins/summary", { headers: { cookie } });
  assert.match(summary.html, /Warden Seal[\s\S]*item-rarity--uncommon/);
  assert.equal(
    (expeditionSummary().itemsAcquired as RuinsSummaryItem[]).find(
      (item) => item.id === seal,
    )?.rarity,
    "uncommon",
  );

  const inventory = await request("/game?category=accessory", {
    headers: { cookie },
  });
  assert.match(
    inventory.html,
    /Vanguard<span class="visually-hidden"> — requirement not met/,
  );
  assert.match(
    (await post("/game/inventory/equip", { itemId: seal })).headers.get(
      "location",
    ) ?? "",
    /class%20cannot/,
  );
  assert.equal(equippedAccessory(), band);
  await post("/game/conclave", { characterClass: "vanguard" });
  const eligible = await request("/game?category=accessory", {
    headers: { cookie },
  });
  assert.match(
    eligible.html,
    /Vanguard<span class="visually-hidden"> — requirement met/,
  );
  assert.match(eligible.html, /aria-label="Equip Warden Seal"/);
  await post("/game/inventory/equip", { itemId: seal });
  assert.equal(equippedAccessory(), seal);
  await post("/game/inventory/unequip", { itemId: band });
  assert.equal(equippedAccessory(), seal);
  assert.match(
    (await request("/game", { headers: { cookie } })).html,
    /max="39"/,
  );
  await post("/game/hospital");
  assert.equal(player().hp, 39);
  await post("/game/inventory/equip", { itemId: band });
  assert.equal(player().hp, 36);
  await post("/game/inventory/equip", { itemId: seal });
  assert.equal(player().hp, 36);
  await post("/game/hospital");

  const change = await followAction(
    await post("/game/conclave", { characterClass: "ranger" }),
  );
  assert.match(change.html, /returned to your inventory/);
  assert.equal(playerClass(), "ranged");
  assert.equal(equippedAccessory(), null);
  assert.equal(player().hp, 31);
  assert.deepEqual(
    ownedItems().filter(({ item_id }) => item_id === seal),
    [{ item_id: seal, quantity: 1 }],
  );

  // A catalog refresh restores the Vanguard requirement and caps HP atomically.
  sqlite
    .prepare("UPDATE items SET required_class = NULL WHERE id = ?")
    .run(seal);
  await post("/game/inventory/equip", { itemId: seal });
  await post("/game/hospital");
  assert.equal(player().hp, 39);
  seedCatalog();
  seedCatalog();
  assert.equal(equippedAccessory(), null);
  assert.equal(player().hp, 31);
  assert.equal(gearId("Warden Seal"), seal);
  assert.deepEqual(
    ownedItems().filter(({ item_id }) => item_id === seal),
    [{ item_id: seal, quantity: 1 }],
  );
});

test("equipment migration keeps IDs, existing equipped pieces, and owned copies", () => {
  const { migrationsFolder, legacyFolder } = copyLegacyMigrations(
    "0021_equipment_foundation",
  );
  const legacy = new Database(":memory:");
  try {
    const database = drizzle(legacy);
    migrate(database, { migrationsFolder: legacyFolder });
    legacy.pragma("foreign_keys = ON");
    legacy.exec(`
      INSERT INTO items (id, name, description, type) VALUES
        (1, 'Sword +1', 'Fixture', 'weapon'),
        (2, 'Armor +1', 'Fixture', 'armor'),
        (3, 'Voidstone Fragment', 'Fixture', 'material');
      INSERT INTO users (id, name, email, password_hash, equipped_weapon_id, equipped_armor_id)
        VALUES (1, 'Legacy Gear', 'gear@example.test', 'fixture', 1, 2);
      INSERT INTO inventory (user_id, item_id, quantity) VALUES (1, 1, 2), (1, 2, 1);
    `);
    migrate(database, { migrationsFolder });
    assert.deepEqual(
      legacy
        .prepare(
          "SELECT equipped_weapon_id, equipped_armor_id, equipped_accessory_id FROM users",
        )
        .get(),
      {
        equipped_weapon_id: 1,
        equipped_armor_id: 2,
        equipped_accessory_id: null,
      },
    );
    assert.deepEqual(
      legacy
        .prepare("SELECT id, rarity, required_class FROM items ORDER BY id")
        .all(),
      [
        { id: 1, rarity: "common", required_class: null },
        { id: 2, rarity: "common", required_class: null },
        { id: 3, rarity: "rare", required_class: null },
      ],
    );
    assert.deepEqual(
      legacy
        .prepare("SELECT item_id, quantity FROM inventory ORDER BY item_id")
        .all(),
      [
        { item_id: 1, quantity: 2 },
        { item_id: 2, quantity: 1 },
      ],
    );
    assert.deepEqual(legacy.pragma("foreign_key_check"), []);
  } finally {
    legacy.close();
  }
});

test("Emporium workflow links expose one collection and default to buying", async () => {
  const get = (search: string) =>
    request(`/game/store${search}`, { headers: { cookie } });
  for (const search of [
    "",
    "?view=buy",
    "?view=unknown",
    "?view=sell&view=sell",
  ]) {
    const { html, status } = await get(search);
    assert.equal(status, 200);
    assert.match(
      html,
      /href="\/game\/store#buy-heading" aria-current="page">Buy items/,
    );
    assert.match(html, /id="purchase-form"/);
    assert.doesNotMatch(html, /id="sell-form"/);
  }
  const sale = await get("?view=sell");
  assert.equal(sale.status, 200);
  assert.match(
    sale.html,
    /href="\/game\/store\?view=sell#sell-heading" aria-current="page">Sell items/,
  );
  assert.match(sale.html, /You have nothing available to sell here/);
  assert.doesNotMatch(sale.html, /purchase-form|Only show equipment I can use/);

  const result = await manualThroughReview(
    "/game/store/sell?view=sell&category=weapon&page=3",
    { items: { "item-2": 1 } },
  );
  assert.equal(result.status, 409);
  assert.match(result.html, /You do not own that quantity/);
  assert.match(result.html, /category=weapon&amp;page=3#sell-heading/);
  assert.equal(player().gold, 100);
});

test("500 catalog rows paginate deterministically after category and eligibility filtering", async (t) => {
  sqlite.exec(`
    WITH RECURSIVE fixtures(n) AS (
      VALUES (1) UNION ALL SELECT n + 1 FROM fixtures WHERE n < 500
    )
    INSERT INTO items (name, description, type, price, sell_price, level, required_class)
    SELECT printf('Page Fixture %03d', n), '', 'weapon', 1, 1, 1, NULL FROM fixtures;
  `);
  t.after(() => {
    sqlite.exec(`
      DELETE FROM inventory WHERE item_id IN (SELECT id FROM items WHERE name LIKE 'Page Fixture %');
      DELETE FROM items WHERE name LIKE 'Page Fixture %';
    `);
  });
  const get = async (path: string) =>
    (await request(path, { headers: { cookie } })).html;
  const fixtures = (html: string) =>
    [...html.matchAll(/<strong>Page Fixture (\d{3})<\/strong>/g)].map((match) =>
      Number(match[1]),
    );
  const buy = "/game/store?category=weapon&eligible=1";
  const first = await get(buy);
  assert.deepEqual(
    fixtures(first),
    Array.from({ length: 15 }, (_, i) => i + 1),
  );
  assert.match(first, /Showing 1–15 of \d+ items/);
  assert.match(first, /Page 1 of 34/);
  assert.doesNotMatch(first, />Previous<|>First</);
  assert.match(
    first,
    /category=weapon&amp;eligible=1&amp;page=34#buy-heading">Last/,
  );
  for (const page of ["0", "-1", "abc", "1.5", "1&page=2"]) {
    assert.deepEqual(
      fixtures(await get(`${buy}&page=${page}`)),
      fixtures(first),
    );
  }
  const second = await get(`${buy}&page=2`);
  assert.deepEqual(
    fixtures(second),
    Array.from({ length: 15 }, (_, i) => i + 16),
  );
  assert.match(second, /Showing 16–30 of/);
  assert.match(
    second,
    /category=consumables&amp;eligible=1#buy-heading">Consumables/,
  );
  assert.match(second, /category=weapon#buy-heading">Show all equipment/);
  const last = await get(`${buy}&page=9007199254740991`);
  assert.deepEqual(fixtures(last), [496, 497, 498, 499, 500]);
  assert.match(last, /Page 34 of 34/);
  assert.doesNotMatch(last, />Next<|>Last</);

  // A category narrower than one page and one exactly a page both omit pagination.
  const consumables = await get(
    "/game/store?category=consumables&eligible=1&page=3",
  );
  assert.match(consumables, /Lesser Potion/);
  assert.doesNotMatch(consumables, /aria-label="Purchase pages"|Page Fixture/);
  sqlite.exec(`
    INSERT INTO inventory (user_id, item_id, quantity)
    SELECT users.id, items.id, 1
    FROM users CROSS JOIN items
    WHERE items.name BETWEEN 'Page Fixture 001' AND 'Page Fixture 015';
  `);
  for (const path of [
    "/game?category=weapon",
    "/game/store?view=sell&category=weapon",
  ]) {
    const exactlyOne = await get(path);
    assert.match(exactlyOne, /Showing 1–15 of 15 items/);
    assert.doesNotMatch(exactlyOne, /aria-label="(?:Sale|Inventory) pages"/);
  }
  sqlite.exec(`
    INSERT INTO inventory (user_id, item_id, quantity)
    SELECT users.id, items.id, 1 FROM users CROSS JOIN items
    WHERE items.name = 'Page Fixture 016';
  `);
  const salePage = "/game/store?view=sell&category=weapon&page=2";
  const inventoryPage = "/game?category=weapon&eligible=1&page=2";
  for (const path of [salePage, inventoryPage]) {
    const html = await get(path);
    assert.deepEqual(fixtures(html), [16]);
    assert.match(html, /Showing 16 of 16 items/);
  }
  const lastItem = sqlite
    .prepare<[], number>("SELECT id FROM items WHERE name = 'Page Fixture 016'")
    .pluck()
    .get()!;
  for (const action of ["protect", "unprotect"]) {
    const { html } = await followAction(
      await post(
        `/game/inventory/${action}?view=inventory&category=weapon&eligible=1&page=2`,
        { itemId: lastItem },
      ),
    );
    assert.match(html, /Showing 16 of 16 items/);
    assert.match(html, /eligible=1&amp;page=2/);
    assert.match(
      html,
      action === "protect"
        ? /Unprotect Page Fixture 016/
        : /Protect Page Fixture 016/,
    );
  }
  const sale = await followAction(
    await manualThroughReview(
      "/game/store/sell?view=sell&category=weapon&page=2",
      {
        items: { [`item-${lastItem}`]: 1 },
      },
    ),
  );
  assert.match(sale.html, /Sale complete/);
  assert.match(sale.html, /category=weapon&amp;page=2#sell-heading/);
  const returned = await get(salePage);
  assert.match(returned, /Showing 1–15 of 15 items/);
  assert.match(returned, /category=weapon#sell-heading" aria-current="page"/);
  const inventory = await get(inventoryPage);
  assert.match(inventory, /Showing 1–15 of 15 items/);
  assert.doesNotMatch(inventory, /Page Fixture 016/);

  sqlite
    .prepare(
      "INSERT INTO inventory (user_id, item_id, quantity) VALUES (1, ?, 2)",
    )
    .run(lastItem);
  assert.match(await get(salePage), /Review sale of all weapons for 17 gold/);
  const gold = player().gold;
  await sellThroughReview("weapon", 2);
  assert.equal(player().gold, gold + 17);
  assert.deepEqual(ownedItems(), []);
});

test("using the last consumable on a page retains inventory filters and corrects the page", async (t) => {
  sqlite.exec(`
    WITH RECURSIVE fixtures(n) AS (
      VALUES (1) UNION ALL SELECT n + 1 FROM fixtures WHERE n < 16
    )
    INSERT INTO items (name, description, type, effect, effect_value)
    SELECT printf('Test Tonic %02d', n), '', 'consumable', 'heal', 2 FROM fixtures;
    INSERT INTO inventory (user_id, item_id, quantity)
    SELECT users.id, items.id, 1 FROM users CROSS JOIN items WHERE items.name LIKE 'Test Tonic %';
    UPDATE users SET hp = 3;
  `);
  t.after(() => {
    sqlite.exec(`
      DELETE FROM inventory WHERE item_id IN (SELECT id FROM items WHERE name LIKE 'Test Tonic %');
      DELETE FROM items WHERE name LIKE 'Test Tonic %';
    `);
  });
  const query = "?category=consumables&eligible=1&page=2";
  const page = await request(`/game${query}`, { headers: { cookie } });
  assert.match(page.html, /Use Test Tonic 16/);
  assert.match(
    page.html,
    /inventory\/use\?category=consumables&amp;eligible=1&amp;page=2/,
  );
  const result = await post(`/game/inventory/use${query}`, {
    itemId: sqlite
      .prepare<[], number>("SELECT id FROM items WHERE name = 'Test Tonic 16'")
      .pluck()
      .get()!,
  });
  const location = new URL(result.headers.get("location")!, baseUrl);
  assert.equal(location.hash, "#inventory-result");
  assert.equal(location.searchParams.get("eligible"), "1");
  assert.equal(location.searchParams.get("page"), "2");
  const { html } = await request(location.pathname + location.search, {
    headers: { cookie },
  });
  assert.match(html, /Restored 2 HP/);
  assert.match(html, /Showing 1–15 of 15 items/);
  assert.doesNotMatch(html, /Test Tonic 16/);
  assert.equal(player().hp, 5);
});

const aptitudeApply = "/game/aptitudes/apply";
const aptitudeReview = "/game/aptitudes/review";
const aptitudeChange = (
  revision: number,
  luck = 0,
  dexterity = 0,
  endurance = 0,
) => ({ kind: "allocate", revision, luck, dexterity, endurance });

function savedAptitudes() {
  return sqlite
    .prepare(
      "SELECT aptitude_luck AS luck, aptitude_dexterity AS dexterity, aptitude_endurance AS endurance, aptitude_revision AS revision FROM users WHERE email = ?",
    )
    .get(account.email);
}

function aptitudeLocation(result: string) {
  return `/game?view=aptitudes&aptitude=${result}#aptitude-result`;
}

test("The Quarters previews, commits once across sessions, and resets an aptitude build", async () => {
  const quarters = () =>
    request("/game?view=aptitudes", { headers: { cookie } });
  assert.match((await quarters()).html, /Aptitudes unlock at level 2/);
  assert.doesNotMatch((await quarters()).html, /Points to add to Luck/);
  assert.equal(
    (await post(aptitudeApply, aptitudeChange(0, 1))).headers.get("location"),
    aptitudeLocation("locked"),
  );
  assert.equal(
    (await post(aptitudeApply, aptitudeChange(0, 1), "")).headers.get(
      "location",
    ),
    "/",
  );

  // A multi-level XP change yields the whole entitlement without an award row.
  sqlite
    .prepare("UPDATE users SET exp = ? WHERE email = ?")
    .run(900, account.email);
  assert.match(
    (await quarters()).html,
    /<strong>4<\/strong> Aptitude Points available/,
  );
  const rejectedReview = await post(aptitudeReview, aptitudeChange(0, 3, 0, 2));
  assert.equal(rejectedReview.status, 422);
  assert.match(rejectedReview.html, /You do not have enough Aptitude Points/);
  assert.match(rejectedReview.html, /name="luck"[^>]*value="3"/);
  assert.match(rejectedReview.html, /name="endurance"[^>]*value="2"/);
  assert.deepEqual(savedAptitudes(), {
    luck: 0,
    dexterity: 0,
    endurance: 0,
    revision: 0,
  });
  const allocation = aptitudeChange(0, 1, 0, 2);
  const review = await post(
    aptitudeReview,
    new URLSearchParams({
      kind: "allocate",
      revision: "0",
      luck: "1",
      dexterity: "0",
      endurance: "2",
    }),
  );
  assert.equal(review.status, 200);
  assert.match(review.html, /Review aptitude allocation/);
  assert.match(
    review.html,
    /New total after confirmation<\/strong> · Invested rank 1 · 12\.5% Rare Find/,
  );
  assert.match(review.html, /11 HP per Lesser Potion/);
  assert.deepEqual(savedAptitudes(), {
    luck: 0,
    dexterity: 0,
    endurance: 0,
    revision: 0,
  });

  const otherSession = sessionCookie(
    await post(
      "/login",
      { email: account.email, password: account.password },
      "",
    ),
  );
  const submissions = await Promise.all([
    post(aptitudeApply, allocation),
    post(aptitudeApply, allocation, otherSession),
  ]);
  assert.deepEqual(
    submissions.map(({ headers }) => headers.get("location")).sort(),
    [aptitudeLocation("allocated"), aptitudeLocation("stale")],
  );
  assert.deepEqual(savedAptitudes(), {
    luck: 1,
    dexterity: 0,
    endurance: 2,
    revision: 1,
  });
  assert.match(
    (
      await request("/game?view=aptitudes", {
        headers: { cookie: otherSession },
      })
    ).html,
    /<strong>1<\/strong> Aptitude Point available/,
  );

  await post("/game/conclave", { characterClass: "ranger" });
  const reset = { kind: "reset", revision: 1 };
  const resetReview = await post(aptitudeReview, reset);
  assert.match(resetReview.html, /Review aptitude reset/);
  assert.match(resetReview.html, /A free reset returns 3 points/);
  assert.equal(
    (await post(aptitudeApply, reset)).headers.get("location"),
    aptitudeLocation("reset"),
  );
  assert.equal(
    (await post(aptitudeApply, reset)).headers.get("location"),
    aptitudeLocation("stale"),
  );
  assert.equal(
    (await post(aptitudeApply, { ...reset, revision: 2 })).headers.get(
      "location",
    ),
    aptitudeLocation("no-reset"),
  );
  assert.deepEqual(savedAptitudes(), {
    luck: 0,
    dexterity: 0,
    endurance: 0,
    revision: 2,
  });
  assert.equal(playerClass(), "ranged");
  assert.equal(player().gold, 100);

  // At rank 25, Ranger uses the same ordinary critical chance as other classes.
  sqlite
    .prepare("UPDATE users SET exp = ? WHERE email = ?")
    .run(97_500, account.email);
  await post(aptitudeApply, aptitudeChange(2, 0, 25));
  assert.match(
    (await quarters()).html,
    /Current total<\/strong> · 15% Critical Chance/,
  );
});

test("allocation rejects malformed, stale, overspent, and over-cap points", async () => {
  sqlite.exec("UPDATE users SET exp = 60");
  for (const invalid of [
    { ...aptitudeChange(0, 1), mastery: 1 },
    { ...aptitudeChange(0, 1), luck: [1, 2] },
    { ...aptitudeChange(0, 1), dexterity: -1 },
    { ...aptitudeChange(0, 1), endurance: 0.5 },
    { kind: "luck", revision: 0 },
  ]) {
    assert.equal(
      (await post(aptitudeApply, invalid)).headers.get("location"),
      aptitudeLocation("invalid"),
    );
  }
  for (const [change, expected] of [
    [aptitudeChange(0, 2), "overspend"],
    [aptitudeChange(0), "empty"],
    [aptitudeChange(1, 1), "stale"],
  ] as const) {
    assert.equal(
      (await post(aptitudeApply, change)).headers.get("location"),
      aptitudeLocation(expected),
    );
  }
  sqlite.exec("UPDATE users SET exp = 5148000");
  assert.equal(
    (await post(aptitudeApply, aptitudeChange(0, 41))).headers.get("location"),
    aptitudeLocation("cap"),
  );
  assert.equal(
    (await post(aptitudeApply, aptitudeChange(0, 40, 40, 19))).headers.get(
      "location",
    ),
    aptitudeLocation("allocated"),
  );
  assert.equal(
    (await post(aptitudeApply, aptitudeChange(1, 0, 0, 1))).headers.get(
      "location",
    ),
    aptitudeLocation("overspend"),
  );
  assert.match(
    (await request("/game?view=aptitudes", { headers: { cookie } })).html,
    /Rank cap reached/,
  );

  const { reconcileAptitudes } =
    await import("../src/services/character/aptitudes.js");
  const overinvested = {
    exp: 5_148_000,
    luck: 40,
    dexterity: 40,
    endurance: 19,
    aptitudeRevision: 1,
    ruinsTile: null,
  };
  assert.deepEqual(reconcileAptitudes(overinvested, overinvested.exp), {});
  assert.deepEqual(reconcileAptitudes(overinvested, 60), {
    luck: 0,
    dexterity: 0,
    endurance: 0,
    aptitudeRevision: 2,
  });
  // Represent a reconciled save and verify that the earlier form stays stale.
  sqlite
    .prepare(
      `UPDATE users SET exp = 60, aptitude_luck = 0,
    aptitude_dexterity = 0, aptitude_endurance = 0, aptitude_revision = 2
    WHERE email = ?`,
    )
    .run(account.email);
  assert.deepEqual(savedAptitudes(), {
    luck: 0,
    dexterity: 0,
    endurance: 0,
    revision: 2,
  });
  assert.equal(
    (await post(aptitudeApply, aptitudeChange(1, 1))).headers.get("location"),
    aptitudeLocation("stale"),
  );
});

test("expeditions block changes but carry a newly earned point back to The Quarters", async (t) => {
  sqlite.exec("UPDATE users SET exp = 40");
  t.mock.method(Math, "random", () => 0.06);
  await reachScavenger();
  for (const path of [aptitudeReview, aptitudeApply]) {
    for (const body of [aptitudeChange(0, 1), { kind: "reset", revision: 0 }]) {
      assert.match(
        (await post(path, body)).headers.get("location") ?? "",
        /Leave\+The\+Ruins\+to\+change\+aptitudes/,
      );
    }
  }
  assert.equal(
    (await request("/game?view=aptitudes", { headers: { cookie } })).status,
    303,
  );
  await explore("move", 9);
  assert.ok(ruinsState().exp >= 60);
  for (const tile of [2, 1, 0]) await explore("move", tile);
  await explore("exit");
  assert.equal(ruinsState().ruins_tile, null);
  assert.match(
    (await request("/game?view=aptitudes", { headers: { cookie } })).html,
    /one point each level/i,
  );
  assert.equal(
    (await post(aptitudeApply, aptitudeChange(0, 1))).headers.get("location"),
    aptitudeLocation("allocated"),
  );
});

test("invested Dexterity reaches both combat routes", async (t) => {
  sqlite.exec("UPDATE users SET exp = 210");
  await post(aptitudeApply, aptitudeChange(0, 1, 1));
  const random = t.mock.method(Math, "random", () => 0.06);
  random.mock.mockImplementation(() => 0.06);
  assert.match(
    (await followAction(await post("/game/training", { level: 1 }))).html,
    /Critical hit/,
  );
  await reachScavenger();
  // The fixed critical roll is above the ordinary 5% threshold. Only the
  // Rare Aether loot roll gets a value between its base and boosted chances.
  const lootRolls = [
    0.9,
    0.06,
    0.99,
    0.06,
    ...Array<number>(8).fill(0.99),
    0.011,
  ];
  random.mock.mockImplementation(() => lootRolls.shift() ?? 0.99);
  await explore("move", 9);
  const battle = await viewRuins();
  assert.match(battle.html, /Critical hit/);
  assert.match(battle.html, /Crystallized Aether ×1/);
});

test("Endurance affects owned potions during expeditions and leaves Sanctum and revival unchanged", async () => {
  sqlite.exec(`
    UPDATE users SET exp = 900, hp = 10;
    INSERT INTO inventory (user_id, item_id, quantity)
      SELECT id, 1, 3 FROM users UNION ALL SELECT id, 5, 1 FROM users;
  `);
  await post(aptitudeApply, aptitudeChange(0, 0, 0, 4));
  await enterWithFixtureCaches();
  await post("/game/inventory/use", { itemId: 1 });
  assert.equal(player().hp, 22);
  assert.equal(expeditionStats().consumablesUsed[0].quantity, 1);
  await explore("exit");
  await post("/game/inventory/use", { itemId: 1 });
  await post("/game/inventory/use", { itemId: 1 });
  assert.equal(player().hp, 37);
  assert.equal(
    ownedItems().find(({ item_id }) => item_id === 1),
    undefined,
  );

  sqlite.exec("UPDATE users SET hp = 29");
  await post("/game/hospital/heal");
  assert.equal(player().hp, 37);
  assert.equal(player().gold, 92);
  sqlite.exec("UPDATE users SET hp = 0");
  await post("/game/inventory/use", { itemId: 5 });
  assert.equal(player().hp, 1);
});

test("Buy and Inventory share one current potion example across healing previews", async (t) => {
  t.after(() =>
    sqlite.exec(`
    UPDATE items SET effect_value = 10 WHERE id = 1;
    UPDATE users SET equipped_accessory_id = NULL;
    DELETE FROM inventory WHERE item_id IN (SELECT id FROM items WHERE description = 'Healing preview');
    DELETE FROM items WHERE description = 'Healing preview';
  `),
  );
  sqlite.exec(`
    UPDATE users SET exp = 6300, aptitude_endurance = 4;
    UPDATE items SET effect_value = 15 WHERE id = 1;
    INSERT INTO items (name, description, type, price, equipment_modifiers)
    VALUES ('Healing Loop', 'Healing preview', 'accessory', 25, '[{"effect":"endurance_rank","value":4},{"effect":"potion_healing_bonus","value":400}]'),
           ('Healing Ring', 'Healing preview', 'accessory', 25, '[{"effect":"endurance_rank","value":2}]');
    INSERT INTO inventory (user_id, item_id, quantity)
      SELECT 1, id, 1 FROM items WHERE description = 'Healing preview';
  `);
  let reads = 0;
  const prepare = applicationDatabase.prepare.bind(applicationDatabase);
  t.mock.method(applicationDatabase, "prepare", (sql: string) => {
    if (/from items where .*items.name in /i.test(sql.replaceAll('"', "")))
      reads++;
    return prepare(sql);
  });
  for (const path of [
    "/game/store?category=accessory",
    "/game?view=inventory&category=accessory",
  ]) {
    reads = 0;
    const { html } = await request(path, { headers: { cookie } });
    assert.equal(reads, 1);
    for (const name of ["Healing Loop", "Healing Ring"]) {
      const preview = html
        .split(`Stat changes for ${name}"`)[1]
        ?.split("</details>")[0];
      assert.ok(preview, name);
      assert.match(preview, /The Lesser Potion starts at 15 HP/);
      if (name === "Healing Loop")
        assert.match(preview, /17 HP<\/td>.*19 HP<\/td>/);
    }
  }
  await post("/game/inventory/equip", { itemId: gearId("Healing Loop") });
  const { html } = await request("/game?view=aptitudes", {
    headers: { cookie },
  });
  assert.match(html, /19 HP per Lesser Potion/);
});

test("potion capacity follows current Endurance and gear across decision screens", async (t) => {
  t.after(() => {
    sqlite.exec(`
      UPDATE users SET equipped_accessory_id = NULL;
      DELETE FROM inventory WHERE item_id IN (SELECT id FROM items WHERE name IN ('Test Healing Tonic', 'Test Endurance Band'));
      DELETE FROM items WHERE name IN ('Test Healing Tonic', 'Test Endurance Band');
      UPDATE items SET sell_price = NULL WHERE id = 1;
    `);
  });
  sqlite.exec(`
    UPDATE users SET exp = 6300, hp = 49;
    UPDATE items SET sell_price = 1 WHERE id = 1;
    INSERT INTO items (name, description, type, price, effect, effect_value)
      VALUES ('Test Healing Tonic', 'Test potion', 'consumable', 25, 'heal', 50),
             ('Test Endurance Band', 'Fixture', 'accessory', NULL, 'endurance_rank', 7);
    INSERT INTO inventory (user_id, item_id, quantity)
      SELECT users.id, items.id, 2 FROM users CROSS JOIN items
      WHERE items.name IN ('Lesser Potion', 'Test Healing Tonic', 'Test Endurance Band');
  `);
  const view = async (route: string) =>
    (await request(route, { headers: { cookie } })).html;
  const surfaces = [
    "/game?category=consumables",
    "/game/store?category=consumables",
  ];

  for (const route of surfaces) {
    const html = await view(route);
    assert.match(html, /10 HP capacity/);
    assert.match(html, /50 HP capacity/);
    assert.doesNotMatch(html, /HP capacity \(/);
  }

  await post(aptitudeApply, aptitudeChange(0, 0, 0, 9));
  assert.match(
    await view("/game?view=aptitudes"),
    /12 HP per Lesser Potion \(10 base \+ 2 bonus\)/,
  );
  for (const route of surfaces) {
    const html = await view(route);
    assert.match(html, /12 HP capacity \(10 base \+ 2 bonus\)/);
    assert.match(html, /59 HP capacity \(50 base \+ 9 bonus\)/);
  }

  await post("/game/inventory/equip", {
    itemId: gearId("Test Endurance Band"),
  });
  await post("/game/aptitudes/apply", { kind: "reset", revision: 1 });
  await post(aptitudeApply, aptitudeChange(2, 0, 0, 2));
  // The band raises invested rank 2 to effective rank 9.
  for (const route of surfaces) {
    assert.match(await view(route), /59 HP capacity \(50 base \+ 9 bonus\)/);
  }
  assert.doesNotMatch(
    await view("/game/store?view=sell"),
    /Lesser Potion|HP capacity/,
  );
  await enterWithFixtureCaches();
  const ruins = await view("/game/ruins");
  assert.match(ruins, /12 HP capacity \(10 base \+ 2 bonus\)/);
  assert.match(ruins, /59 HP capacity \(50 base \+ 9 bonus\)/);
  const used = await post("/game/inventory/use", { itemId: 1 });
  assert.equal(used.status, 303);
  assert.match(await view(used.headers.get("location")!), /Restored 3 HP/);
  assert.equal(player().hp, 52);
});

test("eligible equipment contributes temporary aptitude ranks and capped direct effects across resets", async () => {
  sqlite.exec(`
    UPDATE users SET exp = 6300, character_class = 'ranged';
    INSERT INTO items (name, description, type, effect, effect_value, level, required_class) VALUES
      ('Test Luck Rank', 'Fixture', 'accessory', 'luck_rank', 2, 2, 'ranged'),
      ('Test Critical Bonus', 'Fixture', 'weapon', 'critical_chance_bonus', 2000, 2, NULL),
      ('Test Potion Bonus', 'Fixture', 'armor', 'potion_healing_bonus', 3000, 2, NULL);
    INSERT INTO inventory (user_id, item_id, quantity)
      SELECT users.id, items.id, 1 FROM users CROSS JOIN items
      WHERE items.name IN ('Test Luck Rank', 'Test Critical Bonus', 'Test Potion Bonus');
  `);
  for (const name of [
    "Test Luck Rank",
    "Test Critical Bonus",
    "Test Potion Bonus",
  ]) {
    await post("/game/inventory/equip", { itemId: gearId(name) });
  }
  await post(aptitudeApply, aptitudeChange(0, 1, 1, 1));
  const quarters = async () =>
    (await request("/game?view=aptitudes", { headers: { cookie } })).html;
  assert.match(await quarters(), /\+2 Luck<\/span> from gear/);
  assert.match(await quarters(), /25% Critical Chance/);
  assert.match(await quarters(), /13 HP per Lesser Potion/);

  await post(aptitudeApply, { kind: "reset", revision: 1 });
  assert.deepEqual(savedAptitudes(), {
    luck: 0,
    dexterity: 0,
    endurance: 0,
    revision: 2,
  });
  assert.match(await quarters(), /\+2 Luck<\/span> from gear/);
  assert.match(await quarters(), /25% Critical Chance/);
  await post("/game/conclave", { characterClass: "arcanist" });
  assert.doesNotMatch(await quarters(), /\+2 Luck<\/span> from gear/);
  assert.equal(equippedAccessory(), null);
  await post("/game/inventory/unequip", {
    itemId: gearId("Test Potion Bonus"),
  });
  assert.match(await quarters(), /10 HP per Lesser Potion/);
});

test("aptitude migration keeps 0021 saves intact and repeat runs preserve invested ranks", () => {
  const { legacyFolder } = copyLegacyMigrations("0022_aptitude_allocations");
  const { legacyFolder: migrationsFolder } = copyLegacyMigrations(
    "0027_ruins_multi_floor",
  );
  const legacy = new Database(":memory:");
  try {
    legacy.pragma("foreign_keys = ON");
    const database = drizzle(legacy);
    migrate(database, { migrationsFolder: legacyFolder });
    const savedSummary = JSON.stringify({ outcome: "exit", goldAcquired: 30 });
    const savedEncounters = JSON.stringify([
      { enemyId: "vault-scavenger", tile: 9 },
    ]);
    legacy.exec(`
      INSERT INTO items (id, name, description, type)
        VALUES (1, 'Wayfarer Band', 'Fixture', 'accessory');
      INSERT INTO users (id, name, email, password_hash, character_class, exp, hp, gold,
                         equipped_accessory_id, legacy_unspent_points, ruins_tile, ruins_revision)
        VALUES (1, 'Legacy Explorer', 'explorer@example.test', 'fixture', 'ranged', 6300,
                14, 315, 1, 6, 9, 8),
               (2, 'Legacy Veteran', 'veteran@example.test', 'fixture', 'melee', 210,
                28, 100, NULL, NULL, NULL, 2);
      INSERT INTO inventory (user_id, item_id, quantity) VALUES (1, 1, 2);
    `);
    legacy
      .prepare("UPDATE users SET ruins_enemies = ? WHERE id = 1")
      .run(savedEncounters);
    legacy
      .prepare("UPDATE users SET ruins_summary = ? WHERE id = 2")
      .run(savedSummary);
    const players = legacy
      .prepare("SELECT * FROM users ORDER BY id")
      .all() as Record<string, unknown>[];
    const inventory = legacy
      .prepare("SELECT id, user_id, item_id, quantity FROM inventory")
      .all();
    migrate(database, { migrationsFolder });
    assert.deepEqual(
      legacy.prepare("SELECT * FROM users ORDER BY id").all(),
      players.map((player) => ({
        ...player,
        aptitude_luck: 0,
        aptitude_dexterity: 0,
        aptitude_endurance: 0,
        aptitude_revision: 0,
      })),
    );
    assert.deepEqual(
      legacy
        .prepare("SELECT id, user_id, item_id, quantity FROM inventory")
        .all(),
      inventory,
    );
    for (const sql of [
      "UPDATE users SET aptitude_luck = 41",
      "UPDATE users SET aptitude_dexterity = -1",
      "UPDATE users SET aptitude_endurance = 0.5",
    ])
      assert.throws(() => legacy.exec(sql), /CHECK constraint failed/);
    legacy.exec(
      "UPDATE users SET aptitude_luck = 9, aptitude_revision = 1 WHERE id = 1",
    );
    migrate(database, { migrationsFolder });
    assert.deepEqual(
      legacy
        .prepare(
          "SELECT aptitude_luck, aptitude_revision FROM users WHERE id = 1",
        )
        .get(),
      {
        aptitude_luck: 9,
        aptitude_revision: 1,
      },
    );
    assert.deepEqual(legacy.pragma("foreign_key_check"), []);
  } finally {
    legacy.close();
  }
});

test("starter recovery and setup forms require sign-in and preserve the expedition guard", async () => {
  seedCatalog();
  sqlite.exec("UPDATE users SET gold = 0");
  const guest = await post("/game/fishing/recover", {}, "");
  assert.equal(guest.headers.get("location"), "/");

  setGuardVisit();
  const blocked = await post("/game/fishing/recover");
  assert.match(blocked.headers.get("location") ?? "", /\/game\/ruins/);
  assert.deepEqual(ownedItems(), []);
  sqlite.exec("UPDATE users SET ruins_tile = NULL, ruins_state = NULL");

  const recovery = await followAction(
    await postFishing("/game/fishing/recover"),
  );
  assert.match(recovery.html, /The missing starter gear is in your inventory/);
  const rodId = sqlite
    .prepare("SELECT id FROM items WHERE fishing_key = 'simple-fishing-rod'")
    .pluck()
    .get();
  const selected = await followAction(
    await postFishing("/game/fishing/setup", {
      rod: rodId,
      hook: 0,
      bait: 0,
      revision: 0,
    }),
  );
  assert.match(selected.html, /Fishing setup saved/);
  assert.deepEqual(
    sqlite.prepare("SELECT rod_id, revision FROM fishing_state").get(),
    {
      rod_id: "simple-fishing-rod",
      revision: 1,
    },
  );
  assert.equal(player().gold, 0);
});

test("the Fishing Journal requires sign-in and its entries obey the expedition guard", async () => {
  const journal = "/game/fishing-journal";
  assert.equal((await request(journal)).headers.get("location"), "/");
  const signedIn = { headers: { cookie } };
  const response = await request(journal, signedIn);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.match(response.html, /Fishing Journal/);
  assert.doesNotMatch(
    response.html,
    /Aether Whale|aether-whale|amplified-lure/,
  );

  const hidden = await request(journal + "/aether-whale", signedIn);
  const absent = await request(journal + "/unknown-creature", signedIn);
  assert.equal(hidden.status, 404);
  assert.equal(
    hidden.html.replaceAll("aether-whale", "unknown-creature"),
    absent.html,
  );
  setGuardVisit();
  assert.match(
    (await request(journal, signedIn)).headers.get("location") ?? "",
    /^\/game\/ruins\?/,
  );
});

const driftwater = "/game/fishing";
const spring = "nexaris-spring";
const fragmentType = "text/vnd.drevan.driftwater+html";

async function getFishingScope(session = cookie) {
  const page = await request(driftwater, { headers: { cookie: session } });
  const scope = page.html.match(
    /name="fishingScope" value="([a-f0-9]{64})"/,
  )?.[1];
  assert.ok(scope);
  return scope;
}

async function postFishing(route: string, body: object | URLSearchParams = {}) {
  const scoped =
    body instanceof URLSearchParams
      ? new URLSearchParams(body)
      : new URLSearchParams(
          Object.entries(body).map(([key, value]) => [key, String(value)]),
        );
  scoped.set("fishingScope", await getFishingScope());
  return post(route, scoped);
}

function stockFishing(...keys: string[]) {
  const pick = sqlite.prepare("SELECT id FROM items WHERE fishing_key = ?");
  return keys.map((key) => {
    const { id } = pick.get(key) as { id: number };
    sqlite
      .prepare(
        "INSERT INTO inventory (user_id, item_id, quantity) VALUES (1, ?, 1)",
      )
      .run(id);
    return id;
  });
}

function fishingState() {
  return sqlite.prepare("SELECT * FROM fishing_state WHERE user_id = 1").get();
}

function castForm(revision: number, habitat = spring, day = getGameDate()) {
  return new URLSearchParams({ habitat, revision: String(revision), day });
}

async function enhancedFishing(
  route: string,
  form: URLSearchParams,
  session = cookie,
  origin = baseUrl,
) {
  const body = new URLSearchParams(form);
  if (session) body.set("fishingScope", await getFishingScope(session));
  return request(route, {
    method: "POST",
    body,
    headers: { accept: fragmentType, cookie: session, origin },
  });
}

function mockFishingDraws(t: TestContext, ...draws: number[]) {
  const mock = t.mock.method(crypto, "randomBytes", () => {
    const buffer = Buffer.alloc(8);
    buffer.writeBigUInt64BE(
      BigInt(Math.floor((draws.shift() ?? 0.99) * 2 ** 53)) << 11n,
    );
    return buffer;
  });
  syncBuiltinESMExports();
  t.after(() => {
    mock.mock.restore();
    syncBuiltinESMExports();
  });
  return draws;
}

test("native and enhanced casts share one durable result and reject obsolete requests", async (t) => {
  const [rod, hook] = stockFishing("simple-fishing-rod", "iron-hook");
  await postFishing(`${driftwater}/setup`, { rod, hook, bait: 0, revision: 0 });
  const before = fishingState();
  assert.match(
    (await followAction(await post(driftwater))).html,
    /fishing request is unavailable/,
  );
  assert.match(
    (await post(driftwater, castForm(1))).headers.get("location") ?? "",
    /feedback=invalid/,
  );
  assert.deepEqual(fishingState(), before);
  assert.equal((await post(`${driftwater}/net`, castForm(1))).status, 404);
  assert.equal(
    (await enhancedFishing(driftwater, castForm(1), "")).status,
    302,
  );
  assert.equal(
    (
      await enhancedFishing(
        driftwater,
        castForm(1),
        cookie,
        "https://elsewhere.example",
      )
    ).status,
    403,
  );
  assert.deepEqual(fishingState(), before);

  mockFishingDraws(t, 0, 0.99, 0.99);
  const [native, enhanced] = await Promise.all([
    postFishing(driftwater, castForm(1)),
    enhancedFishing(driftwater, castForm(1)),
  ]);
  assert.equal(enhanced.status, 200);
  assert.match(
    enhanced.headers.get("content-type") ?? "",
    /^text\/vnd\.drevan\.driftwater\+html\b/,
  );
  assert.match(enhanced.headers.get("cache-control") ?? "", /no-store/);
  assert.match(enhanced.headers.get("vary") ?? "", /\bAccept\b/);
  assert.doesNotMatch(enhanced.html, /<!doctype|<html\b|<script\b/i);
  for (const html of [
    enhanced.html,
    (await followAction(native)).html,
    (await followAction(native)).html,
  ]) {
    assert.match(html, /Caught Murkfin/);
    assert.match(html, /New Journal Discovery/);
    assert.match(html, /Fishing Journal<\/a> · 1 of 24 species discovered/);
  }
  assert.equal(
    sqlite
      .prepare("SELECT catch_count FROM fishing_catch_observations")
      .pluck()
      .get(),
    1,
  );
  assert.equal(
    sqlite.prepare("SELECT revision FROM fishing_state").pluck().get(),
    2,
  );
  const next = await enhancedFishing(driftwater, castForm(2));
  assert.match(next.html, /Nothing bit this time/);
  assert.equal(
    sqlite.prepare("SELECT revision FROM fishing_state").pluck().get(),
    3,
  );
  assert.equal(player().fishing_casts_used, 0);
});

test("Driftwater readiness follows available tackle, bait and revision without requiring HP", async () => {
  seedCatalog();
  sqlite.exec("UPDATE users SET gold = 0, hp = 0 WHERE id = 1");
  const read = () => request(driftwater, { headers: { cookie } });
  const missing = await read();
  assert.match(missing.html, /id="driftwater-feedback"[^>]*>Tackle needed/);
  assert.match(missing.html, /Equip a rod and hook in Fishing setup/);
  assert.match(
    missing.html,
    /id="driftwater-cast" disabled="" aria-describedby="driftwater-cast-requirement"/,
  );
  assert.doesNotMatch(missing.html, /Ready to fish|Cast your line at/);

  const recovered = await postFishing(`${driftwater}/recover`);
  assert.equal(recovered.status, 303);
  assert.match((await followAction(recovered)).html, /Tackle needed/);
  const item = sqlite
    .prepare<[string], number>("SELECT id FROM items WHERE fishing_key = ?")
    .pluck();
  const rod = item.get("simple-fishing-rod")!;
  const hook = item.get("iron-hook")!;
  const [bait] = stockFishing("bread-ball");
  await postFishing(`${driftwater}/setup`, { rod, hook, bait, revision: 0 });
  const ready = await read();
  assert.match(ready.html, /Ready to fish/);
  assert.match(ready.html, /id="driftwater-cast">Cast line/);
  assert.match(
    ready.html,
    /Recover at Sanctum<\/a> before engaging hostile creatures/,
  );

  const remove = sqlite.prepare("DELETE FROM inventory WHERE item_id = ?");
  remove.run(hook);
  assert.match((await read()).html, /Equip a hook in Fishing setup/);
  stockFishing("iron-hook");
  remove.run(rod);
  assert.match((await read()).html, /Equip a rod in Fishing setup/);
  stockFishing("simple-fishing-rod");
  remove.run(bait);
  const exhausted = await read();
  assert.match(exhausted.html, /id="driftwater-feedback"[^>]*>Bait exhausted/);
  assert.match(
    exhausted.html,
    /id="driftwater-cast" disabled="" aria-describedby="driftwater-exhausted"/,
  );
  assert.match(exhausted.html, /Switch to unbaited/);
  await postFishing(`${driftwater}/unbait`, { revision: 1 });
  assert.match((await read()).html, /Ready to fish/);

  sqlite
    .prepare("UPDATE fishing_state SET revision = ?")
    .run(Number.MAX_SAFE_INTEGER);
  const capped = await read();
  assert.match(
    capped.html,
    /id="driftwater-feedback"[^>]*>Casting unavailable/,
  );
  assert.match(capped.html, /reached its limit for saved changes/);
  assert.match(capped.html, /id="driftwater-cast" disabled/);
  const before = [fishingState(), player(), ownedItems()];
  const cast = await postFishing(driftwater, castForm(Number.MAX_SAFE_INTEGER));
  assert.match(
    cast.headers.get("location") ?? "",
    /feedback=revision-exhausted/,
  );
  assert.deepEqual([fishingState(), player(), ownedItems()], before);
  sqlite.exec("UPDATE fishing_state SET bait_id = 'bread-ball'");
  const cappedWithBait = await read();
  assert.match(
    cappedWithBait.html,
    /Casting unavailable[\s\S]*out of Bread Ball/,
  );
  assert.doesNotMatch(cappedWithBait.html, /Switch to unbaited/);
});

test("completed fishing results stay with the immediate view and never rewrite the receipt", async (t) => {
  const [rod, spareRod, hook, bait] = stockFishing(
    "simple-fishing-rod",
    "merchants-rod",
    "iron-hook",
    "bread-ball",
  );
  await postFishing(`${driftwater}/setup`, { rod, hook, bait: 0, revision: 0 });
  const anotherSession = sessionCookie(await post("/login", account, ""));
  const draws = mockFishingDraws(t, 0, 0.999);
  const cast = await postFishing(driftwater, castForm(1));
  const location = cast.headers.get("location")!;
  const token = (url: string) =>
    new URL(url, baseUrl).searchParams.get("result");
  assert.match(token(location) ?? "", /^[a-f0-9]{64}$/);
  const afterCast = fishingState();
  const ask = (route: string, session = cookie) =>
    request(route, { headers: { cookie: session } });
  assert.match((await ask(location)).html, /Caught Murkfin/);
  assert.match((await ask(location)).html, /Caught Murkfin/);
  assert.deepEqual(fishingState(), afterCast);
  for (const neutral of [
    await ask(driftwater),
    await ask(`${driftwater}?result=${"a".repeat(64)}`),
    await ask(location, anotherSession),
  ]) {
    assert.match(neutral.html, /Ready to fish/);
    assert.doesNotMatch(neutral.html, /Caught Murkfin/);
  }
  const invalidHabitat = await followAction(
    await postFishing(`${driftwater}/habitat`, {
      habitat: "invalid",
      revision: 2,
      result: token(location),
    }),
  );
  assert.match(invalidHabitat.html, /Caught Murkfin/);
  assert.match(invalidHabitat.html, /fishing request is unavailable/);
  assert.deepEqual(fishingState(), afterCast);

  const unchanged = await postFishing(`${driftwater}/habitat`, {
    habitat: spring,
    revision: 2,
    result: token(location),
  });
  assert.equal(token(unchanged.headers.get("location")!), token(location));
  assert.deepEqual(fishingState(), afterCast);

  let immediate = location;
  for (const [revision, selectedBait] of [
    [2, 0],
    [3, bait],
  ]) {
    const setup = await postFishing(`${driftwater}/setup`, {
      rod: spareRod,
      hook,
      bait: selectedBait,
      revision,
      result: token(immediate),
    });
    assert.match((await followAction(setup)).html, /Caught Murkfin/);
    assert.match((await ask(immediate)).html, /Ready to fish/);
    immediate = setup.headers.get("location")!;
  }
  for (const [revision, habitat] of [
    [4, "spectral-sea"],
    [5, spring],
  ] as const) {
    const changed = await postFishing(`${driftwater}/habitat`, {
      habitat,
      revision,
      result: token(immediate),
    });
    const page = await followAction(changed);
    assert.match(page.html, /Ready to fish/);
    assert.match(page.html, /Habitat changed/);
    assert.doesNotMatch(page.html, /Caught Murkfin|Last cast at/);
    assert.equal(token(changed.headers.get("location")!), null);
  }
  assert.match((await ask(immediate)).html, /Ready to fish/);

  draws.push(0, 0.999, 0.99);
  const catchWithBait = await followAction(
    await postFishing(driftwater, castForm(6)),
  );
  assert.match(catchWithBait.html, /Caught Murkfin/);
  assert.match(catchWithBait.html, /out of Bread Ball/);
  assert.match(
    catchWithBait.html,
    /id="driftwater-cast" disabled="" aria-describedby="driftwater-exhausted"/,
  );
  assert.doesNotMatch(catchWithBait.html, /Ready to fish/);
  const castRecords = () => [
    fishingState(),
    player(),
    ownedItems(),
    sqlite.prepare("SELECT * FROM fishing_abundance").all(),
    sqlite.prepare("SELECT * FROM fishing_observations").all(),
    sqlite.prepare("SELECT * FROM fishing_catch_observations").all(),
  ];
  const beforeDismiss = castRecords();
  const dismissed = await followAction(
    await postFishing(`${driftwater}/dismiss`),
  );
  assert.match(dismissed.html, /Bait exhausted/);
  assert.match(dismissed.html, /out of Bread Ball/);
  assert.doesNotMatch(dismissed.html, /Caught Murkfin|Dismiss result/);
  assert.deepEqual(castRecords(), beforeDismiss);
  assert.equal(
    sqlite
      .prepare("SELECT sum(catch_count) FROM fishing_catch_observations")
      .pluck()
      .get(),
    2,
  );
});

test("Emporium purchases and sales honor permanent tackle ownership", async () => {
  seedCatalog();
  sqlite.exec("UPDATE users SET gold = 500");
  const lookup = sqlite
    .prepare<[string], number>("SELECT id FROM items WHERE fishing_key = ?")
    .pluck();
  const rod = lookup.get("axe-rod")!;
  const hook = lookup.get("barbed-hook")!;
  const buy = (id: number, quantity = 1) =>
    buyThroughReview("/game/store", { items: { [`item-${id}`]: quantity } });
  assert.match((await buy(rod, 2)).html, /Check the items and quantities/);
  assert.match((await buy(rod)).headers.get("location")!, /order=[a-f0-9]{32}/);
  assert.match(
    (await buy(hook)).headers.get("location")!,
    /order=[a-f0-9]{32}/,
  );
  for (const itemId of [rod, hook]) {
    assert.match(
      (await followAction(await post("/game/inventory/protect", { itemId })))
        .html,
      /Choose an owned item/,
    );
  }
  assert.match((await buy(rod)).headers.get("location")!, /err=owned/);
  assert.equal(
    (
      await manualThroughReview("/game/store/sell", {
        items: { [`item-${rod}`]: 1 },
      })
    ).status,
    409,
  );
  await postFishing(`${driftwater}/setup`, { rod, hook, bait: 0, revision: 0 });
  const stock = await request("/game/store?category=fishing-gear", {
    headers: { cookie },
  });
  assert.equal((stock.html.match(/>Owned<\/strong>/g) ?? []).length, 2);
  assert.doesNotMatch(stock.html, new RegExp(`id="item-${rod}"`));
  assert.match((await buy(hook)).headers.get("location")!, /err=owned/);
  assert.equal(
    (
      await manualThroughReview("/game/store/sell", {
        items: { [`item-${hook}`]: 1 },
      })
    ).status,
    409,
  );
  assert.deepEqual(
    ownedItems(),
    [rod, hook]
      .sort((a, b) => a - b)
      .map((item_id) => ({ item_id, quantity: 1 })),
  );
});

test("submitting the implicit starting habitat does not create a fishing state", async () => {
  assert.equal(fishingState(), undefined);
  const result = await postFishing(`${driftwater}/habitat`, {
    habitat: spring,
    revision: 0,
  });
  assert.match(result.headers.get("location")!, /feedback=unchanged/);
  assert.equal(fishingState(), undefined);
});

test("habitats and tackle save independently and stale or invalid configurations roll back", async () => {
  const [rod, hook, bait] = stockFishing(
    "merchants-rod",
    "iron-hook",
    "hunters-scent",
  );
  assert.match(
    (
      await followAction(
        await postFishing(`${driftwater}/setup`, {
          rod,
          hook,
          bait,
          revision: 0,
        }),
      )
    ).html,
    /Fishing setup saved/,
  );
  const equipment = await request("/game?view=equipment", {
    headers: { cookie },
  });
  assert.match(equipment.html, /<dt>Rod<\/dt><dd>Merchant&#x27;s Rod<\/dd>/);
  assert.match(equipment.html, /<dt>Hook<\/dt><dd>Iron Hook<\/dd>/);
  assert.doesNotMatch(equipment.html, /<select name="rod"/);
  const before = fishingState();
  assert.match(
    (
      await followAction(
        await postFishing(`${driftwater}/setup`, {
          rod: 0,
          hook: rod,
          bait: 0,
          revision: 1,
        }),
      )
    ).html,
    /fishing request is unavailable/,
  );
  assert.deepEqual(fishingState(), before);
  await postFishing(`${driftwater}/habitat`, {
    habitat: "spectral-sea",
    revision: 1,
  });
  const changed = fishingState();
  assert.match(
    (
      await followAction(
        await postFishing(
          driftwater,
          castForm(2, "spectral-sea", "2000-01-01"),
        ),
      )
    ).html,
    /date, habitat, or setup changed/,
  );
  assert.match(
    (
      await followAction(
        await postFishing(`${driftwater}/setup`, {
          rod: 0,
          hook: 0,
          bait: 0,
          revision: 1,
        }),
      )
    ).html,
    /state changed/,
  );
  assert.deepEqual(fishingState(), changed);
  await postFishing(`${driftwater}/setup`, {
    rod: 0,
    hook: 0,
    bait,
    revision: 2,
  });
  const page = await request(driftwater, { headers: { cookie } });
  assert.match(page.html, /<h2 id="driftwater-habitat">Spectral Sea/);
  assert.match(page.html, /id="driftwater-cast" disabled/);
  assert.match(
    (
      await request("/game/store?view=sell&category=fishing-gear", {
        headers: { cookie },
      })
    ).html,
    /You have nothing available to sell here/,
  );
  assert.equal(ownedItems().length, 3);
});

test("Journal setups require firsthand keys and available bait at submission", async () => {
  const [rod, hook, bait] = stockFishing(
    "simple-fishing-rod",
    "iron-hook",
    "bread-ball",
  );
  sqlite.exec(
    "INSERT INTO fishing_catch_observations VALUES (1, 'murkfin', 'nexaris-spring', 'simple-fishing-rod', 'iron-hook', 'bread-ball', 1, '2026-12-15T17:00:00Z')",
  );
  const journal = "/game/fishing-journal/murkfin";
  const configuration = {
    habitat: spring,
    rod: "simple-fishing-rod",
    hook: "iron-hook",
    bait: "bread-ball",
  };
  assert.match(
    (await request(journal, { headers: { cookie } })).html,
    /Use this setup/,
  );
  const forged = await followAction(
    await postFishing(`${journal}/setup`, {
      revision: 0,
      configuration: JSON.stringify({ ...configuration, bait: null }),
    }),
  );
  assert.match(forged.html, /fishing request is unavailable/);
  assert.equal(fishingState(), undefined);
  const applied = await followAction(
    await postFishing(`${journal}/setup`, {
      revision: 0,
      configuration: JSON.stringify(configuration),
    }),
  );
  assert.match(applied.html, /Fishing setup saved/);
  sqlite.prepare("DELETE FROM inventory WHERE item_id = ?").run(bait);
  const before = fishingState();
  assert.match(
    (
      await followAction(
        await postFishing(`${journal}/setup`, {
          revision: 1,
          configuration: JSON.stringify(configuration),
        }),
      )
    ).html,
    /selected bait is exhausted/,
  );
  assert.deepEqual(fishingState(), before);
  assert.match(
    (await request(driftwater, { headers: { cookie } })).html,
    /Bread Ball · 0 left/,
  );
  await postFishing(`${driftwater}/unbait`, { revision: 1 });
  assert.match(
    (await request(driftwater, { headers: { cookie } })).html,
    /id="driftwater-cast">Cast line/,
  );
  assert.deepEqual(
    ownedItems().map(({ item_id }) => item_id),
    [rod, hook].sort((a, b) => a - b),
  );
});

test("hostile actions render terminal release, victory, defeat and draw without stale controls", async (t) => {
  const [rod, hook] = stockFishing("simple-fishing-rod", "iron-hook");
  await postFishing(`${driftwater}/setup`, { rod, hook, bait: 0, revision: 0 });
  const habitat = "kinetic-reservoir";
  await postFishing(`${driftwater}/habitat`, { habitat, revision: 1 });
  mockFishingDraws(t, 0, 0, 0, 0, 0, 0, 0, 0);
  const combatRoll = t.mock.method(Math, "random", () => 0);
  const terminal = [
    { title: "Released", decision: "release", hp: 0, exp: 0 },
    { title: "Victory over", decision: "engage", hp: 195, exp: 5_000_000 },
    { title: "Defeat against", decision: "engage", hp: 1, exp: 0 },
    {
      title: "Draw against",
      decision: "engage",
      hp: 322,
      exp: Number.MAX_SAFE_INTEGER,
    },
  ];
  for (const [index, { title, decision, hp, exp }] of terminal.entries()) {
    sqlite
      .prepare("UPDATE users SET hp = ?, exp = ? WHERE id = 1")
      .run(hp, exp);
    const revision = index + 3;
    const applied = await followAction(
      await postFishing(driftwater, castForm(revision - 1, habitat)),
    );
    assert.match(applied.html, /Hostile encounter: Grave Steel Serpent/);
    assert.match(applied.html, /value="release"/);
    assert.doesNotMatch(applied.html, /id="driftwater-cast"/);
    assert.match(
      (
        await followAction(
          await postFishing(`${driftwater}/habitat`, {
            habitat,
            revision,
          }),
        )
      ).html,
      /Resolve the pending encounter/,
    );
    const beforeDismissal = fishingState();
    const stillPending = await followAction(
      await postFishing(`${driftwater}/dismiss`),
    );
    assert.match(stillPending.html, /Hostile encounter: Grave Steel Serpent/);
    assert.doesNotMatch(stillPending.html, /Dismiss result/);
    assert.deepEqual(fishingState(), beforeDismissal);
    if (hp === 0) {
      const blocked = await followAction(
        await postFishing(`${driftwater}/encounter`, {
          revision,
          decision: "engage",
        }),
      );
      assert.match(blocked.html, /Recover HP before engaging/);
      assert.match(blocked.html, /value="engage" disabled/);
      const recovery = await post("/game/hospital/revive");
      assert.match(recovery.headers.get("location") ?? "", /revived=/);
      const returned = await request(driftwater, { headers: { cookie } });
      assert.match(returned.html, /Hostile encounter: Grave Steel Serpent/);
      assert.match(returned.html, /id="driftwater-hp"[^>]*value="1"/);
      assert.match(
        returned.html,
        /<button value="engage" name="decision">Engage/,
      );
      assert.deepEqual(fishingState(), beforeDismissal);
    }
    if (title === "Draw against") {
      combatRoll.mock.mockImplementation(() => 0.99);
      sqlite.exec(`UPDATE fishing_observations
        SET encounter = json_set(encounter, '$.enemy.hp', 100000, '$.enemy.speed', 1, '$.enemy.attackPower', 1)
        WHERE status = 'pending'`);
    }
    const result = await enhancedFishing(
      `${driftwater}/encounter`,
      new URLSearchParams({ revision: String(revision), decision }),
    );
    assert.match(result.html, new RegExp(`${title} Grave Steel Serpent`));
    if (title === "Victory over") {
      assert.match(result.html, /Reward: 130 gold, 155 XP/);
      assert.match(result.html, /First-victory bonus: 45 XP · 200 total XP/);
      assert.match(
        result.html,
        /Signature equipment received: Grave Steel Gauntlets/,
      );
    }
    assert.doesNotMatch(result.html, /value="engage"|value="release"/);
    const saved = fishingState();
    const endPlayer = player();
    const replay = await followAction(
      await postFishing(`${driftwater}/encounter`, { revision, decision }),
    );
    assert.match(replay.html, new RegExp(`${title} Grave Steel Serpent`));
    assert.deepEqual(fishingState(), saved);
    assert.deepEqual(player(), endPlayer);
    const observations = sqlite
      .prepare("SELECT * FROM fishing_observations")
      .all();
    const dismissal = await enhancedFishing(
      `${driftwater}/dismiss`,
      new URLSearchParams(),
    );
    assert.match(dismissal.html, /Ready to fish/);
    assert.doesNotMatch(dismissal.html, /Grave Steel Serpent|Battle summary/);
    assert.deepEqual(fishingState(), saved);
    assert.deepEqual(player(), endPlayer);
    assert.deepEqual(
      sqlite.prepare("SELECT * FROM fishing_observations").all(),
      observations,
    );
  }
  assert.equal(
    sqlite.prepare("SELECT count(*) FROM fishing_observations").pluck().get(),
    4,
  );
});

test("full-stack releases, new knowledge, and peaceful sightings render credited rewards", async (t) => {
  const [rod, hook, lure, murkfin] = stockFishing(
    "simple-fishing-rod",
    "iron-hook",
    "amplified-lure",
    "murkfin",
  );
  await postFishing(`${driftwater}/setup`, { rod, hook, bait: 0, revision: 0 });
  sqlite
    .prepare("UPDATE inventory SET quantity = ? WHERE item_id = ?")
    .run(Number.MAX_SAFE_INTEGER, murkfin);
  mockFishingDraws(t, 0, 0.999, 0, 0.999, 0, 0.999, 0, 0.999, 0, 0.01, 0.99);
  const release = await enhancedFishing(driftwater, castForm(1));
  assert.match(release.html, /Released Murkfin/);
  assert.match(release.html, /inventory stack for this creature is full/);
  assert.equal(
    sqlite
      .prepare("SELECT count(*) FROM fishing_catch_observations")
      .pluck()
      .get(),
    0,
  );
  sqlite
    .prepare("UPDATE inventory SET quantity = 1 WHERE item_id = ?")
    .run(murkfin);
  for (let revision = 2; revision < 4; revision++)
    await postFishing(driftwater, castForm(revision));
  const notes = await enhancedFishing(driftwater, castForm(4));
  assert.match(notes.html, /New ecological knowledge is available/);
  assert.doesNotMatch(notes.html, /New Journal Discovery|discovery XP/);
  await postFishing(`${driftwater}/setup`, {
    rod,
    hook,
    bait: lure,
    revision: 5,
  });
  await postFishing(`${driftwater}/habitat`, {
    habitat: "spectral-sea",
    revision: 6,
  });
  const sighting = await followAction(
    await postFishing(driftwater, castForm(7, "spectral-sea")),
  );
  assert.match(sighting.html, /Peaceful sighting: Aether Whale/);
  assert.match(sighting.html, /500 sighting XP/);
  assert.match(sighting.html, /fishing-journal\/aether-whale/);
  assert.doesNotMatch(sighting.html, /value="engage"|value="release"/);
});

test("Desolate Strait stays Scarce at exactly fifteen percent abundance", async () => {
  sqlite
    .prepare(
      "INSERT INTO fishing_abundance VALUES (1, 'desolate-strait', ?, 170)",
    )
    .run(getGameDate());
  const page = await request(driftwater, { headers: { cookie } });
  assert.match(page.html, /Desolate Strait — Scarce/);
  sqlite.exec("UPDATE fishing_abundance SET ordinary_catches = 171");
  assert.match(
    (await request(driftwater, { headers: { cookie } })).html,
    /Desolate Strait — Very scarce/,
  );
});

test("fishing forms from a previous sign-in cannot act on the next character", async (t) => {
  const previous = {
    ...account,
    email: "scope-previous@example.test",
    name: "Scope Previous",
  };
  const previousSession = sessionCookie(await post("/signup", previous, ""));

  const [rod, hook, bait] = stockFishing(
    "simple-fishing-rod",
    "iron-hook",
    "bread-ball",
  );
  sqlite.exec(
    "INSERT INTO fishing_state (user_id, habitat_id, rod_id, hook_id, bait_id, revision) VALUES (1, 'nexaris-spring', 'simple-fishing-rod', 'iron-hook', 'bread-ball', 1)",
  );
  sqlite.exec(
    "INSERT INTO fishing_catch_observations VALUES (1, 'murkfin', 'nexaris-spring', 'simple-fishing-rod', 'iron-hook', 'bread-ball', 1, '2026-12-15T17:00:00Z')",
  );
  const previousId = sqlite
    .prepare("SELECT id FROM users WHERE email = ?")
    .pluck()
    .get(previous.email);
  sqlite
    .prepare(
      "INSERT INTO inventory (user_id, item_id, quantity) SELECT ?, item_id, quantity FROM inventory WHERE user_id = 1",
    )
    .run(previousId);
  sqlite
    .prepare(
      `INSERT INTO fishing_state (user_id, habitat_id, rod_id, hook_id, bait_id, revision)
    SELECT ?, habitat_id, rod_id, hook_id, bait_id, revision FROM fishing_state WHERE user_id = 1`,
    )
    .run(previousId);
  const previousPage = await request(driftwater, {
    headers: { cookie: previousSession },
  });
  assert.match(previousPage.html, /name="revision" value="1"/);
  const previousScope = await getFishingScope(previousSession);
  assert.equal(
    (await post("/logout", {}, previousSession)).headers.get("location"),
    "/",
  );
  const currentSession = sessionCookie(await post("/login", account, ""));
  t.after(() => {
    cookie = currentSession;
  });
  assert.notEqual(await getFishingScope(currentSession), previousScope);

  const before = fishingState();
  const inventoryBefore = ownedItems();
  for (const [route, body] of [
    [driftwater, { habitat: spring, day: getGameDate() }],
    [`${driftwater}/habitat`, { habitat: "spectral-sea" }],
    [`${driftwater}/setup`, { rod: 0, hook, bait }],
    [`${driftwater}/unbait`, {}],
    [`${driftwater}/recover`, {}],
    [`${driftwater}/dismiss`, {}],
    [`${driftwater}/encounter`, { decision: "release" }],
    [
      "/game/fishing-journal/murkfin/setup",
      {
        configuration: JSON.stringify({
          habitat: spring,
          rod: "simple-fishing-rod",
          hook: "iron-hook",
          bait: "bread-ball",
        }),
      },
    ],
  ] as const) {
    const denied = await post(
      route,
      { ...body, revision: 1, fishingScope: previousScope },
      currentSession,
    );
    assert.equal(denied.status, 303);
    assert.match(denied.headers.get("location") ?? "", /session-changed/);
    assert.deepEqual(fishingState(), before);
    assert.deepEqual(ownedItems(), inventoryBefore);
  }
  const currentScope = await getFishingScope(currentSession);
  assert.match(
    (
      await post(
        `${driftwater}/setup`,
        { rod, hook, bait: 0, revision: 1, fishingScope: currentScope },
        currentSession,
      )
    ).headers.get("location") ?? "",
    /feedback=selected/,
  );
});

test("Emporium previews and sells the same spare copies for every sale category", async (t) => {
  const { getEmporiumSalePreview } =
    await import("../src/services/commerce/emporium.js");
  const { db } = await import("../src/db/index.js");
  const { users } = await import("../src/db/schema.js");
  const insert = sqlite.prepare(
    "INSERT INTO items (name, description, type, sell_price) VALUES (?, '', ?, ?)",
  );
  const stock = sqlite.prepare(
    "INSERT INTO inventory (user_id, item_id, quantity) VALUES (?, ?, ?)",
  );
  t.after(() => {
    sqlite.exec(`
      UPDATE users SET equipped_weapon_id = NULL;
      DELETE FROM inventory WHERE item_id IN (SELECT id FROM items WHERE name LIKE 'Sale fixture %');
      DELETE FROM items WHERE name LIKE 'Sale fixture %';
    `);
  });
  const stacks = [
    ["weapon", 7, 3],
    ["armor", 11, 1],
    ["accessory", 13, 1],
    ["fish", 3, 2],
    ["material", 5, 4],
  ] as const;
  const ids = stacks.map(([type, price]) =>
    Number(insert.run(`Sale fixture ${type}`, type, price).lastInsertRowid),
  );
  sqlite
    .prepare("UPDATE users SET equipped_weapon_id = ? WHERE id = 1")
    .run(ids[0]);
  const equipped = db.select().from(users).get()!;

  // Remaining quantities follow the fixture order. One weapon stays equipped.
  for (const [category, payout, remaining] of [
    ["all", 64, [1, 0, 0, 0, 0]],
    ["equipment", 38, [1, 0, 0, 2, 4]],
    ["weapon", 14, [1, 1, 1, 2, 4]],
    ["armor", 11, [3, 0, 1, 2, 4]],
    ["accessory", 13, [3, 1, 0, 2, 4]],
    ["fish", 6, [3, 1, 1, 0, 4]],
    ["materials", 20, [3, 1, 1, 2, 0]],
    ["consumables", 0, [3, 1, 1, 2, 4]],
    ["fishing-gear", 0, [3, 1, 1, 2, 4]],
    ["fishing-bait", 0, [3, 1, 1, 2, 4]],
    ["other", 0, [3, 1, 1, 2, 4]],
  ] as const) {
    sqlite.exec("DELETE FROM inventory; UPDATE users SET gold = 100");
    stacks.forEach(([, , quantity], i) =>
      stock.run(equipped.id, ids[i], quantity),
    );
    const preview = getEmporiumSalePreview(equipped, category);
    assert.equal(preview.sellAllTotal, payout, category);
    assert.equal(preview.hasSellableCopies, payout > 0, category);
    const response = await sellThroughReview(category);
    assert.equal(response.status, payout ? 303 : 200, category);
    if (payout) assert.match(response.headers.get("location")!, /bulk\?order=/);
    else assert.doesNotMatch(response.html, /name="bulk"/);
    assert.equal(player().gold, 100 + payout, category);
    assert.deepEqual(
      ownedItems(),
      remaining.flatMap((quantity, i) =>
        quantity ? [{ item_id: ids[i], quantity }] : [],
      ),
      category,
    );
  }
});

test("a display-only filter cannot authorize a bulk sale", async (t) => {
  const { inventoryCategories } = await import("../src/presentation/items.js");
  const { reviewBulkSale } =
    await import("../src/services/commerce/bulk-sales.js");
  Object.assign(inventoryCategories, { favorites: "Favorites" });
  t.after(() => {
    Reflect.deleteProperty(inventoryCategories, "favorites");
  });
  sqlite.exec(
    "INSERT INTO inventory (user_id, item_id, quantity) VALUES (1, 3, 2)",
  );
  const before = ownedItems();
  assert.equal(
    (await post("/game/store/bulk/review?category=favorites")).status,
    400,
  );
  for (const invalid of [
    "",
    "unknown",
    "constructor",
    "__proto__",
    "favorites",
  ]) {
    assert.equal(
      // @ts-expect-error Exercise runtime validation of untyped input.
      reviewBulkSale({ userId: 1, signIn: "test" }, invalid, ""),
      "invalid",
    );
  }
  assert.deepEqual(ownedItems(), before);
  assert.equal(player().gold, 100);
});

test("Emporium bulk sales use the requested category and reject invalid filters", async () => {
  seedCatalog();
  const [fish, rod] = stockFishing("murkfin", "axe-rod");
  sqlite
    .prepare(
      "INSERT INTO inventory (user_id, item_id, quantity) VALUES (1, ?, 2)",
    )
    .run(firstMaterialId);
  sqlite
    .prepare("UPDATE items SET sell_price = 3 WHERE id = ?")
    .run(firstMaterialId);
  const fishPrice = sqlite
    .prepare<[number], number>("SELECT sell_price FROM items WHERE id = ?")
    .pluck()
    .get(fish)!;
  const get = (category: string) =>
    request(`/game/store?view=sell&category=${category}`, {
      headers: { cookie },
    });
  assert.match(
    (await get("fish")).html,
    new RegExp(`Review sale of all fish for ${fishPrice} gold`),
  );
  assert.match(
    (await get("materials")).html,
    /Review sale of all materials for 6 gold/,
  );
  assert.doesNotMatch((await get("fishing-gear")).html, /sell-all|Axe Rod/);
  const originalInventory = ownedItems();
  for (const category of [
    "unknown",
    "constructor",
    "",
    "fish&category=materials",
    "fish&category=fish",
  ]) {
    assert.equal(
      (await post(`/game/store/bulk/review?category=${category}`)).status,
      400,
    );
  }
  assert.deepEqual(ownedItems(), originalInventory);
  assert.equal(player().gold, 100);
  assert.equal((await sellThroughReview("fish")).status, 303);
  assert.equal(player().gold, 100 + fishPrice);
  assert.deepEqual(
    ownedItems()
      .map(({ item_id }) => item_id)
      .sort(),
    [firstMaterialId, rod].sort(),
  );
  assert.doesNotMatch((await get("fish")).html, /name="bulk"/);
  assert.doesNotMatch((await sellThroughReview("fish")).html, /name="bulk"/);
  await sellThroughReview("materials");
  assert.equal(player().gold, 106 + fishPrice);
  assert.deepEqual(ownedItems(), [{ item_id: rod, quantity: 1 }]);
});

test("Boss discovery, concurrent engagement, rollback and rematch preserve a single character milestone", async (t) => {
  sqlite.exec(`
    INSERT INTO ruins_floor_unlocks VALUES (1, 'floor-2');
    INSERT OR IGNORE INTO items (name, description, type, rarity) VALUES
      ('Architect''s Core', 'Fixture', 'material', 'rare'),
      ('Architect''s Signet', 'Fixture', 'accessory', 'rare');
    UPDATE users SET exp = 5148000, hp = 40 WHERE id = 1;
  `);
  const core = sqlite
    .prepare("SELECT id FROM items WHERE name = ?")
    .pluck()
    .get("Architect's Core");
  const signet = sqlite
    .prepare("SELECT id FROM items WHERE name = ?")
    .pluck()
    .get("Architect's Signet");
  const victories = () =>
    sqlite.prepare("SELECT user_id, boss_id FROM ruins_boss_victories").all();
  const fixtureArrival = () =>
    sqlite.exec(`
    UPDATE users SET ruins_tile = 47,
      ruins_state = json_set(ruins_state, '$.floors[0].enemies', json('[{"enemyId":"containment-architect","tile":48}]'))
      WHERE id = 1;
  `);
  t.mock.method(Math, "random", () => 0.05);
  await enterFloor("floor-2");
  fixtureArrival();
  assert.doesNotMatch(
    (await viewRuins()).html,
    /Containment Architect|>Engage</,
  );
  const invalid = ruinsState();
  await explore("engage");
  assert.deepEqual(ruinsState(), invalid);
  const discovery = await followAction(await explore("move", 48));
  assert.match(discovery.html, /Boss · The Containment Architect/);
  assert.match(discovery.html, /src="\/images\/ruins-boss-encounter\.webp"/);
  assert.doesNotMatch(
    discovery.html,
    /enemy-placeholder\.webp|ruins-containment-architect\.webp/,
  );
  assert.equal(player().hp, 40);
  await explore("move", 47);
  assert.doesNotMatch(
    (await viewRuins()).html,
    /Containment Architect|>Engage</,
  );
  await explore("move", 48);
  sqlite.exec("UPDATE users SET hp = 0 WHERE id = 1");
  const dead = ruinsState();
  await explore("engage");
  assert.deepEqual(ruinsState(), dead);
  sqlite.exec("UPDATE users SET hp = 40 WHERE id = 1");
  sqlite.exec(`
    CREATE TRIGGER fail_boss_award BEFORE INSERT ON inventory
    WHEN NEW.item_id = ${signet}
    BEGIN SELECT RAISE(ABORT, 'injected boss award failure'); END;
  `);
  try {
    const before = ruinsState();
    const balances = player();
    const stock = ownedItems();
    assert.equal((await explore("engage")).status, 500);
    assert.deepEqual(victories(), []);
    assert.deepEqual(ruinsState(), before);
    assert.deepEqual(player(), balances);
    assert.deepEqual(ownedItems(), stock);
  } finally {
    sqlite.exec("DROP TRIGGER fail_boss_award");
  }

  const revision = ruinsState().ruins_revision;
  await Promise.all([
    explore("engage", 0, revision),
    explore("engage", 49, revision),
  ]);
  assert.equal(ruinsState().ruins_revision, revision + 1);
  assert.equal(expeditionStats().enemiesDefeated, 1);
  assert.equal(expeditionStats().xpGained, 150);
  assert.deepEqual(victories(), [
    { user_id: 1, boss_id: "containment-architect" },
  ]);
  assert.equal(
    ownedItems().find(({ item_id }) => item_id === core)?.quantity,
    1,
  );
  const report = await viewRuins();
  assert.match(
    report.html,
    /src="\/images\/ruins-containment-architect\.webp"/,
  );
  assert.doesNotMatch((await viewRuins()).html, />Engage</);
  await explore("engage");
  assert.equal(ruinsState().ruins_revision, revision + 1);
  await explore("recall");
  assert.deepEqual(expeditionSummary().specialVictories, [
    "The Containment Architect",
  ]);
  assert.match(
    (await request("/game/ruins/summary", { headers: { cookie } })).html,
    /Special encounters defeated/,
  );

  await enterFloor("floor-2");
  assert.ok(
    savedRuinsMap()!.floors[0].enemies.some(
      ({ tile, enemyId }) => tile === 48 && enemyId === "containment-architect",
    ),
  );
  fixtureArrival();
  sqlite
    .prepare(
      "UPDATE inventory SET quantity = ? WHERE user_id = 1 AND item_id = ?",
    )
    .run(Number.MAX_SAFE_INTEGER, core);
  await explore("move", 48);
  await explore("engage");
  assert.equal(expeditionStats().xpGained, 150);
  assert.equal(
    expeditionStats().itemsAcquired.some(
      ({ id }: { id: number }) => id === core,
    ),
    false,
  );
  assert.equal(
    ownedItems().find(({ item_id }) => item_id === core)?.quantity,
    Number.MAX_SAFE_INTEGER,
  );
  assert.equal(savedRuinsMap()!.floors[0].enemies.length, 0);
  assert.equal(victories().length, 1);
});

test("Rare and elite encounters remain optional and award loot after healing on their square", async (t) => {
  seedCatalog();
  sqlite.exec(`
    INSERT INTO ruins_floor_unlocks VALUES (1, 'floor-2');
    INSERT INTO inventory (user_id, item_id, quantity) VALUES (1, 1, 1);
    UPDATE users SET exp = 5148000, hp = 40 WHERE id = 1;
  `);
  t.mock.method(Math, "random", () => 0);
  await enterFloor("floor-2");
  sqlite.exec(`
    UPDATE users SET ruins_state = json_set(ruins_state, '$.floors[0].enemies',
      json('[{"enemyId":"phasebound-wraith","tile":2},{"enemyId":"ferrite-overseer","tile":9}]'))
      WHERE id = 1;
  `);
  await explore("move", 1);
  assert.doesNotMatch(
    (await viewRuins()).html,
    /Phasebound Wraith|Ferrite Overseer|ruins-(?:rare|elite)-encounter\.webp/,
  );
  assert.match(
    (await followAction(await explore("move", 2))).html,
    /src="\/images\/ruins-rare-encounter\.webp"[\s\S]*Rare · Phasebound Wraith/,
  );
  assert.equal(player().hp, 40);
  const revision = ruinsState().ruins_revision;
  await post("/game/inventory/use", { itemId: 1 });
  assert.equal(ruinsState().ruins_revision, revision);
  assert.equal(player().hp, 50);
  const rare = await followAction(await explore("engage"));
  assert.match(rare.html, /Phaseglass Shard ×1/);
  assert.doesNotMatch(rare.html, />Engage</);
  assert.match(
    (await followAction(await explore("move", 9))).html,
    /src="\/images\/ruins-elite-encounter\.webp"[\s\S]*Elite · Ferrite Overseer/,
  );
  await explore("move", 2);
  assert.doesNotMatch((await viewRuins()).html, /Ferrite Overseer/);
  await explore("move", 9);
  assert.match(
    (await followAction(await explore("engage"))).html,
    /Overseer&#x27;s Ferrite ×1/,
  );
  assert.deepEqual(expeditionStats().specialVictories, [
    "Phasebound Wraith",
    "Ferrite Overseer",
  ]);
  assert.equal(
    sqlite.prepare("SELECT COUNT(*) FROM ruins_boss_victories").pluck().get(),
    0,
  );
});

test("The Architect's Signet grants two Speed when equipped and requires level 10", async () => {
  seedCatalog();
  const itemId = sqlite
    .prepare("SELECT id FROM items WHERE name = ?")
    .pluck()
    .get("Architect's Signet");
  sqlite
    .prepare(
      "INSERT INTO inventory (user_id, item_id, quantity) VALUES (1, ?, 1)",
    )
    .run(itemId);
  await post("/game/inventory/equip", { itemId });
  const read = () =>
    sqlite
      .prepare("SELECT equipped_accessory_id FROM users WHERE id = 1")
      .pluck()
      .get();
  assert.equal(read(), null);
  sqlite.exec(
    "UPDATE users SET exp = 6300, character_class = 'caster' WHERE id = 1",
  );
  await post("/game/inventory/equip", { itemId });
  assert.equal(read(), itemId);
  const quarters = await request("/game?view=equipment", {
    headers: { cookie },
  });
  assert.match(quarters.html, /\+2 Speed/);
  const dominion = await request("/game/arena", { headers: { cookie } });
  assert.match(dominion.html, /<dt>Speed<\/dt><dd>7<\/dd>/);
});

test("the Shovel is a permanent Emporium purchase and minerals are buyback only", async () => {
  seedCatalog();
  const playerId = sqlite
    .prepare<[string], number>("SELECT id FROM users WHERE email = ?")
    .pluck()
    .get(account.email)!;
  const lookup = sqlite
    .prepare<[string], number>("SELECT id FROM items WHERE name = ?")
    .pluck();
  const shovelId = lookup.get("Shovel")!;
  const copperId = lookup.get("Copper Ore")!;
  const buy = (itemId: number, quantity: number) =>
    buyThroughReview("/game/store?category=other", {
      items: { [`item-${itemId}`]: quantity },
    });
  assert.match((await buy(shovelId, 2)).html, /Check the items and quantities/);
  assert.match(
    (await buy(copperId, 1)).headers.get("location")!,
    /err=invalid/,
  );
  const purchases = await Promise.all([buy(shovelId, 1), buy(shovelId, 1)]);
  assert.equal(
    purchases.filter((result) =>
      /order=[a-f0-9]{32}/.test(result.headers.get("location")!),
    ).length,
    1,
  );
  assert.equal(
    purchases.filter((result) =>
      /err=owned/.test(result.headers.get("location")!),
    ).length,
    1,
  );
  assert.equal(player().gold, 70);
  const store = await request("/game/store?category=other", {
    headers: { cookie },
  });
  assert.match(
    (
      await followAction(
        await post("/game/inventory/protect", { itemId: shovelId }),
      )
    ).html,
    /Choose an owned item/,
  );
  assert.match(store.html, /Shovel[\s\S]*>Owned<\/strong>/);
  assert.equal(
    (
      await manualThroughReview("/game/store/sell", {
        items: { [`item-${shovelId}`]: 1 },
      })
    ).status,
    409,
  );
  sqlite
    .prepare(
      "INSERT INTO inventory (user_id, item_id, quantity) VALUES (?, ?, 2)",
    )
    .run(playerId, copperId);
  await sellThroughReview();
  assert.equal(player().gold, 76);
  assert.deepEqual(ownedItems(), [{ item_id: shovelId, quantity: 1 }]);
});

test("mining validates the current visit and saves the full grant and depletion together", async () => {
  seedCatalog();
  const playerId = sqlite
    .prepare<[string], number>("SELECT id FROM users WHERE email = ?")
    .pluck()
    .get(account.email)!;
  const lookup = sqlite
    .prepare<[string], number>("SELECT id FROM items WHERE name = ?")
    .pluck();
  const shovelId = lookup.get("Shovel")!;
  const copperId = lookup.get("Copper Ore")!;
  const setQuantity = sqlite.prepare(`
    INSERT INTO inventory (user_id, item_id, quantity) VALUES (?, ?, ?)
    ON CONFLICT (user_id, item_id) DO UPDATE SET quantity = excluded.quantity
  `);
  assert.match(
    (await followAction(await explore("mine"))).html,
    /Enter The Ruins to begin/,
  );
  setQuantity.run(playerId, copperId, 1);
  assert.match(
    (await post("/game/inventory/protect", { itemId: copperId })).headers.get(
      "location",
    ) ?? "",
    /protection=success/,
  );
  await explore("enter");
  const place = sqlite.prepare(`
    UPDATE users SET ruins_state = json_set(ruins_state, '$.floors[0].enemies', json('[]'),
      '$.floors[0].discoveries', json(?)) WHERE id = ?
  `);
  place.run(
    JSON.stringify([{ id: "copper-deposit", tile: 1, claimed: false }]),
    playerId,
  );
  assert.doesNotMatch((await viewRuins()).html, /Copper Ore|Mine deposit/);
  assert.match(
    (await followAction(await explore("mine", 1))).html,
    /no mineral deposit here/,
  );
  await explore("move", 1);
  const before = ruinsState();
  assert.match(
    (await viewRuins()).html,
    /Copper Ore deposit[\s\S]*A Shovel is required/,
  );
  assert.match(
    (await followAction(await explore("mine"))).html,
    /A Shovel is required/,
  );
  assert.deepEqual(ruinsState(), before);
  assert.deepEqual(ownedItems(), [
    { item_id: 4, quantity: 1 },
    { item_id: copperId, quantity: 1 },
  ]);

  setQuantity.run(playerId, shovelId, 1);
  sqlite.exec("UPDATE users SET hp = 0");
  assert.match(
    (await followAction(await explore("mine"))).html,
    /Recover HP before mining/,
  );
  sqlite.exec("UPDATE users SET hp = 25");
  sqlite
    .prepare("UPDATE items SET name = 'Unavailable Ore' WHERE id = ?")
    .run(copperId);
  try {
    assert.match(
      (await followAction(await explore("mine"))).html,
      /currently unavailable/,
    );
    assert.deepEqual(ruinsState(), before);
  } finally {
    sqlite
      .prepare("UPDATE items SET name = 'Copper Ore' WHERE id = ?")
      .run(copperId);
  }

  setQuantity.run(playerId, copperId, Number.MAX_SAFE_INTEGER - 1);
  assert.match(
    (await followAction(await explore("mine"))).html,
    /cannot carry any more/,
  );
  assert.deepEqual(ruinsState(), before);
  assert.equal(
    ownedItems().find(({ item_id }) => item_id === copperId)?.quantity,
    Number.MAX_SAFE_INTEGER - 1,
  );

  setQuantity.run(playerId, copperId, 1);
  const beforeGrant = ownedItems();
  const balances = player();
  for (const failure of [
    "RAISE(ABORT, 'mining write failed')",
    "RAISE(IGNORE)",
  ]) {
    sqlite.exec(`CREATE TRIGGER fail_mine BEFORE UPDATE OF ruins_revision ON users
      BEGIN SELECT ${failure}; END`);
    try {
      assert.equal((await explore("mine")).status, 500);
      assert.deepEqual(ruinsState(), before);
      assert.deepEqual(ownedItems(), beforeGrant);
    } finally {
      sqlite.exec("DROP TRIGGER fail_mine");
    }
  }

  const requests = await Promise.all([
    post(ruinsPage + "/action", {
      action: "mine",
      revision: before.ruins_revision,
      item: "Resonant Quartz",
      quantity: 99,
      floorId: "floor-2",
    }),
    explore("mine", undefined, before.ruins_revision),
  ]);
  const results = await Promise.all(requests.map(followAction));
  assert.equal(
    results.filter(({ html }) => /You recover 2 × Copper Ore/.test(html))
      .length,
    1,
  );
  assert.equal(
    results.filter(({ html }) => /expedition has moved on/.test(html)).length,
    1,
  );
  for (const { html } of results) {
    assert.equal(
      /<strong>Discovery\.<\/strong>/.test(html),
      html.includes("You recover 2 × Copper Ore"),
    );
  }
  assert.equal(ruinsState().ruins_revision, before.ruins_revision + 1);
  assert.equal(
    ownedItems().find(({ item_id }) => item_id === copperId)?.quantity,
    3,
  );
  assert.equal(
    ownedItems().find(({ item_id }) => item_id === shovelId)?.quantity,
    1,
  );
  assert.equal(expeditionStats().discoveriesMade, 1);
  assert.equal(player().hp, balances.hp);
  assert.equal(player().gold, balances.gold);
  assert.equal(ruinsState().exp, before.exp);
  assert.equal(
    sqlite
      .prepare(
        "SELECT protected FROM inventory WHERE user_id = ? AND item_id = ?",
      )
      .pluck()
      .get(playerId, copperId),
    1,
  );
  const depleted = ruinsState();
  assert.match(
    (await followAction(await explore("mine"))).html,
    /already been excavated/,
  );
  assert.deepEqual(ruinsState(), depleted);

  await explore("move", 2);
  await explore("descend");
  assert.match(
    (await followAction(await explore("mine", 1))).html,
    /no mineral deposit here/,
  );
  await explore("ascend");
  await explore("move", 1);
  await post("/logout");
  const login = await post("/login", account, "");
  cookie = sessionCookie(login);
  assert.match((await viewRuins()).html, /already been excavated/);
  await explore("recall");
  assert.deepEqual(
    expeditionSummary().itemsAcquired.map(
      ({ name, quantity }: RuinsSummaryItem) => [name, quantity],
    ),
    [["Copper Ore", 2]],
  );
  await explore("enter");
  assert.equal(savedRuinsMap()!.floors[0].definitionVersion, 2);
  assert.equal(
    placedCaches()!.filter(
      ({ id, claimed }) => id.endsWith("-deposit") && !claimed,
    ).length,
    2,
  );
});

test("an active Floor 1 v1 visit keeps its discoveries when first descending to Floor 2 v5", async () => {
  await reachScavenger();
  const state = savedRuinsMap()!;
  const original = state.floors[0];
  original.definitionVersion = 1;
  assert.ok(
    original.discoveries.some(
      ({ id, claimed }) => id === "gold-cache" && claimed,
    ),
  );
  sqlite.prepare("UPDATE users SET ruins_state = ?").run(JSON.stringify(state));

  await explore("descend");
  const mixed = savedRuinsMap()!;
  assert.deepEqual(mixed.floors[0], original);
  assert.equal(mixed.floors[1].definitionVersion, 5);
  assert.deepEqual(
    mixed.floors[1].discoveries.map(({ id }) => id),
    ["cobalt-deposit", "quartz-deposit"],
  );
  await explore("ascend");
  assert.deepEqual(savedRuinsMap()!.floors[0], original);
  assert.doesNotMatch((await viewRuins()).html, /Mine deposit/);
});

test("protection migration preserves legacy stacks and character state", () => {
  const { migrationsFolder, legacyFolder } = copyLegacyMigrations(
    "0029_inventory_protection",
  );
  const legacy = new Database(":memory:");
  try {
    const database = drizzle(legacy);
    migrate(database, { migrationsFolder: legacyFolder });
    legacy.exec(`
      PRAGMA foreign_keys = ON;
      INSERT INTO items (id, name, description, type) VALUES (1, 'Sword +1', 'Fixture', 'weapon');
      INSERT INTO users (id, name, email, password_hash, equipped_weapon_id, ruins_tile)
        VALUES (1, 'Legacy Explorer', 'explorer@example.test', 'fixture', 1, 9);
      INSERT INTO inventory (id, user_id, item_id, quantity) VALUES (42, 1, 1, 3);
      INSERT INTO fishing_state (user_id) VALUES (1);
    `);
    const character = legacy.prepare("SELECT * FROM users").get();
    const fishing = legacy.prepare("SELECT * FROM fishing_state").get();
    migrate(database, { migrationsFolder });
    assert.deepEqual(legacy.prepare("SELECT * FROM inventory").all(), [
      { id: 42, user_id: 1, item_id: 1, quantity: 3, protected: 0 },
    ]);
    assert.deepEqual(legacy.prepare("SELECT * FROM users").get(), character);
    assert.deepEqual(
      legacy.prepare("SELECT * FROM fishing_state").get(),
      fishing,
    );
    assert.equal(legacy.prepare("PRAGMA foreign_key_check").all().length, 0);
    assert.throws(
      () =>
        legacy.exec("INSERT INTO inventory (user_id, item_id) VALUES (1, 1)"),
      /UNIQUE constraint/,
    );
    assert.throws(
      () =>
        legacy.exec("INSERT INTO inventory (user_id, item_id) VALUES (1, 999)"),
      /FOREIGN KEY constraint/,
    );
  } finally {
    legacy.close();
  }
});

test("Quarters protection is owned, explicit, idempotent and preserved by purchases and equipment changes", async (t) => {
  sqlite.exec(`
    INSERT INTO users (id, name, email, password_hash)
      VALUES (99, 'Other Owner', 'other-owner@example.test', 'fixture');
    UPDATE users SET gold = 1000 WHERE id = 1;
    INSERT INTO inventory (user_id, item_id, quantity)
      VALUES (1, 1, 1), (1, 2, 1), (99, 3, 1);
  `);
  t.after(() => sqlite.exec("DELETE FROM users WHERE id = 99"));
  const readStacks = () =>
    sqlite.prepare("SELECT * FROM inventory ORDER BY id").all();
  await post("/game/inventory/equip", { itemId: 2 });
  const before = readStacks();
  const beforePlayer = player();
  const protect = "/game/inventory/protect";
  assert.equal(
    (await post(protect, { itemId: 2 }, "")).headers.get("location"),
    "/",
  );
  assert.equal((await request(protect, { headers: { cookie } })).status, 404);
  for (const itemId of [
    undefined,
    "2.5",
    -1,
    0,
    [2],
    Number.MAX_SAFE_INTEGER + 1,
  ]) {
    assert.match(
      (await followAction(await post(protect, { itemId }))).html,
      /Invalid item/,
    );
  }
  for (const itemId of [1, 3, 99999]) {
    assert.match(
      (await followAction(await post(protect, { itemId }))).html,
      /Choose an owned item/,
    );
  }
  assert.deepEqual(readStacks(), before);
  setGuardVisit();
  assert.match(
    (await post(protect, { itemId: 2 })).headers.get("location") ?? "",
    /^\/game\/ruins/,
  );
  assert.deepEqual(readStacks(), before);
  sqlite.exec(
    "UPDATE users SET ruins_tile = NULL, ruins_state = NULL WHERE id = 1",
  );
  const context = "?view=equipment&category=weapon&eligible=1&page=2";
  for (let i = 0; i < 2; i++) {
    const result = await post(protect + context, { itemId: 2 });
    const location = new URL(result.headers.get("location")!, baseUrl);
    for (const [key, value] of new URLSearchParams(context)) {
      assert.equal(location.searchParams.get(key), value);
    }
    assert.equal(location.hash, "#inventory-result");
    const { html } = await followAction(result);
    assert.match(html, /Sword \+1 is now protected from sales/);
    assert.match(html, /Unprotect Sword \+1/);
  }
  assert.deepEqual(player(), beforePlayer);
  assert.deepEqual(
    readStacks(),
    before.map((stack) => {
      const row = stack as { user_id: number; item_id: number };
      return {
        ...row,
        ...(row.user_id === 1 && row.item_id === 2 ? { protected: 1 } : {}),
      };
    }),
  );
  await buyThroughReview("/game/store", { items: { "item-2": 1 } });
  await post("/game/inventory/unequip", { itemId: 2 });
  const stack = () =>
    sqlite
      .prepare(
        "SELECT quantity, protected FROM inventory WHERE user_id = 1 AND item_id = 2",
      )
      .get();
  assert.deepEqual(stack(), { quantity: 2, protected: 1 });
  for (let i = 0; i < 2; i++) {
    const { html } = await followAction(
      await post("/game/inventory/unprotect", { itemId: 2 }),
    );
    assert.match(html, /Sword \+1 is no longer protected from sales/);
  }
  assert.deepEqual(stack(), { quantity: 2, protected: 0 });
  await manualThroughReview("/game/store/sell", { items: { "item-2": 2 } });
  assert.equal(stack(), undefined);
  await buyThroughReview("/game/store", { items: { "item-2": 1 } });
  assert.deepEqual(stack(), { quantity: 1, protected: 0 });
});

test("Emporium rechecks protected stacks for atomic manual sales and current bulk payouts", async () => {
  seedCatalog();
  const materialId = sqlite
    .prepare<[string], number>("SELECT id FROM items WHERE name = ?")
    .pluck();
  const copper = materialId.get("Copper Ore")!;
  const ferrite = materialId.get("Ferrite Ore")!;
  const add = sqlite.prepare(
    "INSERT INTO inventory (user_id, item_id, quantity) VALUES (1, ?, ?)",
  );
  add.run(2, 2);
  add.run(3, 3);
  add.run(copper, 10);
  add.run(ferrite, 4);
  const price = (id: number) =>
    sqlite
      .prepare<[number], number>("SELECT sell_price FROM items WHERE id = ?")
      .pluck()
      .get(id)!;
  const view = async (category: string) =>
    (
      await request(`/game/store?view=sell&category=${category}`, {
        headers: { cookie },
      })
    ).html;
  await post("/game/inventory/equip", { itemId: 2 });
  assert.match(
    await view("materials"),
    new RegExp(
      `Review sale of all materials for ${10 * price(copper) + 4 * price(ferrite)} gold`,
    ),
  );
  for (const itemId of [copper, 2])
    await post("/game/inventory/protect", { itemId });
  const inventoryBefore = sqlite.prepare("SELECT * FROM inventory").all();
  const gold = player().gold;
  const selected = { items: { "item-3": 1, [`item-${copper}`]: 1 } };
  assert.equal(
    (await manualThroughReview("/game/store/sell", { items: { "item-2": 1 } }))
      .status,
    409,
  );
  const protectedSale = await manualThroughReview("/game/store/sell", selected);
  assert.equal(protectedSale.status, 409);
  assert.match(
    protectedSale.html,
    /<a href="\/game\?view=inventory#inventory-heading">Open The Quarters inventory<\/a>/,
  );
  assert.match(
    (await manualThroughReview("/game/store/sell?view=sell", selected)).html,
    /unprotect it in The Quarters/,
  );
  assert.deepEqual(
    sqlite.prepare("SELECT * FROM inventory").all(),
    inventoryBefore,
  );
  assert.equal(player().gold, gold);
  assert.doesNotMatch(
    await view("weapon"),
    /Review sale of all weapons|Quantity of Sword/,
  );
  assert.doesNotMatch((await sellThroughReview("weapon")).html, /name="bulk"/);
  assert.match(
    await view("materials"),
    new RegExp(`Review sale of all materials for ${4 * price(ferrite)} gold`),
  );
  await sellThroughReview("materials");
  assert.equal(player().gold, gold + 4 * price(ferrite));
  await sellThroughReview();
  assert.equal(player().gold, gold + 4 * price(ferrite) + 3 * price(3));
  assert.deepEqual(
    sqlite
      .prepare(
        "SELECT item_id, quantity, protected FROM inventory ORDER BY item_id",
      )
      .all(),
    [
      { item_id: 2, quantity: 2, protected: 1 },
      { item_id: copper, quantity: 10, protected: 1 },
    ],
  );
  await post("/game/inventory/unprotect", { itemId: 2 });
  assert.equal(
    (await manualThroughReview("/game/store/sell", { items: { "item-2": 2 } }))
      .status,
    409,
  );
  await sellThroughReview();
  assert.equal(
    sqlite
      .prepare("SELECT quantity FROM inventory WHERE item_id = 2")
      .pluck()
      .get(),
    1,
  );
});

test("one concurrent request wins when protection races a sale of the entire stack", async () => {
  sqlite.exec(
    "INSERT INTO inventory (user_id, item_id, quantity) VALUES (1, 3, 1)",
  );
  const gold = player().gold;
  const [protection, sale] = await Promise.all([
    post("/game/inventory/protect", { itemId: 3 }),
    manualThroughReview("/game/store/sell", { items: { "item-3": 1 } }),
  ]);
  const location = protection.headers.get("location") ?? "";
  if (
    sale.status === 303 &&
    /Sale complete/.test((await followAction(sale)).html)
  ) {
    assert.match(location, /protection=error/);
    assert.equal(player().gold, gold + 1);
    assert.equal(sqlite.prepare("SELECT * FROM inventory").get(), undefined);
  } else {
    if (sale.status === 303)
      assert.match((await followAction(sale)).html, /protected item/);
    else assert.equal(sale.status, 409);
    assert.match(location, /protection=success/);
    assert.equal(player().gold, gold);
    assert.equal(
      sqlite.prepare("SELECT protected FROM inventory").pluck().get(),
      1,
    );
  }
});

test("multi-stat equipment flows through Quarters, Emporium, healing and shared combat", async () => {
  const get = (url: string) => request(url, { headers: { cookie } });
  const { db } = await import("../src/db/index.js");
  const { users, items } = await import("../src/db/schema.js");
  const { calculateEquipmentLoadout } =
    await import("../src/services/inventory/equipment-stats.js");
  const { getEffectiveLoadout } =
    await import("../src/services/inventory/equipment.js");
  const { resolvePlayerBattle } =
    await import("../src/services/combat/player-battle.js");
  const { simulateBattle } = await import("../src/services/combat/battle.js");
  const { getClassPassive } =
    await import("../src/services/character/class-passives.js");
  const { sword, band, swordModifiers } = insertMultiStatGear(sqlite);
  try {
    sqlite.exec(`
      INSERT INTO inventory (user_id, item_id, quantity, protected)
        SELECT users.id, items.id, 3, 1 FROM users CROSS JOIN items
        WHERE items.name IN ('Test Multi Sword', 'Test Multi Band', 'Sword +1', 'Lesser Potion');
      UPDATE users SET character_class = 'melee';
    `);
    const current = () =>
      getEffectiveLoadout(db.select().from(users).get()!, db);
    assert.deepEqual(current(), calculateEquipmentLoadout(0, [], "melee"));
    sqlite.exec("UPDATE users SET exp = 210, hp = 5");
    for (const url of [
      "/game?view=inventory&category=weapon",
      "/game/store?category=weapon",
    ]) {
      const { html } = await get(url);
      for (const label of [/\+4 Attack Power/, /\+3 Defense/, /\+2 Speed/]) {
        assert.match(html, label);
      }
    }
    const pieces = db
      .select()
      .from(items)
      .where(inArray(items.id, [sword, band]))
      .all();
    const expectedLoadout = calculateEquipmentLoadout(210, pieces, "melee");
    await post("/game/inventory/equip", { itemId: sword });
    await post("/game/inventory/equip", { itemId: band });
    assert.deepEqual(current(), expectedLoadout);
    const expectedStats = { attackPower: 16, defense: 3, speed: 7, maxHp: 36 };
    assert.deepEqual(current().stats, expectedStats);
    assert.deepEqual(current().aptitudeGear, {
      ranks: { luck: 0, dexterity: 0, endurance: 4 },
      direct: { luck: 0, dexterity: 300, endurance: 800 },
    });
    assert.match(
      (await get("/game?view=equipment")).html,
      /\+5 Max HP[\s\S]*\+4 Endurance[\s\S]*\+3% Critical Chance[\s\S]*\+8% Potion Healing/,
    );
    assert.match(
      (await get("/game")).html,
      /Speed<\/dt>\s*<dd>7<span class="character-stat-breakdown">\(5[\s\S]*?\+ 2/,
    );

    await post("/game/inventory/use", { itemId: 1 });
    assert.equal(player().hp, 17);
    const equipped = db.select().from(users).get()!;
    const enemy = {
      name: "Fixture",
      hp: 45,
      attackPower: 12,
      defense: 3,
      speed: 6,
    };
    for (const roll of [0.07, 0.53, 0.8]) {
      const result = resolvePlayerBattle(
        equipped,
        enemy,
        { xp: 0, gold: 0 },
        db,
        { random: () => roll },
      );
      assert.deepEqual(result.battle, {
        ...simulateBattle(
          {
            name: "Test-Adventurer",
            hp: equipped.hp,
            attackPower: 16,
            defense: 3,
            speed: 7,
            criticalChanceBonus: 0.03,
            passive: getClassPassive("melee"),
          },
          enemy,
          0,
          { random: () => roll },
        ),
        xpEarned: 0,
      });
    }

    await post("/game/hospital");
    assert.equal(player().hp, 36);
    const stack = () =>
      sqlite.prepare("SELECT * FROM inventory WHERE item_id = ?").get(sword);
    const owned = stack();
    await post("/game/inventory/equip", { itemId: gearId("Sword +1") });
    assert.deepEqual(current().stats, {
      attackPower: 13,
      defense: 0,
      speed: 5,
      maxHp: 36,
    });
    assert.match((await get("/game")).html, /Speed<\/dt>\s*<dd>5<\/dd>/);
    await post("/game/inventory/unequip", { itemId: band });
    assert.equal(player().hp, 31);
    assert.equal(current().aptitudeGear.ranks.endurance, 0);
    seedCatalog();
    assert.deepEqual(stack(), owned);
    assert.equal(gearId("Test Multi Sword"), sword);
    assert.equal(
      sqlite
        .prepare("SELECT equipment_modifiers FROM items WHERE id = ?")
        .pluck()
        .get(sword),
      swordModifiers,
    );
  } finally {
    sqlite.exec(
      "DELETE FROM items WHERE name IN ('Test Multi Sword', 'Test Multi Band')",
    );
  }
});

test("multi-stat migration preserves protected loadouts, fishing state, and active saves", () => {
  const { migrationsFolder, legacyFolder } = copyLegacyMigrations(
    "0030_equipment_modifiers",
  );
  const legacy = new Database(":memory:");
  try {
    legacy.pragma("foreign_keys = ON");
    const database = drizzle(legacy);
    migrate(database, { migrationsFolder: legacyFolder });
    legacy.exec(`
      INSERT INTO items (id, name, description, type, effect, effect_value)
        VALUES (33, 'Legacy Sword', 'Fixture', 'weapon', 'attack_power', 4);
      INSERT INTO users (id, name, email, password_hash, equipped_weapon_id, ruins_tile, ruins_revision)
        VALUES (1, 'Legacy Explorer', 'explorer@example.test', 'fixture', 33, 9, 42);
      INSERT INTO inventory (id, user_id, item_id, quantity, protected)
        VALUES (42, 1, 33, 3, 1);
      INSERT INTO fishing_state (user_id, rod_id, hook_id)
        VALUES (1, 'reed-rod', 'iron-hook');
    `);
    const saved = ["users", "inventory", "fishing_state"].map((table) =>
      legacy.prepare(`SELECT * FROM ${table}`).all(),
    );
    const previousItem = legacy.prepare("SELECT * FROM items").get();
    migrate(database, { migrationsFolder });
    assert.deepEqual(
      ["users", "inventory", "fishing_state"].map((table) =>
        legacy.prepare(`SELECT * FROM ${table}`).all(),
      ),
      saved,
    );
    assert.deepEqual(legacy.prepare("SELECT * FROM items").get(), {
      ...(previousItem as object),
      equipment_modifiers: null,
    });
    assert.deepEqual(legacy.prepare("PRAGMA foreign_key_check").all(), []);
  } finally {
    legacy.close();
  }
});

// Keep JSON as stored text. Even parsing and reserializing a rejected visit is a change.
function rawExpeditionRows() {
  return [
    sqlite.prepare("SELECT * FROM users WHERE id = 1").get(),
    sqlite
      .prepare("SELECT * FROM inventory WHERE user_id = 1 ORDER BY id")
      .all(),
    sqlite
      .prepare(
        "SELECT * FROM ruins_floor_unlocks WHERE user_id = 1 ORDER BY floor_id",
      )
      .all(),
    sqlite
      .prepare(
        "SELECT * FROM ruins_boss_victories WHERE user_id = 1 ORDER BY boss_id",
      )
      .all(),
  ];
}

function assertRecovery(
  response: Awaited<ReturnType<typeof request>>,
  status = 409,
) {
  assert.equal(response.status, status);
  assert.match(
    response.html,
    /<title>Your expedition cannot be opened \| Drevan<\/title>/,
  );
  assert.match(response.html, /<h1[^>]*data-result-focus/);
  assert.match(
    response.html,
    /saved expedition unchanged.*contact the maintainer/,
  );
  assert.match(response.html, /<form action="\/logout" method="POST">/);
  assert.doesNotMatch(
    response.html,
    /(?:href|action)="\/game|definitionVersion|SyntaxError|ruins_state/,
  );
}

for (const [fault, mutation] of [
  [
    "an incomplete visit with a recorded bonus",
    () => {
      const state = savedRuinsMap()!;
      const visit = state.floors[0];
      const floor = getSavedRuinsFloor(visit.floorId, visit.definitionVersion)!;
      visit.explored = [...floor.walkable];
      visit.enemies = [];
      visit.discoveries = [];
      visit.completed = false;
      visit.clearBonus = { gold: 50, xp: 60 };
      sqlite
        .prepare("UPDATE users SET gold = 145, ruins_state = ? WHERE id = 1")
        .run(JSON.stringify(state));
    },
  ],
  [
    "missing version",
    "ruins_state = json_remove(ruins_state,'$.floors[0].definitionVersion')",
  ],
  [
    "unknown version",
    "ruins_state = json_set(ruins_state,'$.floors[0].definitionVersion',999)",
  ],
  ["malformed JSON", "ruins_state = '{'"],
  ["invalid counters", "ruins_stats = '{'"],
  ["missing position", "ruins_tile = NULL"],
  ["missing visit", "ruins_state = NULL"],
  ["invalid position", "ruins_tile = 49"],
  [
    "duplicate visit",
    "ruins_state = json_insert(ruins_state,'$.floors[#]',json_extract(ruins_state,'$.floors[0]'))",
  ],
] as const)
  test("expedition recovery preserves " + fault, async (t) => {
    await explore("enter");
    assert.equal(ruinsState().ruins_revision, 1);
    assert.equal(ruinsState().ruins_tile, 0);
    assert.equal((await viewRuins()).status, 200);
    sqlite.exec(`INSERT INTO inventory(user_id,item_id,quantity) VALUES(1,1,1),(1,2,1),(1,5,1);
    INSERT INTO ruins_floor_unlocks VALUES(1,'floor-2');
    INSERT INTO ruins_boss_victories VALUES(1,'containment-architect');
    UPDATE users SET hp=1,equipped_weapon_id=2,ruins_summary='{"outcome":"exit"}' WHERE id=1`);
    if (typeof mutation === "string") {
      sqlite.exec(`UPDATE users SET ${mutation} WHERE id=1`);
    } else {
      mutation();
    }
    const before = rawExpeditionRows();
    const random = t.mock.method(Math, "random", () => 0);
    for (const route of [
      ruinsPage,
      ruinsPage + "/summary",
      "/game",
      "/game/store",
      "/missing",
    ]) {
      assertRecovery(
        await request(route, { headers: { cookie } }),
        route === "/missing" ? 404 : 409,
      );
      assert.deepEqual(rawExpeditionRows(), before);
    }
    const { actInRuins } = await import("../src/services/ruins/ruins.js");
    const { useInventoryItem } =
      await import("../src/services/inventory/inventory.js");
    for (const kind of [
      "enter",
      "exit",
      "recall",
      "move",
      "ascend",
      "descend",
      "engage",
      "mine",
      "interact",
    ] as const) {
      for (const revision of [0, 1, 1]) {
        assertRecovery(await explore(kind, 1, revision));
        assert.deepEqual(rawExpeditionRows(), before);
        // Bypass the HTTP guard to exercise a write after a previously healthy read.
        assert.equal(
          actInRuins(
            1,
            revision,
            kind === "move" ? { kind, destination: 1 } : { kind },
          ).revision,
          undefined,
        );
        assert.deepEqual(rawExpeditionRows(), before);
      }
    }
    for (const itemId of [1, 1, 5]) {
      assertRecovery(
        await post(
          "/game/inventory/use",
          new URLSearchParams({ itemId: String(itemId) }),
        ),
      );
      assert.deepEqual(rawExpeditionRows(), before);
      assert.equal(useInventoryItem(1, itemId), null);
      assert.deepEqual(rawExpeditionRows(), before);
    }
    assert.equal(random.mock.callCount(), 0);
  });

test("expedition recovery allows logout only for the session and isolates another player", async () => {
  await explore("enter");
  sqlite.exec("UPDATE users SET ruins_state = '{' WHERE id=1");
  const before = rawExpeditionRows();
  const other = sessionCookie(
    await post(
      "/signup",
      { ...account, name: "healthy-player", email: "healthy@example.test" },
      "",
    ),
  );
  assert.equal(
    (await post(ruinsPage + "/action", { action: "enter", revision: 0 }, other))
      .status,
    303,
  );
  assert.match((await viewRuins(other)).html, /data-position="0"/);
  assert.equal(
    (
      await request("/logout", {
        method: "POST",
        headers: { cookie, origin: "https://example.invalid" },
      })
    ).status,
    403,
  );
  assertRecovery(await viewRuins());
  const logout = await post("/logout", new URLSearchParams());
  assert.equal(logout.headers.get("location"), "/");
  assert.equal((await viewRuins()).headers.get("location"), "/");
  const login = await post("/login", account, "");
  cookie = sessionCookie(login);
  assert.equal(login.headers.get("location"), ruinsPage);
  assertRecovery(await viewRuins());
  assert.equal((await viewRuins(other)).status, 200);
  assert.deepEqual(rawExpeditionRows(), before);
});

test("expedition recovery blocks a damaged return visit before travel and in the transaction", async () => {
  await reachScavenger();
  await explore("descend");
  await explore("ascend");
  const revision = ruinsState().ruins_revision;
  assert.equal(ruinsState().ruins_tile, 2);
  assert.match((await viewRuins()).html, /Descend to Floor 2/);
  sqlite.exec(
    "UPDATE users SET ruins_state=json_remove(ruins_state,'$.floors[1].definitionVersion') WHERE id=1",
  );
  const before = rawExpeditionRows();
  const { actInRuins } = await import("../src/services/ruins/ruins.js");
  for (const action of ["descend", "move", "recall"] as const) {
    assertRecovery(await viewRuins());
    assertRecovery(await explore(action, 1));
    actInRuins(
      1,
      revision,
      action === "move" ? { kind: action, destination: 1 } : { kind: action },
    );
    assert.deepEqual(rawExpeditionRows(), before);
  }
});

test("healthy expedition moves, travels, heals and exits", async () => {
  await reachScavenger();
  await explore("descend");
  assert.equal(savedRuinsMap()?.currentFloor, "floor-2");
  sqlite.exec(
    "UPDATE users SET hp=1 WHERE id=1; INSERT INTO inventory(user_id,item_id,quantity) VALUES(1,1,1)",
  );
  await post("/game/inventory/use", { itemId: 1 });
  assert.equal(player().hp, 11);
  assert.equal(expeditionStats().consumablesUsed[0].quantity, 1);
  await explore("ascend");
  for (const tile of [1, 0]) await explore("move", tile);
  await explore("exit");
  assert.equal(ruinsState().ruins_state, null);
  assert.equal(expeditionSummary().outcome, "exit");
});

const maxSafe = Number.MAX_SAFE_INTEGER;

function setTripStats(patch: Partial<ReturnType<typeof emptyRuinsStats>>) {
  sqlite
    .prepare("UPDATE users SET ruins_stats = ? WHERE id = 1")
    .run(JSON.stringify({ ...emptyRuinsStats(), ...patch }));
}

async function assertUnsafeAction(submit: () => ReturnType<typeof post>) {
  const before = rawExpeditionRows();
  for (let attempt = 0; attempt < 2; attempt++) {
    const result = await followAction(await submit());
    assert.equal(result.status, 200);
    assert.match(result.html, /Drevan cannot save this action safely/);
    assert.deepEqual(rawExpeditionRows(), before);
  }
}

test("numeric boundary rejects exit before advancing beyond the last readable revision", async () => {
  await explore("enter");
  sqlite
    .prepare("UPDATE users SET ruins_revision = ? WHERE id = 1")
    .run(maxSafe - 1);
  assert.equal((await viewRuins()).status, 200);
  await assertUnsafeAction(() => explore("exit"));
  sqlite
    .prepare("UPDATE users SET ruins_revision = ? WHERE id = 1")
    .run(maxSafe - 2);
  const exit = await followAction(await explore("exit"));
  assert.equal(exit.status, 200);
  assert.equal(ruinsState().ruins_revision, maxSafe - 1);
  assert.equal(ruinsState().ruins_tile, null);
  assert.equal((await viewRuins()).status, 200);
  await assertUnsafeAction(() => explore("enter"));
});

test("numeric boundary refuses potion overflow before spending the stack", async () => {
  await explore("enter");
  sqlite.exec(
    "UPDATE users SET hp=1 WHERE id=1; INSERT INTO inventory(user_id,item_id,quantity) VALUES(1,1,1)",
  );
  const use = () =>
    post("/game/inventory/use", new URLSearchParams({ itemId: "1" }));
  const potion = {
    id: 1,
    name: "Lesser Potion",
    image: null,
    quantity: maxSafe,
  };
  setTripStats({ consumablesUsed: [potion] });
  assert.equal((await viewRuins()).status, 200);
  await assertUnsafeAction(use);
  setTripStats({ consumablesUsed: [{ ...potion, quantity: maxSafe - 1 }] });
  // Potion use changes counters but does not advance the map revision.
  sqlite
    .prepare("UPDATE users SET ruins_revision = ? WHERE id=1")
    .run(maxSafe - 1);
  assert.equal((await followAction(await use())).status, 200);
  assert.equal(ruinsState().ruins_revision, maxSafe - 1);
  assert.equal(player().hp, 11);
  assert.deepEqual(expeditionStats().consumablesUsed, [potion]);
  assert.ok(!ownedItems().some((item) => item.item_id === 1));
});

test("numeric boundary checks the whole cache award and daily claim", async () => {
  await enterWithFixtureCaches();
  const move = () => explore("move", 1);
  setTripStats({ goldAcquired: maxSafe - 7 });
  await assertUnsafeAction(move);
  setTripStats({ discoveriesMade: maxSafe });
  await assertUnsafeAction(move);
  setTripStats({ goldAcquired: maxSafe - 8, discoveriesMade: maxSafe - 1 });
  assert.equal((await followAction(await move())).status, 200);
  assert.equal(expeditionStats().goldAcquired, maxSafe);
  assert.equal(expeditionStats().discoveriesMade, maxSafe);
  assert.equal(player().gold, 108);
  assert.ok(ruinsState().ruins_gold_claim_date);
});

test("numeric boundary rolls back a stair unlock and floor bonus together", async () => {
  await enterWithFixtureCaches();
  const explored = Array.from({ length: 49 }, (_, tile) => tile).filter(
    (tile) => tile !== 2,
  );
  sqlite
    .prepare(
      `UPDATE users SET ruins_tile=1,ruins_state=json_set(ruins_state,
    '$.floors[0].explored',json(?),'$.floors[0].enemies',json('[]')) WHERE id=1`,
    )
    .run(JSON.stringify(explored));
  const move = () => explore("move", 2);
  const potion = {
    id: 1,
    name: "Lesser Potion",
    image: null,
    quantity: maxSafe,
  };
  setTripStats({ itemsAcquired: [potion] });
  await assertUnsafeAction(move);
  setTripStats({ xpGained: maxSafe - 59 });
  await assertUnsafeAction(move);
  setTripStats({ levelsGained: maxSafe });
  await assertUnsafeAction(move);
  setTripStats({
    xpGained: maxSafe - 60,
    itemsAcquired: [{ ...potion, quantity: maxSafe - 1 }],
  });
  assert.equal((await followAction(await move())).status, 200);
  assert.equal(expeditionStats().xpGained, maxSafe);
  assert.equal(expeditionStats().itemsAcquired[0].quantity, maxSafe);
  assert.equal(ruinsState().ruins_tile, 2);
  assert.deepEqual(
    ownedItems().find((item) => item.item_id === 1),
    { item_id: 1, quantity: 1 },
  );
  assert.equal(
    sqlite
      .prepare("SELECT count(*) FROM ruins_floor_unlocks WHERE user_id=1")
      .pluck()
      .get(),
    1,
  );
});

test("numeric boundary rolls back boss rewards and milestone", async (t) => {
  sqlite.exec(`INSERT INTO ruins_floor_unlocks VALUES (1,'floor-2');
    INSERT OR IGNORE INTO items (name,description,type,rarity) VALUES ('Architect''s Core','Fixture','material','rare');
    UPDATE users SET exp=5148000,hp=40 WHERE id=1`);
  t.mock.method(Math, "random", () => 0.05);
  await enterFloor("floor-2");
  sqlite.exec("UPDATE users SET ruins_tile=48 WHERE id=1");
  const engage = () => explore("engage");
  setTripStats({ enemiesDefeated: maxSafe });
  await assertUnsafeAction(engage);
  setTripStats({
    enemiesDefeated: maxSafe - 1,
    enemiesEncountered: maxSafe - 1,
  });
  assert.equal((await followAction(await engage())).status, 200);
  assert.equal(expeditionStats().enemiesDefeated, maxSafe);
  assert.equal(expeditionStats().enemiesEncountered, maxSafe);
  assert.equal(
    sqlite
      .prepare("SELECT count(*) FROM ruins_boss_victories WHERE user_id=1")
      .pluck()
      .get(),
    1,
  );
  assert.ok(expeditionStats().itemsAcquired.length);
});

test("numeric boundary checks Recall totals before creating a receipt", async () => {
  await explore("enter");
  const beacon = {
    id: 4,
    name: "Recall Beacon",
    image: null,
    quantity: maxSafe,
  };
  const recall = () => explore("recall");
  setTripStats({ consumablesUsed: [beacon] });
  await assertUnsafeAction(recall);
  setTripStats({ consumablesUsed: [{ ...beacon, quantity: maxSafe - 1 }] });
  assert.equal((await followAction(await recall())).status, 200);
  assert.deepEqual(expeditionSummary().consumablesUsed, [beacon]);
  assert.ok(ruinsState().recall_date);
  assert.equal((await viewRuins()).status, 200);
});

test("numeric boundary checks defeat counters before clearing the trip", async (t) => {
  sqlite.exec("UPDATE users SET hp=1 WHERE id=1");
  t.mock.method(Math, "random", () => 0);
  await reachScavenger();
  const fight = () => explore("move", 9);
  setTripStats({ hpLost: maxSafe });
  await assertUnsafeAction(fight);
  setTripStats({ enemiesEncountered: maxSafe });
  await assertUnsafeAction(fight);
  setTripStats({ hpLost: maxSafe - 1, enemiesEncountered: maxSafe - 1 });
  assert.equal((await followAction(await fight())).status, 200);
  assert.equal(expeditionSummary().outcome, "defeat");
  assert.equal(expeditionSummary().hpLost, maxSafe);
  assert.equal(expeditionSummary().enemiesEncountered, maxSafe);
  assert.equal((await viewRuins()).status, 200);
});

function setReceipt(text: string) {
  sqlite.prepare("UPDATE users SET ruins_summary = ? WHERE id = 1").run(text);
}

const summaryRoute = "/game/ruins/summary";
const openReceipt = () => request(summaryRoute, { headers: { cookie } });

for (const text of ['{"private":', "{}"]) {
  test(`receipt recovery preserves ${text} across navigation and sign-in`, async () => {
    await explore("enter");
    await explore("exit");
    assert.equal((await openReceipt()).status, 200);
    sqlite.exec(`
      INSERT INTO ruins_floor_unlocks VALUES(1,'floor-2');
      INSERT INTO ruins_boss_victories VALUES(1,'containment-architect');
    `);
    setReceipt(text);
    const before = rawExpeditionRows();
    const first = await openReceipt();
    assert.equal((await request("/game", { headers: { cookie } })).status, 200);
    assert.deepEqual(rawExpeditionRows(), before);
    assert.equal(first.status, 409);
    assert.match(first.html, /Expedition summary unavailable/);
    assert.match(first.html, /Your progress is unchanged/);
    assert.match(first.html, /<a href="\/game">Return to The Quarters/);
    assert.doesNotMatch(
      first.html,
      /private|SyntaxError|ruins_summary|Tiles explored|Begin another expedition/,
    );
    assert.equal((await openReceipt()).status, 409);
    await post("/logout");
    assert.equal((await openReceipt()).headers.get("location"), "/");
    cookie = sessionCookie(await post("/login", account, ""));
    assert.equal((await openReceipt()).status, 409);
    assert.deepEqual(rawExpeditionRows(), before);
  });
}

for (const damaged of [false, true]) {
  test(`aquatic engage and replay with ${damaged ? "malformed" : "healthy"} Ruins history`, async (t) => {
    seedCatalog();
    await explore("enter");
    await explore("exit");
    const receipt = ruinsState().ruins_summary;
    assert.ok(receipt);
    const [rod, hook] = stockFishing("simple-fishing-rod", "iron-hook");
    await postFishing(`${driftwater}/setup`, {
      rod,
      hook,
      bait: 0,
      revision: 0,
    });
    const habitat = "kinetic-reservoir";
    await postFishing(`${driftwater}/habitat`, { habitat, revision: 1 });
    mockFishingDraws(t, 0, 0, 0, 0);
    t.mock.method(Math, "random", () => 0);
    sqlite.exec("UPDATE users SET hp=195, exp=5000000 WHERE id=1");
    const cast = await followAction(
      await postFishing(driftwater, castForm(2, habitat)),
    );
    assert.match(cast.html, /Hostile encounter: Grave Steel Serpent/);
    if (damaged) setReceipt("{");
    const observation = sqlite.prepare(
      "SELECT * FROM fishing_observations WHERE user_id=1 AND revision=3",
    );
    assert.partialDeepStrictEqual(observation.get(), { status: "pending" });
    const readPlayer = sqlite.prepare<[], Record<string, unknown>>(
      "SELECT * FROM users WHERE id=1",
    );
    const before = readPlayer.get();
    const inventoryBefore = ownedItems();
    const engage = () =>
      postFishing(`${driftwater}/encounter`, {
        revision: 3,
        decision: "engage",
      });
    const result = await followAction(await engage());
    assert.match(result.html, /Victory over Grave Steel Serpent/);
    assert.partialDeepStrictEqual(observation.get(), { status: "win" });
    assert.deepEqual(readPlayer.get(), { ...before, gold: 230, exp: 5000200 });
    assert.equal(player().hp, 195);
    assert.deepEqual(
      ownedItems().filter((item) =>
        inventoryBefore.some((previous) => previous.item_id === item.item_id),
      ),
      inventoryBefore,
    );
    assert.equal(ownedItems().length, inventoryBefore.length + 1);
    assert.equal(ruinsState().ruins_summary, damaged ? "{" : receipt);
    assert.deepEqual(
      sqlite
        .prepare(
          "SELECT quantity FROM inventory JOIN items ON items.id=inventory.item_id WHERE user_id=1 AND items.name='Grave Steel Gauntlets'",
        )
        .get(),
      { quantity: 1 },
    );
    const saved = () => [
      ...rawExpeditionRows(),
      fishingState(),
      observation.get(),
    ];
    const after = saved();
    assert.match(
      (await followAction(await engage())).html,
      /Victory over Grave Steel Serpent/,
    );
    assert.deepEqual(saved(), after);
  });
}

test("receipt recovery respects account ownership, active guards and intentional replacement", async () => {
  const missing = await openReceipt();
  assert.equal(missing.status, 303);
  assert.equal(missing.headers.get("location"), ruinsPage);
  await explore("enter");
  await explore("exit");
  const good = ruinsState().ruins_summary;
  assert.ok(good);
  setReceipt("{");
  const other = sessionCookie(
    await post(
      "/signup",
      { ...account, name: "Receipt Reader", email: "receipt@example.test" },
      "",
    ),
  );
  const otherReceipt = () =>
    request(summaryRoute, { headers: { cookie: other } });
  assert.equal((await otherReceipt()).headers.get("location"), ruinsPage);
  await post(ruinsPage + "/action", { action: "enter", revision: 0 }, other);
  await post(ruinsPage + "/action", { action: "exit", revision: 1 }, other);
  assert.match((await otherReceipt()).html, /Returned to Nexaris/);
  assert.equal((await openReceipt()).status, 409);

  await explore("enter");
  assert.equal(ruinsState().ruins_summary, null);
  setReceipt("{");
  const active = rawExpeditionRows();
  const unavailable = await openReceipt();
  assert.equal(unavailable.status, 409);
  assert.match(unavailable.html, /<a href="\/game\/ruins">Return to The Ruins/);
  assert.match((await viewRuins()).html, /data-position="0"/);
  assert.equal((await request("/game", { headers: { cookie } })).status, 303);
  assert.equal((await post("/game/hospital/heal")).status, 303);
  assert.deepEqual(rawExpeditionRows(), active);

  const revision = ruinsState().ruins_revision;
  assert.equal((await explore("exit")).headers.get("location"), summaryRoute);
  const completed = rawExpeditionRows();
  assert.equal(ruinsState().ruins_revision, revision + 1);
  assert.equal((await openReceipt()).status, 200);
  await explore("exit", undefined, revision);
  assert.deepEqual(rawExpeditionRows(), completed);

  await explore("enter");
  sqlite.exec("UPDATE users SET ruins_state='{' WHERE id=1");
  for (const history of [good, "{"]) {
    setReceipt(history);
    const before = rawExpeditionRows();
    assertRecovery(await openReceipt());
    assert.deepEqual(rawExpeditionRows(), before);
  }
  assert.equal((await otherReceipt()).status, 200);
});

test("receipt recovery validates saved floors, rewards and final actions before display", async () => {
  const relic = {
    id: 9999,
    name: "Old relic",
    image: "/images/murkfin.webp",
    quantity: 2,
  };
  const bonus = { gold: 14, xp: 17, potion: relic };
  const enemy = "Old sentinel";
  const attack = {
    type: "attack",
    player: "Tester",
    target: enemy,
    actor: "player",
    damage: 4,
    hp: 5,
    critical: true,
    passiveEffects: [
      { id: "precision", name: "Precision" },
      { id: "arcane-surge", name: "Surge", damage: 1 },
    ],
  };
  const battle = {
    enemyName: enemy,
    startingEnemyHp: 9,
    enemyHp: 6,
    startingPlayerHp: 1,
    playerHp: 0,
    elapsedTime: 1.5,
    outcome: "loss",
    goldEarned: 0,
    xpEarned: 0,
    loot: [],
    battleLog: [
      { type: "encounter", player: "Tester", target: enemy },
      attack,
      { type: "ability", enemy, ability: "frenzy", attackPower: 7 },
      { type: "ability", enemy, ability: "regeneration", restored: 1, hp: 6 },
      {
        type: "attack",
        actor: "enemy",
        player: enemy,
        target: "Tester",
        damage: 1,
        hp: 0,
        critical: false,
      },
      { type: "outcome", result: "loss", player: "Tester" },
    ],
  };
  const legacy = {
    ...emptyRuinsStats(),
    outcome: "defeat",
    remainingHp: 0,
    maximumHp: 25,
    tilesExplored: 14,
    totalTiles: 49,
    enemiesEncountered: 2,
    enemiesDefeated: 1,
    hpLost: 25,
  };
  setReceipt(JSON.stringify(legacy));
  assert.match((await openReceipt()).html, /Expedition ended in defeat/);
  setReceipt(JSON.stringify({ ...legacy, terminalBattle: battle }));
  assert.match(
    (await openReceipt()).html,
    /Old sentinel.*encountered[\s\S]*Battle summary/,
  );
  const receipt = {
    ...legacy,
    version: 2,
    terminalBattle: battle,
    terminalFloor: "floor-1",
    deepestFloor: "floor-2",
    floors: [
      {
        floorId: "floor-2",
        name: "Old depths",
        tilesExplored: 4,
        totalTiles: 39,
        completed: false,
      },
      {
        floorId: "floor-1",
        name: "Old gate",
        tilesExplored: 10,
        totalTiles: 10,
        completed: true,
        clearBonus: bonus,
      },
    ],
    clearBonus: bonus,
    goldAcquired: 14,
    xpGained: 17,
    itemsAcquired: [{ ...relic, effect: "heal", effectValue: 4321 }],
    consumablesUsed: [relic],
    specialVictories: ["Old warden"],
  };
  setReceipt(JSON.stringify(receipt));
  const before = rawExpeditionRows();
  const page = await openReceipt();
  assert.equal(page.status, 200);
  assert.match(
    page.html,
    /Deepest floor reached: Old depths[\s\S]*Old warden[\s\S]*Old depths · 4 \/ 39[\s\S]*Old gate · 10 \/ 10[\s\S]*Final encounter on Old gate/,
  );
  assert.match(
    page.html,
    /Precision .*Surge .*activates Frenzy.*uses Regeneration/,
  );
  assert.match(page.html, /14 gold, 17 XP, 2 × Old relic/);
  assert.doesNotMatch(
    page.html,
    /HP base capacity|src="\/images\/murkfin\.webp"/,
  );
  assert.equal((await openReceipt()).status, 200);
  assert.deepEqual(rawExpeditionRows(), before);

  for (const raw of ["null", "false", "0", '"text"', "[]"]) {
    setReceipt(raw);
    assert.equal((await openReceipt()).status, 409, raw);
  }
  // Change one field of the rendered control at a time.
  for (const [path, value] of [
    ["version", 3],
    ["outcome", "constructor"],
    ["maximumHp", 0],
    ["remainingHp", 26],
    ["goldAcquired", Number.MAX_SAFE_INTEGER + 1],
    ["xpGained", -1],
    ["hpLost", 0.5],
    ["totalTiles", 0],
    ["tilesExplored", 50],
    ["itemsAcquired", null],
    ["itemsAcquired[0].quantity", 0],
    ["itemsAcquired[0].rarity", "missing"],
    ["consumablesUsed[0].image", {}],
    ["specialVictories[0]", {}],
    ["clearBonus.gold", null],
    ["clearBonus.potion.name", []],
    ["floors", []],
    ["floors[0].completed", 1],
    ["floors[0].floorId", "floor-1"],
    ["floors[0].totalTiles", 3],
    ["floors[1].clearBonus.potion.quantity", -1],
    ["deepestFloor", "floor-1"],
    ["terminalFloor", "floor-3"],
    ["terminalBattle.enemyName", {}],
    ["terminalBattle.playerHp", -1],
    ["terminalBattle.loot", [null]],
    ["terminalBattle.battleLog", {}],
    ["terminalBattle.battleLog[0].target", {}],
    ["terminalBattle.battleLog[1].actor", "other"],
    ["terminalBattle.battleLog[1].critical", "yes"],
    ["terminalBattle.battleLog[1].passiveEffects", {}],
    ["terminalBattle.battleLog[1].passiveEffects[1].damage", null],
    ["terminalBattle.battleLog[2].attackPower", -1],
    ["terminalBattle.battleLog[3].restored", {}],
    ["terminalBattle.battleLog[3].ability", "unknown"],
    ["terminalBattle.battleLog[4].type", "unknown"],
    ["terminalBattle.battleLog[5].result", "win"],
    ["terminalBattle.battleLog[5].player", {}],
  ] as const) {
    const raw = sqlite
      .prepare<[string, string, string], string>(
        "SELECT json_set(?, ?, json(?))",
      )
      .pluck()
      .get(JSON.stringify(receipt), "$." + path, JSON.stringify(value));
    assert.ok(raw);
    setReceipt(raw);
    assert.equal((await openReceipt()).status, 409, path);
    assert.equal(ruinsState().ruins_summary, raw);
  }
});

async function assertBonusConflict(receipt: unknown) {
  setReceipt(JSON.stringify(receipt));
  const before = rawExpeditionRows();
  for (let read = 0; read < 2; read++) {
    const page = await openReceipt();
    assert.deepEqual(rawExpeditionRows(), before);
    assert.equal(page.status, 409);
    assert.match(page.html, /Expedition summary unavailable/);
    assert.match(page.html, /<a href="\/game">Return to The Quarters/);
    assert.doesNotMatch(
      page.html,
      /Expedition complete|Floor 1 cleared|Completion bonus earned|Rewards acquired/,
    );
  }
}

test("an incomplete exit cannot claim a top-level completion bonus", async () => {
  await explore("enter");
  await explore("exit");
  const receipt = expeditionSummary();
  assert.equal(receipt.version, 2);
  assert.equal(receipt.clearBonus, undefined);
  assert.equal(receipt.floors[0].clearBonus, undefined);
  const page = await openReceipt();
  assert.equal(page.status, 200);
  assert.match(page.html, /Floor 1 · Incomplete[\s\S]*1 \/ 49/);
  await assertBonusConflict({ ...receipt, clearBonus: { gold: 50, xp: 60 } });
});

test("version 2 bonus copies agree by value regardless of key or floor order", async () => {
  const legacy = {
    ...emptyRuinsStats(),
    outcome: "exit",
    remainingHp: 25,
    maximumHp: 25,
    tilesExplored: 47,
    totalTiles: 47,
  };
  const first = {
    floorId: "floor-1",
    name: "Floor 1",
    tilesExplored: 47,
    totalTiles: 47,
    completed: true,
  };
  const second = { ...first, floorId: "floor-2", name: "Floor 2" };
  const potion = {
    id: 9999,
    name: "Archived potion",
    image: null,
    quantity: 2,
    rarity: "rare",
  };
  const bonus = { gold: 11, xp: 6, potion };
  const copy = {
    potion: {
      rarity: "rare",
      quantity: 2,
      image: null,
      name: "Archived potion",
      id: 9999,
    },
    xp: 6,
    gold: 11,
  };
  const floorOneOnly = {
    ...legacy,
    version: 2,
    deepestFloor: first.floorId,
    floors: [first],
  };
  const floorTwoOnly = {
    ...floorOneOnly,
    deepestFloor: second.floorId,
    floors: [second],
  };
  const pair = {
    ...floorTwoOnly,
    tilesExplored: 94,
    totalTiles: 94,
    floors: [second, { ...first, clearBonus: bonus }],
    clearBonus: copy,
  };

  for (const control of [
    legacy,
    { ...legacy, clearBonus: bonus },
    floorOneOnly,
    floorTwoOnly,
    pair,
  ]) {
    setReceipt(JSON.stringify(control));
    const page = await openReceipt();
    assert.equal(page.status, 200);
    if ("clearBonus" in control)
      assert.match(
        page.html,
        /Completion bonus earned: 11 gold, 6 XP, 2 × Archived potion/,
      );
    else assert.doesNotMatch(page.html, /Floor 1 cleared/);
  }
  const capped = { gold: 0, xp: 0 };
  setReceipt(
    JSON.stringify({
      ...floorOneOnly,
      clearBonus: capped,
      floors: [{ ...first, clearBonus: capped }],
    }),
  );
  const page = await openReceipt();
  assert.equal(page.status, 200);
  assert.match(page.html, /Floor 1 cleared/);
  assert.doesNotMatch(page.html, /Completion bonus earned/);

  await assertBonusConflict({ ...floorTwoOnly, clearBonus: bonus });
  await assertBonusConflict({
    ...floorTwoOnly,
    floors: [{ ...second, clearBonus: bonus }],
  });
  await assertBonusConflict({
    ...pair,
    floors: [{ ...second, clearBonus: bonus }, pair.floors[1]],
  });
  await assertBonusConflict({ ...pair, floors: [second, first] });
  for (const clearBonus of [
    undefined,
    { ...bonus, gold: 12 },
    { ...bonus, xp: 7 },
    { ...bonus, potion: undefined },
    ...[
      { id: 1 },
      { name: "Other" },
      { image: "/images/other.webp" },
      { quantity: 3 },
      { rarity: "epic" },
    ].map((change) => ({ ...bonus, potion: { ...potion, ...change } })),
  ])
    await assertBonusConflict({ ...pair, clearBonus });
});

test("equipment reads follow the displayed character and the current transaction", async (t) => {
  const { sword, band } = insertMultiStatGear(sqlite);
  const surge = sqlite
    .prepare(
      `
    INSERT INTO items (name, description, type, equipment_modifiers)
    VALUES ('Profile charm', 'Fixture', 'accessory', '[{"effect":"arcane_surge_chance_bonus","value":500}]')
  `,
    )
    .run().lastInsertRowid;
  t.after(() =>
    sqlite.exec(`
    UPDATE users SET equipped_weapon_id = NULL, equipped_accessory_id = NULL WHERE id IN (1, 9001);
    DELETE FROM inventory WHERE user_id IN (1, 9001);
    DELETE FROM users WHERE id = 9001;
    DELETE FROM items WHERE id IN (${sword}, ${band}, ${surge});
  `),
  );
  sqlite.exec(`
    UPDATE users SET hp = 5, exp = 210, character_class = 'melee' WHERE id = 1;
    INSERT INTO users (id, name, email, password_hash, exp, character_class, equipped_weapon_id, equipped_accessory_id)
    VALUES (9001, 'Nora', 'nora@example.test', 'fixture', 480, 'caster', 2, ${surge});
    INSERT INTO inventory (user_id, item_id, quantity)
    VALUES (1, 1, 3), (1, ${sword}, 1), (1, ${band}, 1), (9001, 2, 1), (9001, ${surge}, 1);
  `);

  // Observe executions on the app connection only. Inventory lists, merchant
  // stock and supplies don't restrict catalog IDs to the equipped slots.
  let selects = 0;
  const reads: { owner: number; transaction: boolean }[] = [];
  const prepare = applicationDatabase.prepare.bind(applicationDatabase);
  t.mock.method(applicationDatabase, "prepare", (sql: string) => {
    const statement = prepare(sql);
    if (/^select/i.test(sql.trim())) selects++;
    const query = sql.replaceAll('"', "").toLowerCase();
    if (
      /from\s+inventory\s+inner join\s+items\b/.test(query) &&
      query.includes("inventory.user_id") &&
      /inventory\.quantity\s*>/.test(query) &&
      /items\.id\s+in\s*\(/.test(query)
    ) {
      const all = statement.all.bind(statement);
      statement.all = (...params: unknown[]) => {
        assert.ok(typeof params[0] === "number");
        reads.push({
          owner: params[0],
          transaction: applicationDatabase.inTransaction,
        });
        return all(...params);
      };
    }
    return statement;
  });
  const measured: Record<string, number[]> = {};
  async function display(label: string, route: string, status = 200) {
    reads.length = 0;
    const page = await request(route, { headers: { cookie } });
    assert.equal(page.status, status);
    assert.ok(reads.every((read) => !read.transaction));
    measured[label] = reads.map((read) => read.owner);
    return page.html;
  }
  const buy = "/game/store";
  const ruins = "/game/ruins";
  assert.match(await display("empty", buy), /10 HP capacity/);
  const inventoryPage = "/game?view=inventory";
  await display("emptyInventory", inventoryPage);
  const equip = async (itemId: number) =>
    assert.equal((await post("/game/inventory/equip", { itemId })).status, 303);
  await equip(sword);
  await equip(band);
  const boosted = /12 HP capacity \(10 base \+ 2 bonus\)/;
  assert.match(await display("overview", "/game"), /Level 3 · Vanguard/);
  assert.match(
    await display("equipment", "/game?view=equipment"),
    /\+4 Endurance.*\+3% Critical Chance.*\+8% Potion Healing/,
  );
  assert.match(await display("inventory", "/game?view=inventory"), boosted);
  assert.match(await display("buy", buy), boosted);
  // Vary row count without changing the route or the current loadout.
  const sample = async (suffix: string) => {
    const counts = [];
    for (const [name, path] of [
      ["stock", buy + "?category=armor"],
      ["bag", inventoryPage + "&category=armor"],
    ] as const) {
      selects = 0;
      const html = await display(name + suffix, path);
      const previews = html.match(/<div class="gear-preview">/g)?.length ?? 0;
      counts.push(selects);
      t.diagnostic(
        name +
          suffix +
          " comparisons=" +
          previews +
          " SELECTs=" +
          selects +
          " equipped lookups=" +
          reads.length,
      );
      if (suffix === "Full") assert.equal(previews, 15);
      else assert.ok(previews > 0 && previews < 15);
    }
    return counts;
  };
  const insert = sqlite.prepare(
    "INSERT INTO items(name,type,description,effect,effect_value,price) VALUES (?,'armor','Preview probe','defense',1,1)",
  );
  const own = sqlite.prepare(
    "INSERT INTO inventory(user_id,item_id,quantity) VALUES(1,?,1)",
  );
  const addArmor = (n: number) =>
    own.run(insert.run("Comparison probe " + n).lastInsertRowid);
  try {
    addArmor(0);
    const small = await sample("Small");
    for (let n = 1; n < 16; n++) addArmor(n);
    assert.deepEqual(await sample("Full"), small);
  } finally {
    sqlite.exec(
      "DELETE FROM inventory WHERE item_id IN (SELECT id FROM items WHERE description='Preview probe'); DELETE FROM items WHERE description='Preview probe'",
    );
  }
  assert.doesNotMatch(
    await display("sell", buy + "?view=sell"),
    /gear-preview/,
  );
  await display("entrance", ruins);
  async function profile(
    label: string,
    id: number,
    level: number,
    job: string,
    passive: string,
  ) {
    const html = await display(label, "/game/users/" + id);
    assert.ok(
      html.includes(`<dt>Game ID</dt><dd>${id.toLocaleString("en-US")}</dd>`),
    );
    assert.ok(html.includes(`<dt>Level</dt><dd>${level}</dd>`));
    assert.ok(html.includes(`<dt>Class</dt><dd>${job}</dd>`));
    assert.ok(html.includes(`<dt>Combat passive</dt><dd>${passive}`));
    assert.doesNotMatch(html, /@example\.test/);
    return html;
  }
  await profile("self", 1, 3, "Vanguard", "Iron Resolve");
  assert.match(
    await profile("other", 9001, 4, "Arcanist", "Arcane Surge"),
    /25% chance/,
  );
  sqlite.exec("UPDATE users SET character_class='unaligned' WHERE id=1");
  await profile("unaligned", 1, 3, "Unaligned", "None");
  sqlite.exec("UPDATE users SET equipped_accessory_id=NULL WHERE id=9001");
  assert.match(
    await profile("changed", 9001, 4, "Arcanist", "Arcane Surge"),
    /20% chance/,
  );
  sqlite.exec(
    "UPDATE users SET character_class='melee' WHERE id=1; UPDATE users SET character_class='unaligned' WHERE id=9001",
  );
  await profile("otherNone", 9001, 4, "Unaligned", "None");
  await profile("again", 1, 3, "Vanguard", "Iron Resolve");
  for (const invalid of ["01", "1x", "9007199254740992", "9002"])
    assert.match(
      await display(invalid, "/game/users/" + invalid, 404),
      /Player not found/,
    );
  const use = async (hp: number, left: number) => {
    reads.length = 0;
    assert.equal(
      (await post("/game/inventory/use", { itemId: 1 })).status,
      303,
    );
    assert.ok(reads.some((read) => read.owner === 1 && read.transaction));
    assert.equal(player().hp, hp);
    assert.equal(
      sqlite
        .prepare("SELECT quantity FROM inventory WHERE user_id=1 AND item_id=1")
        .pluck()
        .get(),
      left,
    );
  };
  assert.match(await display("preview", buy), boosted);
  await post("/game/inventory/unequip", { itemId: band });
  assert.equal(player().hp, 5);
  assert.match(await display("removed", buy), /10 HP capacity/);
  await use(15, 2);
  sqlite.exec("UPDATE users SET hp=5 WHERE id=1");
  await equip(band);
  await enterWithFixtureCaches();
  assert.match(await display("active", ruins), boosted);
  await use(17, 1);
  t.diagnostic(`Equipment lookups by player ID: ${JSON.stringify(measured)}`);
  assert.deepEqual(measured, {
    empty: [],
    emptyInventory: [],
    bagSmall: [1],
    stockSmall: [1],
    bagFull: [1],
    stockFull: [1],
    overview: [1],
    equipment: [1],
    inventory: [1],
    buy: [1],
    sell: [1],
    entrance: [1],
    self: [1],
    other: [1, 9001],
    unaligned: [1],
    changed: [1, 9001],
    otherNone: [1, 9001],
    again: [1],
    "01": [1],
    "1x": [1],
    "9007199254740992": [1],
    "9002": [1],
    preview: [1],
    removed: [1],
    active: [1],
  });
});
