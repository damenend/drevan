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
  fishingState,
  inventory,
  items,
  users,
} from "../src/db/schema";
import {
  fishingCreatures,
  fishingHabitats,
} from "../src/db/fishing-v2-content";
import {
  fishingItems,
  type FishingItemDefinition,
} from "../src/db/fishing-v2-catalog";
import {
  getFishingCastProbabilities,
  type FishingCastInput,
  type FishingEcology,
} from "../src/services/fishing-ecology";
import type { FishingCastCatalog } from "../src/services/fishing-v2-cast";

const root = path.resolve(__dirname, "..");
const migrations = path.join(root, "drizzle");
const directory = mkdtempSync(path.join(tmpdir(), "drevan-f23-"));
const seededFile = path.join(directory, "seeded.sqlite");
const date = "2026-12-15";

let setup: typeof import("../src/services/fishing-v2-setup");
let catalog: typeof import("../src/services/fishing-v2-catalog");
let cast: typeof import("../src/services/fishing-v2-cast");
let emporium: typeof import("../src/services/emporium");
let equipment: typeof import("../src/services/equipment");
let bags: typeof import("../src/services/inventory");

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
  [setup, catalog, cast, emporium, equipment, bags] = await Promise.all([
    import("../src/services/fishing-v2-setup.js"),
    import("../src/services/fishing-v2-catalog.js"),
    import("../src/services/fishing-v2-cast.js"),
    import("../src/services/emporium.js"),
    import("../src/services/equipment.js"),
    import("../src/services/inventory.js"),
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
function buy(game: Game, key: string, quantity = 1) {
  return emporium.buyEmporiumItems(
    1,
    [{ itemId: row(game, key).id, quantity }],
    game.db,
  );
}
function sell(game: Game, key: string, quantity = 1) {
  return emporium.sellEmporiumItems(
    1,
    [{ itemId: row(game, key).id, quantity }],
    game.db,
  );
}

test("catalog seeds repeatably on fresh and upgraded state without replacing old fish", (t) => {
  const legacy = path.join(directory, "legacy");
  mkdirSync(path.join(legacy, "meta"), { recursive: true });
  const journal = JSON.parse(
    readFileSync(path.join(migrations, "meta/_journal.json"), "utf8"),
  ) as {
    entries: { idx: number; tag: string }[];
  };
  journal.entries = journal.entries.filter(({ idx }) => idx <= 23);
  writeFileSync(
    path.join(legacy, "meta/_journal.json"),
    JSON.stringify(journal),
  );
  for (const { tag } of journal.entries)
    copyFileSync(
      path.join(migrations, tag + ".sql"),
      path.join(legacy, tag + ".sql"),
    );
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
  assert.equal(catalog.loadFishingInventoryCatalog(game.db).size, 27);
  assert.deepEqual(game.sqlite.pragma("foreign_key_check"), []);
});

test("all catalog bindings are checked even when the player owns none of the corresponding items", (t) => {
  const game = fixture(t);
  const verify = () => catalog.loadFishingInventoryCatalog(game.db);
  assert.equal(verify().size, 27);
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
    .getEmporiumPurchaseItems(game.db)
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

test("manual sale, sell all and consumption share fishing reservations with conventional equipment", (t) => {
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
  assert.equal(sell(game, "axe-rod", 2), "equipped");
  assert.equal(sell(game, "axe-rod"), "sold");
  assert.equal(sell(game, "bread-ball"), "unavailable");
  assert.equal(
    game.db.transaction((tx) =>
      bags.consumeInventoryUnit(tx, 1, row(game, "axe-rod").id),
    ),
    false,
  );
  assert.equal(select(game, "rod", "merchants-rod", 3), "selected");
  const preview = emporium.getEmporiumSalePreview(player(game), game.db);
  assert.equal(
    preview.sellableItems.find(({ id }) => id === sword.id)?.available,
    1,
  );
  assert.equal(
    preview.sellableItems.find(({ id }) => id === row(game, "axe-rod").id)
      ?.available,
    1,
  );
  assert.equal(emporium.sellEmporiumItems(1, "all", game.db), "sold");
  assert.equal(qty(game, "axe-rod"), 0);
  assert.equal(qty(game, "merchants-rod"), 1);
  assert.equal(qty(game, "barbed-hook"), 1);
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
  assert.equal(emporium.sellEmporiumItems(1, "all", game.db), "empty");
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

test("previous sale of specialized gear cannot turn repeated recovery into gold", (t) => {
  const game = fixture(t, 0);
  own(game, "barbed-hook");
  assert.equal(sell(game, "barbed-hook"), "sold");
  assert.equal(recover(game), "affordable");
  game.db.update(users).set({ gold: 0 }).run();
  assert.equal(recover(game), "recovered");
  assert.equal(sell(game, "iron-hook"), "unavailable");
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
      emporium.buyEmporiumItems(
        1,
        [
          { itemId: row(game, "simple-fishing-rod").id, quantity: 1 },
          { itemId: hook, quantity: 1 },
        ],
        game.db,
      ),
    /stack could not be updated/,
  );
  assert.equal(player(game).gold, 15);
  assert.equal(qty(game, "simple-fishing-rod"), 0);
  own(game, "barbed-hook");
  game.sqlite.exec(
    "CREATE TRIGGER ignore_gold BEFORE UPDATE OF gold ON users BEGIN SELECT RAISE(IGNORE); END",
  );
  assert.throws(() => sell(game, "barbed-hook"), /proceeds/);
  assert.equal(qty(game, "barbed-hook"), 1);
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
  const result = cast.castFishingV2(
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
    const setup = require(root + "/src/services/fishing-v2-setup.ts");
    const emporium = require(root + "/src/services/emporium.ts");
    const { db } = require(root + "/src/db/index.ts");
    const signal = new Int32Array(gate);
    parentPort.postMessage("ready");
    if (Atomics.wait(signal, 0, 0, 5000) === "timed-out") throw Error("Race never started");
    let result;
    try {
      if (operation.kind === "recover") result = setup.recoverStarterFishingGear(1);
      if (operation.kind === "select") result = setup.setFishingSelection(1, "rod", operation.itemId, 0);
      if (operation.kind === "sell") result = emporium.sellEmporiumItems(1, [{ itemId: operation.itemId, quantity: 1 }]);
      if (operation.kind === "cast") {
        const { castFishingV2 } = require(root + "/src/services/fishing-v2-cast.ts");
        const { bindFishingCastCatalog } = require(root + "/src/services/fishing-v2-catalog.ts");
        result = castFishingV2(db, 1, { habitatId: "fixture-pond", expectedRevision: 0, day: date },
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

test("sale and setup selection serialize ownership on separate connections", async (t) => {
  const game = fixture(t);
  own(game, "axe-rod");
  const itemId = row(game, "axe-rod").id;
  const [selected, sale] = await race(t, game, [
    { kind: "select", itemId },
    { kind: "sell", itemId },
  ]);
  if (selected === "selected") {
    assert.equal(sale, "equipped");
    assert.equal(qty(game, "axe-rod"), 1);
  } else {
    assert.equal(selected, "unowned");
    assert.equal(sale, "sold");
    assert.equal(qty(game, "axe-rod"), 0);
  }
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
    assert.equal(sale, "sold");
  }
  assert.equal(qty(game, "murkfin"), 0);
});

test("production identities, rewards, artwork, eligibility, merchant stock and populations match the reviewed catalog", (t) => {
  const game = fixture(t);
  catalog.validateProductionFishingCatalog(game.db);
  const bound = catalog.loadProductionFishingCatalog(game.db);
  const merchantIds = new Set(
    emporium.getEmporiumPurchaseItems(game.db).map(({ id }) => id),
  );
  const expectedFish = [
    "murkfin|Murkfin|common|2|1|3|",
    "glassscale|Glassscale|uncommon|5|3|8|",
    "astral-koi|Astral Koi|rare|15|10||elemental",
    "celestial-salamander|Celestial Salamander|rare|15|12||freshwater-predator,elemental",
    "supreme-flounder|Supreme Flounder|epic|40|35||commercial",
    "emerald-catfish|Emerald Catfish|uncommon|5|5||commercial,freshwater-predator",
    "bog-shrimp|Bog Shrimp|common|2|2|5|",
    "curse-toad|Curse Toad|uncommon|5|4||poisonous",
    "plague-shrimp|Plague Shrimp|uncommon|5|5||scavenger",
    "servo-carp|Servo Carp|rare|15|18||mechanical",
    "decay-spine|Decay Spine|rare|15|15||poisonous",
    "frost-goby|Frost Goby|common|2|3|8|elemental",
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
      "grave-steel-serpent|Grave Steel Serpent|hostile|rare|mechanical-predator",
      "ghost-kraken|Ghost Kraken|hostile|epic|cold-water-predator",
      "ferrite-leviathan|Ferrite Leviathan|hostile|epic|mechanical",
      "illusion-fang|Illusion Fang|hostile|epic|predatory",
      "vortex-hydra|Vortex Hydra|hostile|legendary|",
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
        "murkfin:64 glassscale:24 astral-koi:5 celestial-salamander:3 supreme-flounder:0.5 emerald-catfish:12",
      ],
      [
        "kinetic-reservoir",
        0.3,
        35,
        0.2,
        "bog-shrimp:60 curse-toad:22 plague-shrimp:18 servo-carp:6 decay-spine:5 grave-steel-serpent:0.3",
      ],
      [
        "desolate-strait",
        0.25,
        30,
        0.15,
        "bog-shrimp:30 plague-shrimp:24 decay-spine:6 frost-goby:45 shade-claw:8 ghost-kraken:0.25 vortex-hydra:0.03",
      ],
      [
        "spectral-sea",
        0.2,
        25,
        0.15,
        "emerald-catfish:45 frost-goby:35 shade-claw:12 plasma-squid:4 thermal-ray:0.6 ferrite-leviathan:0.12 illusion-fang:0.15 vortex-hydra:0.03 aether-whale:2.5",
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
  const result = cast.castFishingV2(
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
  for (const [habitat, fish, xp] of [
    ["nexaris-spring", "murkfin", 2],
    ["kinetic-reservoir", "bog-shrimp", 2],
    ["desolate-strait", "frost-goby", 2],
    ["spectral-sea", "emerald-catfish", 5],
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
      xpEarned: xp,
      levelsGained: 0,
    });
    assert.deepEqual(productionCast(game, habitat, 0), {
      status: "replay",
      receipt: result.receipt,
    });
    assert.equal(player(game).exp, xp);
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
  assert.equal(sell(game, "murkfin"), "sold");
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
    assert.deepEqual(result.receipt.outcome, { kind, creatureId });
    assert.equal(player(game).exp, 0);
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
