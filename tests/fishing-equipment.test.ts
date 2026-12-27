import {
  getFishingJournal,
  getFishingJournalEntry,
} from "../src/services/fishing/journal";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { once } from "node:events";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, test, type TestContext } from "node:test";
import { Worker } from "node:worker_threads";
import Database from "better-sqlite3";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import {
  fishingAbundance,
  fishingObservations,
  fishingState,
  inventory,
  items,
  users,
} from "../src/db/schema";
import { fishingCreatures, fishingHabitats } from "../src/db/fishing-content";
import {
  fishingItems,
  type FishingItemDefinition,
} from "../src/db/fishing-catalog";
import {
  getFishingCastProbabilities,
  type FishingCastInput,
  type FishingEcology,
} from "../src/services/fishing/ecology";
import { getAptitudeEffects } from "../src/services/character/aptitude-effects";
import type { FishingCastCatalog } from "../src/services/fishing/cast";

const root = path.resolve(__dirname, "..");
const migrations = path.join(root, "drizzle");
const directory = mkdtempSync(path.join(tmpdir(), "drevan-f23-"));
const seededFile = path.join(directory, "seeded.sqlite");
const date = "2026-12-15";

let encounters: typeof import("../src/services/fishing/encounters");
let setup: typeof import("../src/services/fishing/setup");
let catalog: typeof import("../src/services/fishing/catalog");
let cast: typeof import("../src/services/fishing/cast");
let manual: typeof import("../src/services/commerce/manual-sales");
let bulk: typeof import("../src/services/commerce/bulk-sales");
let purchases: typeof import("../src/services/commerce/purchases");
let emporium: typeof import("../src/services/commerce/emporium");
let equipment: typeof import("../src/services/inventory/equipment");
let bags: typeof import("../src/services/inventory/inventory");

function open(file: string) {
  const sqlite = new Database(file);
  sqlite.pragma("foreign_keys = ON");
  return { db: drizzle(sqlite), sqlite, file };
}
type Game = ReturnType<typeof open>;

function seed(file: string) {
  execFileSync(
    process.execPath,
    ["--import", "tsx", path.join(root, "src/db/seed.ts")],
    {
      cwd: root,
      env: { ...process.env, NODE_ENV: "test", DATABASE_URL: file },
    },
  );
}

before(async () => {
  const game = open(seededFile);
  migrate(game.db, { migrationsFolder: migrations });
  game.sqlite.close();
  seed(seededFile);
  process.env.NODE_ENV = "test";
  process.env.DATABASE_URL = path.join(directory, "runtime.sqlite");
  manual = await import("../src/services/commerce/manual-sales.js");
  bulk = await import("../src/services/commerce/bulk-sales.js");
  purchases = await import("../src/services/commerce/purchases.js");
  [setup, catalog, cast, emporium, equipment, bags, encounters] =
    await Promise.all([
      import("../src/services/fishing/setup.js"),
      import("../src/services/fishing/catalog.js"),
      import("../src/services/fishing/cast.js"),
      import("../src/services/commerce/emporium.js"),
      import("../src/services/inventory/equipment.js"),
      import("../src/services/inventory/inventory.js"),
      import("../src/services/fishing/encounters.js"),
    ]);
});

after(async () => {
  const { db } = await import("../src/db/index.js");
  db.$client.close();
  rmSync(directory, { recursive: true, force: true });
});

function fixture(t: TestContext, gold = 500) {
  const folder = mkdtempSync(path.join(directory, "game-"));
  const file = path.join(folder, "game.sqlite");
  copyFileSync(seededFile, file);
  const game = open(file);
  t.after(() => game.sqlite.close());
  game.db
    .insert(users)
    .values({
      id: 1,
      name: "Fixture",
      email: "fixture@example.test",
      passwordHash: "fixture",
      gold,
    })
    .run();
  return game;
}

function row(game: Game, key: string) {
  return game.db.select().from(items).where(eq(items.fishingKey, key)).get()!;
}
function player(game: Game) {
  return game.db.select().from(users).where(eq(users.id, 1)).get()!;
}
function qty(game: Game, key: string) {
  return bags.getInventoryQuantity(game.db, 1, row(game, key).id);
}
function own(game: Game, key: string, quantity = 1) {
  game.db
    .insert(inventory)
    .values({ userId: 1, itemId: row(game, key).id, quantity })
    .run();
}
function select(
  game: Game,
  slot: "rod" | "hook" | "bait",
  key: string | null,
  revision: number,
) {
  return setup.setFishingSelection(
    1,
    slot,
    key === null ? 0 : row(game, key).id,
    revision,
    game.db,
  );
}
function checkout(game: Game, items: { itemId: number; quantity: number }[]) {
  const buyer = purchases.purchaseBuyer(1, "test");
  const order = purchases.reviewPurchase(
    buyer,
    purchases.purchaseForm(buyer),
    items,
    game.db,
  );
  return typeof order === "string"
    ? order
    : purchases.finishPurchase(buyer, order.id, "confirm", game.db);
}
function buy(game: Game, key: string, quantity = 1) {
  return checkout(game, [{ itemId: row(game, key).id, quantity }]);
}
function sellAll(game: Game) {
  const buyer = purchases.purchaseBuyer(1, "test");
  const order = bulk.reviewBulkSale(
    buyer,
    "all",
    bulk.bulkSaleForm(buyer, "all"),
    game.db,
  );
  return typeof order === "string"
    ? order
    : bulk.finishBulkSale(buyer, order.id, "all", "confirm", game.db);
}

function sell(game: Game, key: string, quantity = 1) {
  const buyer = purchases.purchaseBuyer(1, "test");
  const order = manual.reviewManualSale(
    buyer,
    manual.manualSaleForm(buyer),
    [{ itemId: row(game, key).id, quantity }],
    game.db,
  );
  return typeof order === "string"
    ? order
    : manual.finishManualSale(buyer, order.id, "confirm", game.db);
}

function copyMigrationsThrough(index: number) {
  const legacy = path.join(directory, `legacy-${index}`);
  mkdirSync(path.join(legacy, "meta"), { recursive: true });
  const journal = JSON.parse(
    readFileSync(path.join(migrations, "meta/_journal.json"), "utf8"),
  ) as {
    entries: { idx: number; tag: string }[];
  };
  journal.entries = journal.entries.filter(({ idx }) => idx <= index);
  writeFileSync(
    path.join(legacy, "meta/_journal.json"),
    JSON.stringify(journal),
  );
  for (const { tag } of journal.entries)
    copyFileSync(
      path.join(migrations, tag + ".sql"),
      path.join(legacy, tag + ".sql"),
    );
  return legacy;
}

test("catalog seeds repeatably on fresh and upgraded state without replacing old fish", (t) => {
  const legacy = copyMigrationsThrough(23);
  const game = open(path.join(legacy, "old.sqlite"));
  t.after(() => game.sqlite.close());
  migrate(game.db, { migrationsFolder: legacy });
  game.sqlite.exec(`
    INSERT INTO users (id, name, email, password_hash, exp) VALUES (1, 'Legacy', 'legacy@example.test', 'fixture', 125);
    INSERT INTO items (id, name, description, type) VALUES
      (41, 'Murkfin', 'Legacy fish', 'fish'), (42, 'Glassscale', 'Legacy fish', 'fish'),
      (43, 'Astral Koi', 'Legacy fish', 'fish'), (44, 'Unrelated keepsake', 'Keep this', 'utility');
    INSERT INTO inventory (user_id, item_id, quantity) VALUES (1,41,8), (1,42,2), (1,43,1);
    INSERT INTO fishing_state (user_id, habitat_id, rod_id, hook_id, revision) VALUES (1,'old-pond','old-rod','old-hook',3);
  `);
  migrate(game.db, { migrationsFolder: migrations });
  seed(game.file);
  const state = cast.getFishingCastState(game.db, 1);
  assert.equal(state?.habitatId, "old-pond");
  assert.equal(state?.revision, 3);
  assert.deepEqual(
    [
      row(game, "murkfin").id,
      row(game, "glassscale").id,
      row(game, "astral-koi").id,
    ],
    [41, 42, 43],
  );
  assert.deepEqual(
    game.db
      .select({ id: inventory.itemId, quantity: inventory.quantity })
      .from(inventory)
      .all(),
    [
      { id: 41, quantity: 8 },
      { id: 42, quantity: 2 },
      { id: 43, quantity: 1 },
    ],
  );
  assert.equal(
    game.db.select().from(items).where(eq(items.id, 44)).get()?.description,
    "Keep this",
  );
  const seeded = game.db.select().from(items).orderBy(items.id).all();
  game.db
    .update(items)
    .set({ name: "Renamed fixture fish" })
    .where(eq(items.fishingKey, "astral-koi"))
    .run();
  seed(game.file);
  assert.equal(player(game).exp, 125);
  assert.deepEqual(cast.getFishingCastState(game.db, 1), state);
  assert.deepEqual(
    game.db.select().from(items).orderBy(items.id).all(),
    seeded,
  );
  assert.equal(
    catalog.loadFishingInventoryCatalog(game.db).size,
    fishingItems.length,
  );
  assert.deepEqual(game.sqlite.pragma("foreign_key_check"), []);
});

test("all catalog bindings are checked even when the player owns none of the corresponding items", (t) => {
  const game = fixture(t);
  const verify = () => catalog.loadFishingInventoryCatalog(game.db);
  assert.equal(verify().size, fishingItems.length);
  const axeRod = verify().get("axe-rod")?.definition;
  assert.ok(axeRod && "combat" in axeRod);
  assert.deepEqual(axeRod.combat, { scope: "aquatic", attackPower: 3 });
  assert.throws(
    () =>
      catalog.loadFishingInventoryCatalog(game.db, {
        definitions: [...fishingItems, fishingItems[0]],
      }),
    /duplicate/,
  );
  const definitions: FishingItemDefinition[] = fishingItems.map((definition) =>
    definition.type === "fishing-hook" && definition.key === "barbed-hook"
      ? { ...definition, effects: { biteMultiplier: Infinity } }
      : definition,
  );
  assert.throws(
    () => catalog.loadFishingInventoryCatalog(game.db, { definitions }),
    /effects.*barbed-hook/,
  );
  game.db
    .update(items)
    .set({ type: "weapon" })
    .where(eq(items.fishingKey, "axe-rod"))
    .run();
  assert.throws(verify, /category.*axe-rod/);
  game.db
    .update(items)
    .set({ type: "fishing-rod", effect: "attack_power", effectValue: 3 })
    .where(eq(items.fishingKey, "axe-rod"))
    .run();
  assert.throws(verify, /scope.*axe-rod/);
  game.db
    .update(items)
    .set({ effect: null, effectValue: null })
    .where(eq(items.fishingKey, "axe-rod"))
    .run();
  game.db
    .update(items)
    .set({ type: "fish" })
    .where(eq(items.fishingKey, "bread-ball"))
    .run();
  assert.throws(verify, /category.*bread-ball/);
  game.db
    .update(items)
    .set({ type: "fishing-bait", sellPrice: 2 })
    .where(eq(items.fishingKey, "bread-ball"))
    .run();
  assert.throws(verify, /price.*bread-ball/);
  game.db.delete(items).where(eq(items.fishingKey, "bread-ball")).run();
  assert.throws(verify, /Missing fishing item.*bread-ball/);
});

test("starter stock can be purchased separately and conventional price and stack protections still apply", (t) => {
  const game = fixture(t, 14);
  assert.equal(buy(game, "simple-fishing-rod"), "success");
  assert.equal(buy(game, "iron-hook"), "gold");
  assert.equal(player(game).gold, 4);
  game.db.update(users).set({ gold: 5 }).run();
  assert.equal(buy(game, "iron-hook"), "success");
  assert.equal(player(game).gold, 0);
  assert.equal(buy(game, "bread-ball", Number.MAX_SAFE_INTEGER), "gold");
  own(game, "bread-ball", Number.MAX_SAFE_INTEGER);
  assert.equal(buy(game, "bread-ball"), "invalid");
  assert.equal(buy(game, "amplified-lure", Number.MAX_SAFE_INTEGER), "invalid");
  for (const { price, sellPrice } of emporium
    .getEmporiumPurchaseItems(1, game.db)
    .flatMap(({ id }) =>
      game.db
        .select()
        .from(items)
        .where(eq(items.id, id))
        .all()
        .filter(({ fishingKey }) => fishingKey),
    )) {
    assert.ok(sellPrice === null || (price !== null && price > sellPrice));
  }
});

test("setup validates ownership and roles, advances meaningful revisions and leaves a no-op unchanged", (t) => {
  const game = fixture(t);
  assert.equal(select(game, "bait", null, 0), "unchanged");
  assert.equal(select(game, "rod", "simple-fishing-rod", 0), "unowned");
  for (const key of [
    "simple-fishing-rod",
    "axe-rod",
    "iron-hook",
    "bread-ball",
    "murkfin",
  ])
    own(game, key);
  assert.equal(select(game, "rod", "iron-hook", 0), "invalid");
  assert.equal(select(game, "rod", "simple-fishing-rod", 0), "selected");
  assert.equal(select(game, "rod", "simple-fishing-rod", 1), "unchanged");
  assert.equal(select(game, "hook", "iron-hook", 0), "stale");
  assert.equal(select(game, "hook", "iron-hook", 1), "selected");
  assert.equal(select(game, "bait", "murkfin", 2), "selected");
  assert.equal(select(game, "bait", null, 3), "selected");
  assert.equal(select(game, "rod", "axe-rod", 4), "selected");
  const state = cast.getFishingCastState(game.db, 1)!;
  assert.deepEqual(
    [state.habitatId, state.rodId, state.hookId, state.baitId, state.revision],
    [null, "axe-rod", "iron-hook", null, 5],
  );
  assert.equal(
    setup
      .getFishingSetupOptions(1, 500, game.db)
      ?.rods.find(({ selected }) => selected)?.name,
    "Axe Rod",
  );
  game.db.update(users).set({ ruinsTile: 4 }).run();
  assert.equal(select(game, "bait", "bread-ball", 5), "in-expedition");
  assert.equal(recover(game), "in-expedition");
  game.db.update(users).set({ ruinsTile: null }).run();
  game.db
    .update(fishingState)
    .set({
      pendingHostileRevision: 5,
      latestReceipt: {
        version: 1,
        revision: 5,
        day: date,
        setup: {
          habitatId: "fixture-pond",
          rodId: "axe-rod",
          hookId: "iron-hook",
          baitId: null,
        },
        bait: "unbaited",
        outcome: { kind: "hostile", creatureId: "fixture-angler" },
      },
    })
    .run();
  assert.equal(select(game, "bait", "bread-ball", 5), "hostile-pending");
  assert.equal(recover(game), "hostile-pending");
  assert.equal(cast.getFishingCastState(game.db, 1)?.revision, 5);
  assert.equal(cast.getFishingCastState(game.db, 1)?.pendingHostileRevision, 5);
});

test("permanent tackle stays out of sales and consumption while equipped and unequipped", (t) => {
  const game = fixture(t);
  const sword = game.db
    .select()
    .from(items)
    .where(eq(items.name, "Sword +1"))
    .get()!;
  game.db
    .insert(inventory)
    .values({ userId: 1, itemId: sword.id, quantity: 2 })
    .run();
  game.db.update(users).set({ equippedWeaponId: sword.id }).run();
  const expectedStats = equipment.getEffectiveStats(player(game), game.db);
  for (const key of [
    "axe-rod",
    "merchants-rod",
    "barbed-hook",
    "bread-ball",
    "glassscale",
  ])
    own(game, key, 2);
  assert.equal(select(game, "rod", "axe-rod", 0), "selected");
  assert.equal(select(game, "hook", "barbed-hook", 1), "selected");
  assert.equal(select(game, "bait", "glassscale", 2), "selected");
  assert.deepEqual(
    equipment.getEffectiveStats(player(game), game.db),
    expectedStats,
  );
  assert.equal(sell(game, "axe-rod", 2), "unavailable");
  assert.equal(sell(game, "axe-rod"), "unavailable");
  assert.equal(sell(game, "bread-ball"), "unavailable");
  assert.equal(
    game.db.transaction((tx) =>
      bags.consumeInventoryUnit(tx, 1, row(game, "axe-rod").id),
    ),
    false,
  );
  assert.equal(select(game, "rod", "merchants-rod", 3), "selected");
  const preview = emporium.getEmporiumSalePreview(player(game), "all", game.db);
  assert.equal(
    preview.sellableItems.find(({ id }) => id === sword.id)?.available,
    1,
  );
  assert.equal(
    preview.sellableItems.find(({ id }) => id === row(game, "axe-rod").id),
    undefined,
  );
  assert.equal(sellAll(game), "success");
  assert.equal(qty(game, "axe-rod"), 2);
  assert.equal(qty(game, "merchants-rod"), 2);
  assert.equal(qty(game, "barbed-hook"), 2);
  assert.equal(
    bags.consumeInventoryUnit(game.db, 1, row(game, "axe-rod").id),
    false,
  );
  assert.equal(qty(game, "glassscale"), 0);
  assert.equal(qty(game, "bread-ball"), 2);
  assert.equal(bags.getInventoryQuantity(game.db, 1, sword.id), 1);
  assert.equal(player(game).equippedWeaponId, sword.id);
});

const recover = (game: Game) => setup.recoverStarterFishingGear(1, game.db);

test("zero-gold recovery restores missing pieces once, with no sell-back or setup auto-provisioning", (t) => {
  const game = fixture(t, 0);
  assert.equal(cast.getFishingCastState(game.db, 1), undefined);
  assert.equal(recover(game), "recovered");
  assert.equal(recover(game), "already-owned");
  assert.equal(qty(game, "simple-fishing-rod"), 1);
  assert.equal(qty(game, "iron-hook"), 1);
  assert.equal(sell(game, "simple-fishing-rod"), "unavailable");
  assert.equal(sellAll(game), "empty");
  assert.equal(player(game).gold, 0);
  assert.equal(cast.getFishingCastState(game.db, 1), undefined);
});

for (const [owned, missing, price] of [
  ["axe-rod", "iron-hook", 5],
  ["retention-hook", "simple-fishing-rod", 10],
] as const) {
  test(`recovery checks the actual missing piece when the character owns ${owned}`, (t) => {
    const game = fixture(t, price);
    own(game, owned);
    assert.equal(recover(game), "affordable");
    assert.equal(qty(game, missing), 0);
    game.db
      .update(users)
      .set({ gold: price - 1 })
      .run();
    assert.equal(recover(game), "recovered");
    assert.equal(qty(game, missing), 1);
    assert.equal(recover(game), "already-owned");
  });
}

test("recovery leaves an owned specialized hook in place", (t) => {
  const game = fixture(t, 0);
  own(game, "barbed-hook");
  assert.equal(recover(game), "recovered");
  assert.equal(qty(game, "barbed-hook"), 1);
  assert.equal(qty(game, "iron-hook"), 0);
  assert.equal(qty(game, "simple-fishing-rod"), 1);
  assert.equal(recover(game), "already-owned");
  assert.equal(player(game).gold, 0);
});

test("ignored checkout and recovery writes roll back complete basket changes", (t) => {
  const game = fixture(t, 0);
  const hook = row(game, "iron-hook").id;
  game.sqlite.exec(`CREATE TRIGGER ignore_hook BEFORE INSERT ON inventory
    WHEN NEW.item_id = ${hook} BEGIN SELECT RAISE(IGNORE); END`);
  assert.throws(() => recover(game), /grant starter/);
  assert.equal(qty(game, "simple-fishing-rod"), 0);
  game.db.update(users).set({ gold: 15 }).run();
  assert.throws(
    () =>
      checkout(game, [
        { itemId: row(game, "simple-fishing-rod").id, quantity: 1 },
        { itemId: hook, quantity: 1 },
      ]),
    /stack could not be updated/,
  );
  assert.equal(player(game).gold, 15);
  assert.equal(qty(game, "simple-fishing-rod"), 0);
  own(game, "murkfin");
  game.sqlite.exec(
    "CREATE TRIGGER ignore_gold BEFORE UPDATE OF gold ON users BEGIN SELECT RAISE(IGNORE); END",
  );
  assert.throws(() => sell(game, "murkfin"), /proceeds/);
  assert.equal(qty(game, "murkfin"), 1);
  assert.equal(player(game).gold, 15);
});

type Ecology = Omit<FishingEcology, "baits">;
const ecology = {
  capabilities: ["reinforced"],
  creatures: [
    {
      id: "murkfin",
      kind: "ordinary",
      rarity: "common",
      tags: ["commercial", "freshwater-predator"],
    },
    {
      id: "glassscale",
      kind: "ordinary",
      rarity: "common",
      tags: ["mechanical-predator", "elemental"],
    },
    {
      id: "bog-shrimp",
      kind: "ordinary",
      rarity: "common",
      tags: ["scavenger"],
    },
    {
      id: "frost-goby",
      kind: "ordinary",
      rarity: "common",
      tags: ["cold-water-predator"],
    },
    {
      id: "servo-carp",
      kind: "ordinary",
      rarity: "common",
      requirements: [{ kind: "bait", id: "magnetic-transistor" }],
    },
    {
      id: "decay-spine",
      kind: "ordinary",
      rarity: "common",
      requirements: [{ kind: "bait", id: "rot-shrimp" }],
    },
    {
      id: "fixture-depth",
      tags: ["hostile", "shore-hunter", "deep-water"],
      kind: "peaceful",
      rarity: "rare",
      requirements: [{ kind: "capability", id: "reinforced" }],
    },
  ],
  habitats: [
    {
      id: "fixture-pond",
      baseBiteChance: 0.5,
      abundance: { minimumMultiplier: 0.25, halfDepletionCatches: 6 },
      population: [
        "murkfin",
        "glassscale",
        "bog-shrimp",
        "frost-goby",
        "servo-carp",
        "decay-spine",
        "fixture-depth",
      ].map((creatureId) => ({ creatureId, baseWeight: 1 })),
    },
  ],
} as const satisfies Ecology;

function fixtures(game: Game): FishingCastCatalog["catches"] {
  return new Map(
    [
      "murkfin",
      "glassscale",
      "bog-shrimp",
      "frost-goby",
      "servo-carp",
      "decay-spine",
    ].map((key) => [key, { itemId: row(game, key).id, xp: 5 }]),
  );
}

function activateFixture(
  game: Game,
  {
    rodId = "simple-fishing-rod",
    hookId = "iron-hook",
    baitId = "murkfin",
  }: {
    rodId?: string;
    hookId?: string;
    baitId?: string | null;
  } = {},
) {
  own(game, rodId);
  own(game, hookId);
  if (baitId) own(game, baitId);
  game.db
    .insert(fishingState)
    .values({ userId: 1, habitatId: "fixture-pond", rodId, hookId, baitId })
    .run();
}

function fixtureCast(
  game: Game,
  rewards: FishingCastCatalog["catches"],
  revision: number,
  rolls: number[],
) {
  const random = rolls.values();
  const result = cast.castFishingLine(
    game.db,
    1,
    { expectedRevision: revision, habitatId: "fixture-pond", day: date },
    (tx) => catalog.bindFishingCastCatalog(tx, ecology, rewards),
    {
      now: () => new Date(date + "T17:00:00Z"),
      random: () => {
        const roll = random.next();
        assert.equal(roll.done, false, "unexpected draw");
        return roll.value;
      },
    },
  );
  assert.equal(random.next().done, true, "unused draw");
  return result;
}

test("real catalog gear and bait apply approved modifier directions and explicit eligibility", (t) => {
  const game = fixture(t);
  const rewards = fixtures(game);
  const bound = catalog.bindFishingCastCatalog(game.db, ecology, rewards);
  const odds = (
    rod = "simple-fishing-rod",
    hook = "iron-hook",
    baitId: string | null = null,
    ordinaryCatches = 0,
  ) => {
    const input: FishingCastInput = {
      habitatId: "fixture-pond",
      rod: bound.rods.get(rod)!.effects,
      hook: bound.hooks.get(hook)!.effects,
      baitId,
      ordinaryCatches,
      luckBonus: 0,
    };
    return getFishingCastProbabilities(bound.ecology, input);
  };
  const share = (model: ReturnType<typeof odds>, id: string) =>
    model.outcomes.find(({ creatureId }) => creatureId === id)
      ?.conditionalProbability;
  const basic = odds();
  assert.equal(share(basic, "murkfin"), 1 / 4);
  assert.equal(share(odds("merchants-rod"), "murkfin"), 1.5 / 4.5);
  assert.equal(share(basic, "fixture-depth"), undefined);
  assert.equal(share(odds("reinforced-rod"), "fixture-depth"), 1 / 5);
  assert.equal(odds("reinforced-rod").biteProbability, basic.biteProbability);
  assert.equal(odds(undefined, "barbed-hook").biteProbability, 0.625);
  assert.equal(
    odds(undefined, "retention-hook", "amplified-lure")
      .baitPreservationProbability,
    0.25,
  );
  assert.equal(odds(undefined, undefined, "bread-ball").biteProbability, 1);
  assert.equal(share(basic, "servo-carp"), undefined);
  assert.equal(share(basic, "decay-spine"), undefined);
  assert.equal(
    share(odds(undefined, undefined, "magnetic-transistor"), "servo-carp"),
    1 / 5,
  );
  assert.equal(
    share(odds(undefined, undefined, "rot-shrimp"), "decay-spine"),
    1 / 5,
  );
  assert.equal(
    share(odds(undefined, undefined, "elemental-flies"), "glassscale"),
    2 / 5,
  );
  for (const key of ["murkfin", "glassscale", "bog-shrimp", "frost-goby"]) {
    assert.equal(share(odds(undefined, undefined, key), key), 1.5 / 4.5);
  }
  const strongest = (count: number) =>
    odds(undefined, "barbed-hook", "bread-ball", count).biteProbability;
  assert.deepEqual(
    [strongest(0), strongest(6), strongest(18)],
    [1, 0.78125, 0.546875],
  );
  const saturated = {
    ...ecology,
    habitats: [{ ...ecology.habitats[0], baseBiteChance: 0.8 }],
  };
  assert.throws(
    () => catalog.bindFishingCastCatalog(game.db, saturated, rewards),
    /half depletion/,
  );
  assert.throws(
    () => catalog.bindFishingCastCatalog(game.db, ecology, new Map()),
    /reward/,
  );
  const wrong = new Map(rewards).set("decay-spine", {
    itemId: row(game, "bread-ball").id,
    xp: 5,
  });
  assert.throws(
    () => catalog.bindFishingCastCatalog(game.db, ecology, wrong),
    /reward binding/,
  );
});

test("catalog-backed casting preserves or eats ordinary fish bait and rejects exhaustion", (t) => {
  const game = fixture(t);
  const rewards = fixtures(game);
  activateFixture(game, { hookId: "retention-hook" });
  for (const poison of ["curse-toad", "decay-spine"]) {
    const item = row(game, poison);
    own(game, poison);
    assert.equal(
      setup.setFishingSelection(1, "bait", item.id, 0, game.db),
      "invalid",
    );
  }
  const first = fixtureCast(game, rewards, 0, [0.9, 0.249]);
  assert.ok(first.status === "committed");
  assert.equal(first.receipt.bait, "preserve");
  assert.equal(qty(game, "murkfin"), 1);
  const second = fixtureCast(game, rewards, 1, [0.9, 0.25]);
  assert.ok(second.status === "committed");
  assert.equal(second.receipt.bait, "consume");
  assert.deepEqual(fixtureCast(game, rewards, 2, []), {
    status: "bait-exhausted",
  });
});

async function race(
  t: TestContext,
  game: Game,
  operations: {
    kind: string;
    itemId?: number;
    revision?: number;
    rewards?: FishingCastCatalog["catches"];
  }[],
) {
  const gate = new Int32Array(new SharedArrayBuffer(4));
  const workers = operations.map(
    (operation) =>
      new Worker(
        `
    require("tsx/cjs");
    const { parentPort, workerData } = require("node:worker_threads");
    const { file, root, operation, ecology, gate, date } = workerData;
    process.env.DATABASE_URL = file;
    const setup = require(root + "/src/services/fishing/setup.ts");
    const manual = require(root + "/src/services/commerce/manual-sales.ts");
    const { db } = require(root + "/src/db/index.ts");
    const signal = new Int32Array(gate);
    parentPort.postMessage("ready");
    if (Atomics.wait(signal, 0, 0, 5000) === "timed-out") throw Error("Race never started");
    let result;
    try {
      if (operation.kind === "buy") {
        const purchases = require(root + "/src/services/commerce/purchases.ts");
        const buyer = purchases.purchaseBuyer(1,"race");
        const order = purchases.reviewPurchase(buyer,purchases.purchaseForm(buyer),[{itemId:operation.itemId,quantity:1}]);
        result = typeof order === "string" ? order : purchases.finishPurchase(buyer,order.id,"confirm");
      }
      if (operation.kind === "recover") result = setup.recoverStarterFishingGear(1);
      if (operation.kind === "select") result = setup.setFishingSelection(1, "rod", operation.itemId, 0);
      if (operation.kind === "sell") {
const buyer=require(root + "/src/services/commerce/purchases.ts").purchaseBuyer(1,"race");
const order=manual.reviewManualSale(buyer,manual.manualSaleForm(buyer),[{itemId:operation.itemId,quantity:1}]);
result=typeof order==="string"?order:manual.finishManualSale(buyer,order.id,"confirm");
}
      if (operation.kind === "engage" || operation.kind === "release") {
        const { resolveAquaticEncounter } = require(root + "/src/services/fishing/encounters.ts");
        result = resolveAquaticEncounter(db, 1, 1, operation.kind, { random: () => 0 }).status;
      }
      if (operation.kind === "enter") {
        const { actInRuins } = require(root + "/src/services/ruins/ruins.ts");
        result = actInRuins(1, 0, { kind: "enter" });
      }
      if (operation.kind === "hostile-cast") {
        const { castFishingLine } = require(root + "/src/services/fishing/cast.ts");
        const { loadProductionFishingCatalog } = require(root + "/src/services/fishing/catalog.ts");
        result = castFishingLine(db, 1, { habitatId: "nexaris-spring", expectedRevision: operation.revision ?? 0, day: date },
          loadProductionFishingCatalog,
          { now: () => new Date(date + "T17:00:00Z"), random: () => 0.006 }).status;
      }
      if (operation.kind === "cast") {
        const { castFishingLine } = require(root + "/src/services/fishing/cast.ts");
        const { bindFishingCastCatalog } = require(root + "/src/services/fishing/catalog.ts");
        result = castFishingLine(db, 1, { habitatId: "fixture-pond", expectedRevision: 0, day: date },
          tx => bindFishingCastCatalog(tx, ecology, operation.rewards),
          { now: () => new Date(date + "T17:00:00Z"), random: () => 0.9 }).status;
      }
      parentPort.postMessage(result);
    } finally { db.$client.close(); }
  `,
        {
          eval: true,
          workerData: {
            file: game.file,
            root,
            operation,
            ecology,
            gate: gate.buffer,
            date,
          },
        },
      ),
  );
  t.after(async () => {
    await Promise.all(workers.map((worker) => worker.terminate()));
  });
  await Promise.all(workers.map((worker) => once(worker, "message")));
  const results = workers.map((worker) => once(worker, "message"));
  Atomics.store(gate, 0, 1);
  Atomics.notify(gate, 0);
  return (await Promise.all(results)).map(([result]) => result);
}

test("competing purchases charge once for a permanent rod", async (t) => {
  const game = fixture(t);
  const { id: itemId, price } = row(game, "axe-rod");
  const startingGold = player(game).gold;
  const buy = { kind: "buy", itemId };
  assert.deepEqual((await race(t, game, [buy, buy])).sort(), [
    "owned",
    "success",
  ]);
  assert.equal(qty(game, "axe-rod"), 1);
  assert.equal(player(game).gold, startingGold - price!);
});

test("competing recovery connections grant one starter set", async (t) => {
  const game = fixture(t, 0);
  const results = await race(t, game, [
    { kind: "recover" },
    { kind: "recover" },
  ]);
  assert.deepEqual(results.sort(), ["already-owned", "recovered"]);
  assert.equal(qty(game, "simple-fishing-rod"), 1);
  assert.equal(qty(game, "iron-hook"), 1);
});

test("permanent gear remains owned during concurrent setup and sale requests", async (t) => {
  const game = fixture(t);
  own(game, "axe-rod");
  const itemId = row(game, "axe-rod").id;
  const [selected, sale] = await race(t, game, [
    { kind: "select", itemId },
    { kind: "sell", itemId },
  ]);
  assert.equal(selected, "selected");
  assert.equal(sale, "unavailable");
  assert.equal(qty(game, "axe-rod"), 1);
});

test("a cast and sale cannot both consume the last fish bait", async (t) => {
  const game = fixture(t);
  const rewards = fixtures(game);
  activateFixture(game);
  const itemId = row(game, "murkfin").id;
  const [castResult, sale] = await race(t, game, [
    { kind: "cast", rewards },
    { kind: "sell", itemId },
  ]);
  if (castResult === "committed") assert.equal(sale, "unavailable");
  else {
    assert.equal(castResult, "bait-exhausted");
    assert.equal(sale, "success");
  }
  assert.equal(qty(game, "murkfin"), 0);
});

test("production identities, rewards, artwork, eligibility, merchant stock and populations match the reviewed catalog", (t) => {
  const game = fixture(t);
  catalog.validateProductionFishingCatalog(game.db);
  const bound = catalog.loadProductionFishingCatalog(game.db);
  const merchantIds = new Set(
    emporium.getEmporiumPurchaseItems(1, game.db).map(({ id }) => id),
  );
  const expectedFish = [
    "murkfin|Murkfin|common|3|1|3|",
    "glassscale|Glassscale|uncommon|8|3|8|",
    "astral-koi|Astral Koi|rare|15|10||elemental",
    "celestial-salamander|Celestial Salamander|rare|15|12||freshwater-predator,elemental",
    "supreme-flounder|Supreme Flounder|epic|40|35||commercial",
    "emerald-catfish|Emerald Catfish|uncommon|8|5||commercial,freshwater-predator",
    "bog-shrimp|Bog Shrimp|common|3|2|5|",
    "curse-toad|Curse Toad|uncommon|8|4||poisonous",
    "plague-shrimp|Plague Shrimp|uncommon|8|5||scavenger",
    "servo-carp|Servo Carp|rare|15|18||mechanical",
    "decay-spine|Decay Spine|rare|15|15||poisonous",
    "frost-goby|Frost Goby|common|3|3|8|elemental",
    "shade-claw|Shade Claw|rare|15|20||scavenger,cold-water-predator",
    "plasma-squid|Plasma Squid|epic|40|50||commercial,elemental",
    "thermal-ray|Thermal Ray|legendary|100|125||commercial,elemental",
  ];
  assert.deepEqual(
    fishingCreatures
      .filter(({ kind }) => kind === "ordinary")
      .map((creature) => {
        const item = row(game, creature.id);
        const reward = bound.catches.get(creature.id)!;
        assert.equal(reward.itemId, item.id);
        assert.equal(item.image, `/images/${item.rarity}-fish.webp`);
        assert.equal(merchantIds.has(item.id), item.price !== null);
        assert.equal(Boolean(creature.benefitsFromLuck), reward.xp >= 15);
        return [
          creature.id,
          item.name,
          item.rarity,
          reward.xp,
          item.sellPrice,
          item.price,
          creature.tags?.join(),
        ].join("|");
      }),
    expectedFish,
  );
  assert.deepEqual(
    fishingCreatures
      .filter(({ kind }) => kind !== "ordinary")
      .map(({ id, name, kind, rarity, tags, benefitsFromLuck }) => {
        assert.equal(Boolean(benefitsFromLuck), false);
        assert.equal(bound.catches.has(id), false);
        return [id, name, kind, rarity, tags?.join()].join("|");
      }),
    [
      "cinder-minnow|Cinder Minnow|hostile|common|shore-hunter,hostile",
      "atomic-crab|Atomic Crab|hostile|common|shore-hunter,hostile",
      "sawfish-wraith|Sawfish Wraith|hostile|uncommon|spectral,hostile",
      "grave-steel-serpent|Grave Steel Serpent|hostile|rare|mechanical-predator,deep-water,hostile",
      "ghost-kraken|Ghost Kraken|hostile|epic|cold-water-predator,spectral,hostile",
      "ferrite-leviathan|Ferrite Leviathan|hostile|epic|mechanical,deep-water,hostile",
      "illusion-fang|Illusion Fang|hostile|epic|predatory,spectral,hostile",
      "vortex-hydra|Vortex Hydra|hostile|legendary|deep-water,hostile",
      "aether-whale|Aether Whale|peaceful|legendary|",
    ],
  );
  assert.deepEqual(
    fishingCreatures.flatMap(({ id, requirements }) =>
      (requirements ?? []).map((requirement) =>
        [id, requirement.kind, requirement.id].join(":"),
      ),
    ),
    [
      "servo-carp:bait:magnetic-transistor",
      "decay-spine:bait:rot-shrimp",
      "plasma-squid:capability:reinforced",
      "thermal-ray:capability:reinforced",
      "ferrite-leviathan:capability:reinforced",
      "aether-whale:bait:amplified-lure",
    ],
  );
  assert.deepEqual(
    fishingHabitats.map(({ id, baseBiteChance, abundance, population }) => [
      id,
      baseBiteChance,
      abundance.halfDepletionCatches,
      abundance.minimumMultiplier,
      population
        .map(({ creatureId, baseWeight }) => `${creatureId}:${baseWeight}`)
        .join(" "),
    ]),
    [
      [
        "nexaris-spring",
        0.35,
        40,
        0.2,
        "murkfin:64 glassscale:24 astral-koi:5 celestial-salamander:3 supreme-flounder:0.5 emerald-catfish:12 cinder-minnow:2",
      ],
      [
        "kinetic-reservoir",
        0.3,
        35,
        0.2,
        "bog-shrimp:60 curse-toad:22 plague-shrimp:18 servo-carp:6 decay-spine:5 grave-steel-serpent:0.3 atomic-crab:1.5",
      ],
      [
        "desolate-strait",
        0.25,
        30,
        0.15,
        "bog-shrimp:30 plague-shrimp:24 decay-spine:6 frost-goby:45 shade-claw:8 ghost-kraken:0.25 sawfish-wraith:0.8 vortex-hydra:0.03",
      ],
      [
        "spectral-sea",
        0.2,
        25,
        0.15,
        "emerald-catfish:45 frost-goby:35 shade-claw:12 plasma-squid:4 thermal-ray:0.6 ferrite-leviathan:0.12 illusion-fang:0.15 vortex-hydra:0.03 aether-whale:3.5",
      ],
    ],
  );

  for (const id of bound.catches.keys()) own(game, id);
  const selectable = setup.getFishingSetupOptions(
    1,
    player(game).gold,
    game.db,
  )!.baits;
  assert.deepEqual(selectable.map(({ name }) => name).sort(), [
    "Bog Shrimp",
    "Frost Goby",
    "Glassscale",
    "Murkfin",
  ]);
  assert.equal(select(game, "bait", "astral-koi", 0), "invalid");
});

test("production setup gates, affinities and Luck affect the reviewed targets", (t) => {
  const game = fixture(t);
  const bound = catalog.loadProductionFishingCatalog(game.db);
  const pool = (
    habitatId: string,
    baitId: string | null = null,
    rod = "simple-fishing-rod",
    luckBonus = 0,
  ) =>
    new Map(
      getFishingCastProbabilities(bound.ecology, {
        habitatId,
        baitId,
        rod: bound.rods.get(rod)!.effects,
        hook: {},
        ordinaryCatches: 0,
        luckBonus,
      }).outcomes.map(({ creatureId, conditionalProbability }) => [
        creatureId,
        conditionalProbability,
      ]),
    );
  for (const habitat of fishingHabitats) {
    const starter = pool(habitat.id);
    assert.ok(starter.size > 0);
    for (const { creatureId } of habitat.population) {
      const definition = fishingCreatures.find(({ id }) => id === creatureId)!;
      assert.equal(
        starter.has(creatureId),
        definition.requirements?.length === 0,
      );
    }
  }

  for (const [habitat, bait, rod, targets] of [
    ["kinetic-reservoir", "magnetic-transistor", undefined, ["servo-carp"]],
    ["kinetic-reservoir", "rot-shrimp", undefined, ["decay-spine"]],
    ["desolate-strait", "rot-shrimp", undefined, ["decay-spine"]],
    [
      "spectral-sea",
      null,
      "reinforced-rod",
      ["plasma-squid", "thermal-ray", "ferrite-leviathan"],
    ],
    ["spectral-sea", "amplified-lure", undefined, ["aether-whale"]],
  ] as const) {
    const before = pool(habitat);
    const after = pool(habitat, bait, rod);
    assert.deepEqual(
      [...after.keys()].filter((id) => !before.has(id)).sort(),
      [...targets].sort(),
    );
    for (const id of before.keys()) assert.ok(after.has(id));
  }
  for (const [habitat, bait, targets] of [
    ["nexaris-spring", "murkfin", ["celestial-salamander", "emerald-catfish"]],
    ["kinetic-reservoir", "glassscale", ["grave-steel-serpent"]],
    ["kinetic-reservoir", "bog-shrimp", ["plague-shrimp"]],
    ["desolate-strait", "bog-shrimp", ["plague-shrimp", "shade-claw"]],
    ["desolate-strait", "frost-goby", ["shade-claw", "ghost-kraken"]],
    [
      "nexaris-spring",
      "elemental-flies",
      ["astral-koi", "celestial-salamander"],
    ],
    ["spectral-sea", "elemental-flies", ["frost-goby"]],
  ] as const) {
    const before = pool(habitat);
    const after = pool(habitat, bait);
    assert.equal(after.size, before.size);
    for (const target of targets)
      assert.ok(after.get(target)! > before.get(target)!);
  }
  assert.equal(
    pool("kinetic-reservoir", "glassscale").has("servo-carp"),
    false,
  );
  assert.equal(
    pool("spectral-sea", "elemental-flies").has("plasma-squid"),
    false,
  );

  const base = pool("spectral-sea", "amplified-lure", "reinforced-rod");
  const lucky = pool("spectral-sea", "amplified-lure", "reinforced-rod", 0.667);
  const lens = game.db
    .select()
    .from(items)
    .where(eq(items.name, "Surveyor Lens"))
    .get()!;
  game.db
    .insert(inventory)
    .values({ userId: 1, itemId: lens.id, quantity: 1 })
    .run();
  game.db.update(users).set({ exp: 6_300, equippedAccessoryId: lens.id }).run();
  const wearer = player(game);
  const gear = equipment.getEquippedAptitudeBonuses(wearer, game.db);
  assert.equal(gear.ranks.luck, 4);
  assert.equal(gear.direct.luck, 500);
  const lensPool = pool(
    "spectral-sea",
    "amplified-lure",
    "reinforced-rod",
    getAptitudeEffects(wearer, gear).rareRewardBonus,
  );
  assert.ok(lensPool.get("frost-goby")! < base.get("frost-goby")!);
  assert.ok(
    fishingCreatures.some(
      ({ id, benefitsFromLuck }) =>
        benefitsFromLuck && (lensPool.get(id) ?? 0) > (base.get(id) ?? 0),
    ),
  );
  for (const target of ["ferrite-leviathan", "aether-whale"]) {
    assert.ok(lucky.get(target)! < base.get(target)!);
    assert.ok(
      Math.abs(
        lucky.get(target)! / lucky.get("frost-goby")! -
          base.get(target)! / base.get("frost-goby")!,
      ) < 1e-12,
    );
  }
});

function productionSetup(
  game: Game,
  habitatId: string,
  baitId: string | null = null,
  hookId = "iron-hook",
) {
  own(game, "simple-fishing-rod");
  own(game, hookId);
  game.db
    .insert(fishingState)
    .values({
      userId: 1,
      habitatId,
      rodId: "simple-fishing-rod",
      hookId,
      baitId,
    })
    .run();
}

function productionCast(
  game: Game,
  habitatId: string,
  expectedRevision: number,
  ...rolls: number[]
) {
  const random = rolls.values();
  const result = cast.castFishingLine(
    game.db,
    1,
    { habitatId, expectedRevision, day: date },
    catalog.loadProductionFishingCatalog,
    {
      now: () => new Date(date + "T17:00:00Z"),
      random: () => {
        const roll = random.next();
        assert.equal(roll.done, false, "unexpected draw");
        return roll.value;
      },
    },
  );
  assert.equal(random.next().done, true, "unused draw");
  return result;
}

test("ordinary casts commit the reviewed fish and XP in all four habitats", (t) => {
  for (const [habitat, fish, xp, bonus] of [
    ["nexaris-spring", "murkfin", 3, 5],
    ["kinetic-reservoir", "bog-shrimp", 3, 5],
    ["desolate-strait", "frost-goby", 3, 5],
    ["spectral-sea", "emerald-catfish", 8, 15],
  ] as const) {
    const game = fixture(t);
    productionSetup(game, habitat);
    const result = productionCast(game, habitat, 0, 0, 0.999);
    assert.ok(result.status === "committed");
    assert.deepEqual(result.receipt.outcome, {
      kind: "caught",
      creatureId: fish,
      itemId: row(game, fish).id,
      quantity: 1,
      xpEarned: xp + bonus,
      catchXpEarned: xp,
      discoveryBonusXp: bonus,
      discovery: {
        firstSpecies: true,
        firstHabitat: true,
        unlocked: ["identification"],
      },
      levelsGained: 0,
    });
    assert.deepEqual(productionCast(game, habitat, 0), {
      status: "replay",
      receipt: result.receipt,
    });
    assert.equal(player(game).exp, xp + bonus);
    assert.equal(qty(game, fish), 1);
    assert.equal(
      game.db.select().from(fishingAbundance).get()?.ordinaryCatches,
      1,
    );
  }
});

test("a purchased fish joins the catch stack, and selling the last bait exhausts the selection", (t) => {
  const game = fixture(t);
  const habitat = "nexaris-spring";
  productionSetup(game, habitat, "murkfin", "retention-hook");
  assert.equal(buy(game, "murkfin"), "success");
  assert.equal(player(game).exp, 0);
  assert.equal(cast.getFishingCastState(game.db, 1)?.latestReceipt, null);
  assert.equal(game.db.select().from(fishingAbundance).get(), undefined);
  const catchResult = productionCast(game, habitat, 0, 0, 0.999, 0);
  assert.ok(catchResult.status === "committed");
  assert.equal(catchResult.receipt.bait, "preserve");
  assert.equal(qty(game, "murkfin"), 2);
  const miss = productionCast(game, habitat, 1, 0.99, 0.25);
  assert.ok(miss.status === "committed");
  assert.equal(miss.receipt.bait, "consume");
  assert.equal(qty(game, "murkfin"), 1);
  assert.equal(sell(game, "murkfin"), "success");
  assert.deepEqual(productionCast(game, habitat, 2), {
    status: "bait-exhausted",
  });
});

test("full-stack releases and encounter handoffs leave ordinary rewards and depletion untouched", (t) => {
  for (const [habitat, bait, creatureId, kind] of [
    ["nexaris-spring", null, "murkfin", "released"],
    ["kinetic-reservoir", null, "grave-steel-serpent", "hostile"],
    ["spectral-sea", "amplified-lure", "aether-whale", "peaceful"],
  ] as const) {
    const game = fixture(t);
    productionSetup(game, habitat, bait);
    if (bait) own(game, bait);
    if (kind === "released") own(game, "murkfin", Number.MAX_SAFE_INTEGER);
    const rolls =
      kind === "released"
        ? [0, 0.999]
        : kind === "peaceful"
          ? [0, 0.01, 0.9]
          : [0, 0];
    const result = productionCast(game, habitat, 0, ...rolls);
    assert.ok(result.status === "committed");
    assert.equal(result.receipt.outcome.kind, kind);
    assert.ok("creatureId" in result.receipt.outcome);
    assert.equal(result.receipt.outcome.creatureId, creatureId);
    assert.equal(player(game).exp, kind === "peaceful" ? 500 : 0);
    assert.equal(game.db.select().from(fishingAbundance).get(), undefined);
    assert.equal(
      cast.getFishingCastState(game.db, 1)?.pendingHostileRevision,
      kind === "hostile" ? 1 : null,
    );
    assert.equal(
      game.db.select().from(inventory).all().length,
      kind === "released" ? 3 : 2,
    );
    const before = cast.getFishingCastState(game.db, 1);
    seed(game.file);
    assert.deepEqual(cast.getFishingCastState(game.db, 1), before);
  }
});

test("refreshing signature buyback preserves owned stacks and keeps all five drops out of merchant stock", (t) => {
  const game = fixture(t);
  const prices = {
    "grave-steel-gauntlets": 50,
    "krakens-grasp": 100,
    "illusion-fangblade": 125,
    "ferrite-carapace": 150,
    "vortex-hydra-helm": 175,
  };
  for (const [key, sellPrice] of Object.entries(prices)) {
    const item = row(game, key);
    assert.equal(item.price, null);
    assert.equal(item.sellPrice, sellPrice);
    assert.equal(buy(game, key), "invalid");
    own(game, key);
    game.db
      .update(items)
      .set({ sellPrice: null })
      .where(eq(items.id, item.id))
      .run();
  }
  const stacks = () =>
    game.db.select().from(inventory).orderBy(inventory.id).all();
  const before = stacks();
  const validate = () => catalog.validateProductionFishingCatalog(game.db);
  assert.throws(validate, /Invalid aquatic signature equipment/);
  seed(game.file);
  assert.doesNotThrow(validate);
  assert.deepEqual(stacks(), before);
  for (const [key, sellPrice] of Object.entries(prices)) {
    assert.equal(row(game, key).sellPrice, sellPrice);
    assert.equal(qty(game, key), 1);
  }
  for (const change of [{ sellPrice: 101 }, { price: 200 }]) {
    game.db
      .update(items)
      .set({ sellPrice: 100, ...change })
      .where(eq(items.fishingKey, "krakens-grasp"))
      .run();
    assert.throws(
      validate,
      /Invalid aquatic signature equipment for krakens-grasp/,
    );
  }
});

test("Kraken's Grasp respects stack protection and reserves the equipped copy in both sale paths", (t) => {
  const game = fixture(t, 0);
  const key = "krakens-grasp";
  const { id } = row(game, key);
  own(game, key);
  const protect = (value: boolean) =>
    bags.setInventoryProtection(1, id, value, game.db).kind;
  assert.equal(protect(true), "saved");
  assert.ok(bags.grantInventoryItem(game.db, 1, id));
  assert.equal(sell(game, key), "protected");
  assert.equal(sellAll(game), "empty");
  assert.equal(qty(game, key), 2);
  assert.equal(player(game).gold, 0);

  assert.equal(protect(false), "saved");
  game.db.update(users).set({ exp: 100_000, equippedAccessoryId: id }).run();
  assert.equal(sell(game, key, 2), "equipped");
  const buyer = purchases.purchaseBuyer(1, "test");
  const order = manual.reviewManualSale(
    buyer,
    manual.manualSaleForm(buyer),
    [{ itemId: id, quantity: 1 }],
    game.db,
  );
  assert.ok(typeof order !== "string");
  const confirm = () =>
    manual.finishManualSale(buyer, order.id, "confirm", game.db);
  assert.equal(confirm(), "success");
  assert.equal(confirm(), "success");
  assert.equal(qty(game, key), 1);
  assert.equal(player(game).gold, 100);
  assert.ok(bags.grantInventoryItem(game.db, 1, id));
  assert.equal(sellAll(game), "success");
  assert.equal(sellAll(game), "empty");
  assert.equal(qty(game, key), 1);
  assert.equal(player(game).equippedAccessoryId, id);
  assert.equal(player(game).gold, 200);
});

test("aquatic signature equipment rejects explicit modifiers that override its catalog effect", (t) => {
  const game = fixture(t);
  const validate = () => catalog.validateProductionFishingCatalog(game.db);
  const signature = eq(items.fishingKey, "grave-steel-gauntlets");
  assert.doesNotThrow(validate);

  // Both lists override the approved +5 Defense, even with the legacy fields intact.
  for (const equipmentModifiers of [
    [{ effect: "defense", value: 50 }] as const,
    [],
  ]) {
    game.db
      .update(items)
      .set({ equipmentModifiers: [...equipmentModifiers] })
      .where(signature)
      .run();
    assert.throws(
      validate,
      /Invalid aquatic signature equipment for grave-steel-gauntlets/,
    );
  }
});

test("a conflicting binding aborts the full seed refresh", (t) => {
  const game = fixture(t);
  game.db
    .update(items)
    .set({ fishingKey: "unreviewed-fish" })
    .where(eq(items.fishingKey, "thermal-ray"))
    .run();
  assert.throws(
    () => catalog.validateProductionFishingCatalog(game.db),
    /Missing fishing item.*thermal-ray/,
  );
  game.db
    .update(items)
    .set({ description: "Before failed refresh" })
    .where(eq(items.fishingKey, "iron-hook"))
    .run();
  const before = game.db.select().from(items).orderBy(items.id).all();
  const result = spawnSync(
    process.execPath,
    ["--import", "tsx", path.join(root, "src/db/seed.ts")],
    {
      cwd: root,
      env: { ...process.env, DATABASE_URL: game.file },
      encoding: "utf8",
    },
  );
  assert.equal(result.status, 1);
  assert.match(result.stderr, /UNIQUE constraint failed: items.name/);
  assert.deepEqual(
    game.db.select().from(items).orderBy(items.id).all(),
    before,
  );
});

function castTarget(game: Game, creatureId: string, revision: number) {
  const state = cast.getFishingCastState(game.db, 1)!;
  const { ecology, rods, hooks } = catalog.loadProductionFishingCatalog(
    game.db,
  );
  const odds = getFishingCastProbabilities(ecology, {
    habitatId: state.habitatId!,
    rod: rods.get(state.rodId!)!.effects,
    hook: hooks.get(state.hookId!)!.effects,
    baitId: state.baitId,
    ordinaryCatches: 0,
    luckBonus: 0,
  });
  const index = odds.outcomes.findIndex(
    (outcome) => outcome.creatureId === creatureId,
  );
  assert.ok(index >= 0, `eligible target ${creatureId}`);
  const roll =
    (odds.outcomes[index].selectionCutoff +
      (odds.outcomes[index - 1]?.selectionCutoff ?? 0)) /
    2;
  const result = productionCast(
    game,
    state.habitatId!,
    revision,
    0,
    roll,
    ...(state.baitId ? [0.99] : []),
  );
  assert.equal(result.status, "committed");
  return result.receipt;
}

test("hostile discovery survives reopening, day rollover and zero-HP release", (t) => {
  const game = fixture(t);
  productionSetup(game, "nexaris-spring", "hunters-scent");
  own(game, "hunters-scent");
  assert.equal(castTarget(game, "cinder-minnow", 0).outcome.kind, "hostile");
  const pending = encounters.getPendingAquaticEncounter(game.db, 1)!;
  assert.equal(pending.name, "Cinder Minnow");
  assert.match(pending.message, /frenzy/);
  assert.equal(pending.maxHp, 20);
  assert.ok(!("enemy" in pending));
  assert.equal(encounters.getPendingAquaticEncounter(game.db, 2), null);
  assert.deepEqual(
    encounters.resolveAquaticEncounter(game.db, 2, 1, "release"),
    { status: "stale" },
  );
  assert.equal(select(game, "rod", "axe-rod", 1), "hostile-pending");
  game.db.update(users).set({ hp: 0 }).run();
  const reopened = open(game.file);
  t.after(() => reopened.sqlite.close());
  assert.deepEqual(
    encounters.getPendingAquaticEncounter(reopened.db, 1),
    pending,
  );
  const nextDay = "2026-12-16";
  assert.deepEqual(
    cast.castFishingLine(
      reopened.db,
      1,
      { habitatId: "nexaris-spring", expectedRevision: 1, day: nextDay },
      catalog.loadProductionFishingCatalog,
      {
        now: () => new Date(nextDay + "T17:00:00Z"),
        random: () => assert.fail("pending cast rolled"),
      },
    ),
    { status: "hostile-pending" },
  );
  assert.deepEqual(
    encounters.resolveAquaticEncounter(reopened.db, 1, 1, "engage"),
    { status: "zero-hp" },
  );
  const before = player(game);
  const release = encounters.resolveAquaticEncounter(
    reopened.db,
    1,
    "1",
    "release",
  );
  assert.equal(release.status, "resolved");
  assert.equal(
    encounters.resolveAquaticEncounter(game.db, 1, 1, "engage").status,
    "replay",
  );
  assert.deepEqual(player(game), before);
  assert.equal(encounters.getPendingAquaticEncounter(game.db, 1), null);
  assert.equal(
    game.db.select().from(fishingObservations).get()!.status,
    "released",
  );
  assert.equal(game.db.select().from(fishingAbundance).get(), undefined);
  assert.equal(
    bags.getInventoryQuantity(game.db, 1, row(game, "hunters-scent").id),
    0,
  );
  assert.equal(select(game, "bait", null, 1), "selected");
});

test("aquatic combat commits current HP and gear, scoped modifiers, first XP, and signature loot once", (t) => {
  const game = fixture(t);
  productionSetup(game, "kinetic-reservoir", "hunters-scent");
  own(game, "axe-rod");
  own(game, "hunters-scent", 3);
  assert.equal(select(game, "rod", "axe-rod", 0), "selected");
  castTarget(game, "grave-steel-serpent", 1);
  const saved = game.db.select().from(fishingObservations).get()!;
  assert.equal(saved.encounter?.enemy.attackPower, 15);
  assert.equal(saved.encounter?.playerModifiers.attackPower, 3);
  assert.equal(
    bags.consumeInventoryUnit(game.db, 1, row(game, "axe-rod").id),
    false,
  );
  const sword = game.db
    .select()
    .from(items)
    .where(eq(items.name, "Sword +9"))
    .get()!;
  assert.ok(bags.grantInventoryItem(game.db, 1, sword.id));
  game.db
    .update(users)
    .set({
      exp: Number.MAX_SAFE_INTEGER - 170,
      hp: 195,
      equippedWeaponId: sword.id,
    })
    .run();
  game.db
    .update(items)
    .set({
      equipmentModifiers: [
        { effect: "attack_power", value: sword.effectValue! },
        { effect: "arcane_surge_chance_bonus", value: 500 },
      ],
    })
    .where(eq(items.id, sword.id))
    .run();
  game.db.update(users).set({ characterClass: "caster" }).run();
  const stats = equipment.getEffectiveStats(player(game), game.db);
  const enhancedRoll = () => {
    const rolls = [0, 0, 0, 0.22];
    return { random: () => rolls.shift() ?? 0 };
  };
  game.sqlite.exec(
    "CREATE TRIGGER reject_aquatic_resolution BEFORE UPDATE ON fishing_observations BEGIN SELECT RAISE(IGNORE); END",
  );
  const before = player(game);
  assert.throws(
    () =>
      encounters.resolveAquaticEncounter(
        game.db,
        1,
        2,
        "engage",
        enhancedRoll(),
      ),
    /Could not save/,
  );
  assert.deepEqual(player(game), before);
  assert.equal(encounters.getPendingAquaticEncounter(game.db, 1)?.revision, 2);
  const gauntlets = row(game, "grave-steel-gauntlets");
  assert.equal(bags.getInventoryQuantity(game.db, 1, gauntlets.id), 0);
  game.sqlite.exec("DROP TRIGGER reject_aquatic_resolution");
  const result = encounters.resolveAquaticEncounter(
    game.db,
    1,
    2,
    "engage",
    enhancedRoll(),
  );
  assert.equal(result.status, "resolved");
  assert.equal(result.outcome, "win");
  assert.equal(result.reward.battle?.startingPlayerHp, 195);
  const firstHit = result.reward.battle?.battleLog.find(
    (entry) => entry.type === "attack",
  );
  assert.ok(firstHit?.passiveEffects?.some(({ id }) => id === "arcane-surge"));
  assert.equal(result.reward.xp, 170);
  assert.equal(result.reward.firstBonusXp, 15);
  assert.equal(getFishingJournal(game.db, 1).defeated, 1);
  assert.equal(
    getFishingJournalEntry(game.db, 1, "grave-steel-serpent")?.configurations[0]
      .victories,
    1,
  );
  assert.deepEqual(result.reward.drop, {
    key: gauntlets.fishingKey,
    granted: true,
  });
  assert.equal(bags.getInventoryQuantity(game.db, 1, gauntlets.id), 1);
  assert.equal(player(game).exp, Number.MAX_SAFE_INTEGER);
  assert.deepEqual(equipment.getEffectiveStats(player(game), game.db), stats);
  assert.equal(
    encounters.resolveAquaticEncounter(game.db, 1, 2, "release", enhancedRoll())
      .status,
    "replay",
  );
  game.db
    .update(users)
    .set({ exp: Number.MAX_SAFE_INTEGER - 1000, hp: 195 })
    .run();
  game.db
    .update(inventory)
    .set({ quantity: Number.MAX_SAFE_INTEGER })
    .where(eq(inventory.itemId, gauntlets.id))
    .run();
  castTarget(game, "grave-steel-serpent", 2);
  const repeat = encounters.resolveAquaticEncounter(
    game.db,
    1,
    3,
    "engage",
    enhancedRoll(),
  );
  assert.equal(repeat.status, "resolved");
  assert.equal(repeat.outcome, "win");
  assert.equal(repeat.reward.xp, 155);
  assert.equal(repeat.reward.firstBonusXp, 0);
  assert.equal(repeat.reward.drop?.granted, false);
  assert.equal(game.db.select().from(fishingObservations).all().length, 2);
  assert.ok(
    !emporium
      .getEmporiumPurchaseItems(1, game.db)
      .some(({ id }) => id === gauntlets.id),
  );
});

test("Aether Whale sightings pay lifetime XP once, independently of replaced receipts", (t) => {
  const game = fixture(t);
  productionSetup(game, "spectral-sea", "amplified-lure");
  own(game, "amplified-lure", 4);
  const first = castTarget(game, "aether-whale", 0);
  assert.equal(first.outcome.kind, "peaceful");
  assert.equal(first.outcome.firstSighting, true);
  assert.equal(first.outcome.xpEarned, 500);
  assert.equal(productionCast(game, "spectral-sea", 0).status, "replay");
  assert.equal(player(game).exp, 500);
  assert.equal(
    productionCast(game, "spectral-sea", 1, 0.99, 0.99).status,
    "committed",
  );
  game.db
    .update(users)
    .set({ exp: Number.MAX_SAFE_INTEGER - 20 })
    .run();
  const repeat = castTarget(game, "aether-whale", 2);
  assert.equal(repeat.outcome.kind, "peaceful");
  assert.equal(repeat.outcome.xpEarned, 20);
  assert.equal(repeat.outcome.firstSighting, false);
  assert.equal(player(game).exp, Number.MAX_SAFE_INTEGER);
  assert.equal(encounters.getPendingAquaticEncounter(game.db, 1), null);
  assert.deepEqual(
    game.db
      .select()
      .from(fishingObservations)
      .all()
      .map(({ status, reward }) => [status, reward?.xp]),
    [
      ["sighted", 500],
      ["sighted", 20],
    ],
  );
});

test("loss and draw each clear the encounter and give no rewards", (t) => {
  for (const outcome of ["loss", "draw"] as const) {
    const game = fixture(t);
    productionSetup(game, "nexaris-spring");
    game.db
      .update(users)
      .set({ hp: outcome === "loss" ? 1 : 25 })
      .run();
    castTarget(game, "cinder-minnow", 0);
    if (outcome === "draw") {
      // Force a very slow enemy with more HP than 1,000 attacks can remove.
      game.sqlite.exec(
        "UPDATE fishing_observations SET encounter = json_set(encounter, '$.enemy.hp', 100000, '$.enemy.speed', 1, '$.enemy.attackPower', 1)",
      );
      // The shared engine has minimum one damage, so a player at normal HP
      // cannot draw a 1,000-action battle against a similarly paced opponent.
      game.db
        .update(users)
        .set({ hp: 322, exp: Number.MAX_SAFE_INTEGER })
        .run();
    }
    const before = player(game);
    const result = encounters.resolveAquaticEncounter(game.db, 1, 1, "engage", {
      random: () => 0.99,
    });
    assert.equal(result.status, "resolved");
    assert.equal(result.outcome, outcome);
    const entry = getFishingJournalEntry(game.db, 1, "cinder-minnow")!;
    assert.equal(entry.observations, 1);
    assert.equal(entry.outcomes[outcome === "loss" ? "defeats" : "draws"], 1);
    assert.equal(result.reward.xp, 0);
    assert.equal(result.reward.gold, 0);
    assert.equal(player(game).exp, before.exp);
    assert.equal(encounters.getPendingAquaticEncounter(game.db, 1), null);
    assert.equal(
      cast.getFishingCastState(game.db, 1)?.pendingHostileRevision,
      null,
    );
  }
});

test("two database connections can resolve an encounter only once", async (t) => {
  const game = fixture(t);
  productionSetup(game, "nexaris-spring");
  castTarget(game, "cinder-minnow", 0);
  const answers = await race(t, game, [
    { kind: "engage" },
    { kind: "release" },
  ]);
  assert.deepEqual(answers.sort(), ["replay", "resolved"]);
  const row = game.db.select().from(fishingObservations).get()!;
  assert.ok(row.status === "released" || row.status === "win");
  assert.equal(player(game).exp, row.status === "win" ? 57 : 0);
});

test("cast and Ruins entry serialize", async (t) => {
  const game = fixture(t);
  productionSetup(game, "nexaris-spring");
  const [castStatus] = await race(t, game, [
    { kind: "hostile-cast" },
    { kind: "enter" },
  ]);
  const pending = encounters.getPendingAquaticEncounter(game.db, 1);
  if (castStatus === "in-expedition") {
    assert.equal(pending, null);
    assert.notEqual(player(game).ruinsTile, null);
    return;
  }
  assert.equal(castStatus, "committed");
  assert.ok(pending);
  assert.equal(player(game).ruinsTile, null);
});

test("a pending encounter blocks V2 casting, Dominion training and Ruins entry", async (t) => {
  const game = fixture(t);
  productionSetup(game, "nexaris-spring");
  castTarget(game, "cinder-minnow", 0);
  const [{ trainAgainstDummy }, { actInRuins }] = await Promise.all([
    import("../src/services/combat/training.js"),
    import("../src/services/ruins/ruins.js"),
  ]);
  const playerBefore = player(game);
  assert.equal(
    cast.castFishingLine(
      game.db,
      1,
      {
        habitatId: "nexaris-spring",
        expectedRevision: 1,
        day: date,
      },
      catalog.loadProductionFishingCatalog,
      { now: () => new Date(`${date}T18:00:00Z`) },
    ).status,
    "hostile-pending",
  );
  assert.equal(trainAgainstDummy(1, 1, game.db), null);
  assert.deepEqual(actInRuins(1, 0, { kind: "enter" }, game.db), {
    message: "Resolve your fishing encounter before entering The Ruins.",
  });
  assert.deepEqual(player(game), playerBefore);
});

test("migration and repeat seed restore one pre-F2.5 pending handoff from its receipt", (t) => {
  const legacy = copyMigrationsThrough(24);
  const game = open(path.join(legacy, "pending.sqlite"));
  t.after(() => game.sqlite.close());
  migrate(game.db, { migrationsFolder: legacy });
  game.sqlite.exec(`
    INSERT INTO users (id, name, email, password_hash) VALUES (1, 'Legacy Hunter', 'legacy-hunter@example.test', 'fixture');
    INSERT INTO items (id, name, description, type, fishing_key) VALUES
      (41, 'Simple Fishing Rod', 'Rod', 'fishing-rod', 'simple-fishing-rod'),
      (42, 'Iron Hook', 'Hook', 'fishing-hook', 'iron-hook');
    INSERT INTO inventory (user_id, item_id, quantity) VALUES (1,41,1), (1,42,1);
  `);
  const habitatId = "kinetic-reservoir";
  const originalSetup = {
    habitatId,
    rodId: "simple-fishing-rod",
    hookId: "iron-hook",
    baitId: null,
  };
  game.db
    .insert(fishingState)
    .values({
      userId: 1,
      ...originalSetup,
      revision: 4,
      pendingHostileRevision: 4,
      latestReceipt: {
        version: 1,
        revision: 4,
        day: date,
        setup: originalSetup,
        bait: "unbaited",
        outcome: { kind: "hostile", creatureId: "grave-steel-serpent" },
      },
    })
    .run();
  const previous = cast.getFishingCastState(game.db, 1);
  migrate(game.db, { migrationsFolder: migrations });
  seed(game.file);
  seed(game.file);
  const rows = game.db.select().from(fishingObservations).all();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].creatureId, "grave-steel-serpent");
  assert.equal(rows[0].createdAt, null);
  assert.equal(
    getFishingJournalEntry(game.db, 1, "grave-steel-serpent")?.firstDay,
    null,
  );
  assert.deepEqual(cast.getFishingCastState(game.db, 1), previous);
  assert.equal(
    encounters.resolveAquaticEncounter(game.db, 1, 4, "release").status,
    "resolved",
  );
});

test("ordinary Journal rewards and stages follow all five rarity schedules", (t) => {
  for (const [
    creature,
    rod,
    habitat,
    baseXp,
    bonus,
    ecologyAt,
    targetingAt,
  ] of [
    ["murkfin", "simple-fishing-rod", "nexaris-spring", 3, 5, 3, 5],
    ["glassscale", "simple-fishing-rod", "nexaris-spring", 8, 15, 2, 4],
    ["astral-koi", "simple-fishing-rod", "nexaris-spring", 15, 40, 2, 3],
    ["supreme-flounder", "simple-fishing-rod", "nexaris-spring", 40, 100, 2, 2],
    ["thermal-ray", "reinforced-rod", "spectral-sea", 100, 250, 1, 1],
  ] as const) {
    const game = fixture(t);
    productionSetup(game, habitat);
    if (rod === "reinforced-rod") {
      own(game, rod);
      game.db.update(fishingState).set({ rodId: rod }).run();
    }
    const initialXp = player(game).exp;
    for (let count = 1; count <= targetingAt + 1; count++) {
      const outcome = castTarget(game, creature, count - 1).outcome;
      assert.equal(outcome.kind, "caught");
      assert.equal(outcome.catchXpEarned, baseXp);
      assert.equal(outcome.discoveryBonusXp, count === 1 ? bonus : 0);
      assert.equal(outcome.xpEarned, baseXp + (count === 1 ? bonus : 0));
      assert.equal(player(game).exp, initialXp + count * baseXp + bonus);
      assert.deepEqual(outcome.discovery, {
        firstSpecies: count === 1,
        firstHabitat: count === 1,
        unlocked: [
          ...(count === 1 ? ["identification"] : []),
          ...(count === ecologyAt ? ["ecology"] : []),
          ...(count === targetingAt ? ["targeting"] : []),
        ],
      });
      const entry = getFishingJournalEntry(game.db, 1, creature)!;
      assert.equal(entry.observations, count);
      assert.equal(Boolean(entry.ecology), count >= ecologyAt);
      assert.equal(Boolean(entry.targeting), count >= targetingAt);
      assert.equal(entry.firstDay, date);
      assert.equal(entry.configurations.length, 1);
      assert.equal(entry.configurations[0].count, count);
    }
  }
});

test("discovery stays private and habitat-specific and configurations survive inventory loss", (t) => {
  const game = fixture(t);
  const bogShrimp = "bog-shrimp";
  assert.equal(buy(game, bogShrimp), "success");
  assert.equal(getFishingJournal(game.db, 1).overall.discovered, 0);
  productionSetup(game, "kinetic-reservoir", bogShrimp);
  own(game, "axe-rod");
  own(game, "retention-hook");
  game.db
    .update(fishingState)
    .set({ rodId: "axe-rod", hookId: "retention-hook" })
    .run();
  const first = castTarget(game, bogShrimp, 0).outcome;
  assert.equal(first.kind, "caught");
  assert.equal(first.discoveryBonusXp, 5);
  const afterFirst = getFishingJournal(game.db, 1);
  assert.deepEqual(afterFirst.overall, { discovered: 1, total: 24 });
  assert.equal(afterFirst.habitats[1].progress.discovered, 1);
  assert.equal(afterFirst.habitats[2].progress.discovered, 0);
  assert.ok(!JSON.stringify(afterFirst.habitats[2]).includes(bogShrimp));
  const filtered = getFishingJournal(game.db, 1, {
    classification: "ordinary",
  });
  assert.deepEqual(
    filtered.habitats.map(({ entries }) => entries.length),
    [0, 1, 0, 0],
  );

  game.db
    .update(fishingState)
    .set({
      habitatId: "desolate-strait",
      baitId: null,
      rodId: "simple-fishing-rod",
      hookId: "iron-hook",
    })
    .run();
  const next = castTarget(game, bogShrimp, 1).outcome;
  assert.equal(next.kind, "caught");
  assert.deepEqual(next.discovery, {
    firstSpecies: false,
    firstHabitat: true,
    unlocked: [],
  });
  assert.equal(next.discoveryBonusXp, 0);
  const another = open(game.file);
  t.after(() => another.sqlite.close());
  assert.equal(sell(game, bogShrimp, 2), "success");

  const before = player(game);
  const entry = getFishingJournalEntry(another.db, 1, bogShrimp)!;
  assert.equal(entry.observations, 2);
  assert.deepEqual(
    entry.configurations.map(({ habitat, rod, hook, bait }) => [
      habitat,
      rod,
      hook,
      bait,
    ]),
    [
      ["Desolate Strait", "Simple Fishing Rod", "Iron Hook", "Unbaited"],
      ["Kinetic Reservoir", "Axe Rod", "Retention Hook", "Bog Shrimp"],
    ],
  );
  assert.deepEqual(entry.habitats.sort(), [
    "Desolate Strait",
    "Kinetic Reservoir",
  ]);
  assert.equal(getFishingJournalEntry(another.db, 2, bogShrimp), null);
  assert.equal(getFishingJournal(another.db, 2).overall.discovered, 0);
  assert.deepEqual(player(game), before, "Journal reads must never award XP");
});

test("the Journal groups hostile outcomes and sightings without counting a resolution twice", (t) => {
  const game = fixture(t);
  productionSetup(game, "nexaris-spring");
  for (let revision = 0; revision < 5; revision++) {
    const receipt = castTarget(game, "cinder-minnow", revision);
    assert.equal(receipt.outcome.kind, "hostile");
    assert.equal(receipt.outcome.discovery.firstSpecies, revision === 0);
    const pending = getFishingJournalEntry(game.db, 1, "cinder-minnow")!;
    assert.equal(pending.observations, revision + 1);
    if (revision < 4) {
      const resolution = encounters.resolveAquaticEncounter(
        game.db,
        1,
        receipt.revision,
        "release",
      );
      assert.equal(resolution.status, "resolved");
    }
  }
  const entry = getFishingJournalEntry(game.db, 1, "cinder-minnow")!;
  assert.deepEqual(entry.outcomes, {
    victories: 0,
    defeats: 0,
    draws: 0,
    releases: 4,
  });
  assert.equal(entry.configurations[0].count, 5);
  assert.ok(entry.targeting);
  assert.equal(getFishingJournal(game.db, 1).defeated, 0);

  const whale = fixture(t);
  productionSetup(whale, "spectral-sea", "amplified-lure");
  own(whale, "amplified-lure", 2);
  castTarget(whale, "aether-whale", 0);
  castTarget(whale, "aether-whale", 1);
  assert.equal(
    getFishingJournalEntry(whale.db, 1, "aether-whale")?.observations,
    2,
  );
  assert.equal(player(whale).exp, 600);
});

test("0026 preserves F2.5 observations and ignores old catches and owned items", (t) => {
  const legacy = copyMigrationsThrough(25);
  const game = open(path.join(legacy, "observed.sqlite"));
  t.after(() => game.sqlite.close());
  migrate(game.db, { migrationsFolder: legacy });
  game.sqlite.exec(`
    INSERT INTO users (id, name, email, password_hash, exp) VALUES (1, 'Journal Angler', 'journal-angler@example.test', 'fixture', 500);
    INSERT INTO items (id, name, description, type, fishing_key) VALUES (41, 'Murkfin', 'Fish', 'fish', 'murkfin'), (42, 'Emerald Catfish', 'Fish', 'fish', 'emerald-catfish');
    INSERT INTO inventory (user_id, item_id, quantity) VALUES (1, 41, 4);
  `);
  const setup = {
    habitatId: "spectral-sea",
    rodId: "simple-fishing-rod",
    hookId: "iron-hook",
    baitId: "amplified-lure",
  };
  const timestamp = date + "T17:00:00Z";
  game.db
    .insert(fishingObservations)
    .values({
      userId: 1,
      revision: 1,
      creatureId: "aether-whale",
      habitatId: setup.habitatId,
      setup,
      status: "sighted",
      createdAt: timestamp,
      resolvedAt: timestamp,
      reward: { xp: 500, firstBonusXp: 400, gold: 0 },
    })
    .run();
  game.db
    .insert(fishingState)
    .values({
      userId: 1,
      ...setup,
      revision: 2,
      latestReceipt: {
        version: 1,
        revision: 2,
        day: date,
        setup,
        bait: "consume",
        outcome: {
          kind: "caught",
          creatureId: "emerald-catfish",
          itemId: 42,
          quantity: 1,
          xpEarned: 5,
          levelsGained: 0,
        },
      },
    })
    .run();
  const existing = game.db.select().from(fishingObservations).all();
  migrate(game.db, { migrationsFolder: migrations });
  migrate(game.db, { migrationsFolder: migrations });
  seed(game.file);
  seed(game.file);
  assert.deepEqual(game.db.select().from(fishingObservations).all(), existing);
  assert.equal(player(game).exp, 500);
  assert.equal(qty(game, "murkfin"), 4);
  assert.equal(getFishingJournalEntry(game.db, 1, "emerald-catfish"), null);
  assert.equal(getFishingJournalEntry(game.db, 1, "murkfin"), null);
  assert.equal(
    getFishingJournalEntry(game.db, 1, "aether-whale")?.firstDay,
    date,
  );
  assert.deepEqual(getFishingJournal(game.db, 1).overall, {
    discovered: 1,
    total: 24,
  });
});
