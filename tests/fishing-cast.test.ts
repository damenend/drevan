import assert from "node:assert/strict";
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
  fishingCatchObservations,
  fishingState,
  inventory,
  users,
} from "../src/db/schema";
import type {
  FishingCastCatalog,
  FishingCastRequest,
} from "../src/services/fishing/cast";
import { getProgression } from "../src/services/character/progression";
import { getGameDate } from "../src/utils/game-date";

const migrations = path.resolve(__dirname, "../drizzle");
const runtimeDirectory = mkdtempSync(
  path.join(tmpdir(), "drevan-fishing-import-"),
);
let casting: typeof import("../src/services/fishing/cast");

before(async () => {
  // Shared inventory and equipment modules initialize the runtime connection.
  // All casts below receive a separate, explicitly migrated disposable database.
  process.env.NODE_ENV = "test";
  process.env.DATABASE_URL = path.join(runtimeDirectory, "runtime.sqlite");
  casting = await import("../src/services/fishing/cast.js");
});

after(async () => {
  const { db } = await import("../src/db/index.js");
  db.$client.close();
  rmSync(runtimeDirectory, { recursive: true, force: true });
});

const MAX = Number.MAX_SAFE_INTEGER;
const ROD = 11;
const HOOK = 12;
const FISH = 21;
const BAIT = 31;
const LUCK_GEAR = 41;
const sampleTime = "2026-12-15T17:00:00Z";

const appearance = {
  name: "Fixture",
  image: "/images/enemy-placeholder.webp",
  rarity: "rare",
  description: "Fixture encounter.",
} as const;
const peacefulOutcome = {
  kind: "peaceful",
  creatureId: "test-peaceful",
  ...appearance,
  firstSighting: true,
  xpEarned: 0,
  discovery: {
    firstSpecies: true,
    firstHabitat: true,
    unlocked: ["identification"],
  },
};
const catalog = {
  hostiles: new Map([
    [
      "test-hostile",
      {
        ...appearance,
        level: 1,
        enemy: { name: "Fixture", hp: 3, speed: 3, attackPower: 1, defense: 0 },
        xp: 7,
        gold: 7,
        firstWinXp: 3,
      },
    ],
  ]),
  peaceful: new Map([
    ["test-peaceful", { ...appearance, first: 0, repeat: 0 }],
  ]),
  ecology: {
    creatures: [
      { id: "test-fish", kind: "ordinary", rarity: "common" },
      { id: "test-hostile", kind: "hostile", rarity: "rare" },
      {
        id: "test-peaceful",
        kind: "peaceful",
        rarity: "rare",
        benefitsFromLuck: true,
      },
    ],
    habitats: ["pond", "canal"].map((id) => ({
      id,
      baseBiteChance: 0.8,
      abundance: { minimumMultiplier: 0.25, halfDepletionCatches: 1 },
      population: [
        { creatureId: "test-fish", baseWeight: 2 },
        { creatureId: "test-hostile", baseWeight: 1 },
        { creatureId: "test-peaceful", baseWeight: 1 },
      ],
    })),
    capabilities: [],
    baits: [{ id: "test-bait" }, { id: "test-fish" }],
  },
  rods: new Map([["rod", { itemId: ROD, effects: {} }]]),
  hooks: new Map([["hook", { itemId: HOOK, effects: {} }]]),
  baitItems: new Map([
    ["test-bait", BAIT],
    ["test-fish", FISH],
  ]),
  catches: new Map([["test-fish", { itemId: FISH, xp: 7 }]]),
} satisfies FishingCastCatalog;

type Game = ReturnType<typeof openGame>;

function openGame(file: string) {
  const sqlite = new Database(file);
  sqlite.pragma("foreign_keys = ON");
  return { sqlite, db: drizzle(sqlite), file };
}

function disposable(t: TestContext, folder = migrations) {
  const directory = mkdtempSync(path.join(tmpdir(), "drevan-fishing-"));
  const game = openGame(path.join(directory, "game.sqlite"));
  t.after(() => {
    if (game.sqlite.open) game.sqlite.close();
    rmSync(directory, { recursive: true, force: true });
  });
  migrate(game.db, { migrationsFolder: folder });
  return game;
}

function seedFixture(game: Game, { setup = true }: { setup?: boolean } = {}) {
  // Use only columns shared by the current schema and migration 0022.
  const insertItem = game.sqlite.prepare(
    "INSERT INTO items (id, name, type, description, effect, effect_value) VALUES (?, ?, ?, ?, ?, ?)",
  );
  insertItem.run(ROD, "Fixture Rod", "fixture-rod", "Rod", null, null);
  insertItem.run(HOOK, "Fixture Hook", "fixture-hook", "Hook", null, null);
  insertItem.run(FISH, "Murkfin", "fish", "Fish", null, null);
  insertItem.run(FISH + 1, "Glassscale", "fish", "Fish", null, null);
  insertItem.run(FISH + 2, "Astral Koi", "fish", "Fish", null, null);
  insertItem.run(BAIT, "Fixture Bait", "fixture-bait", "Bait", null, null);
  insertItem.run(
    LUCK_GEAR,
    "Fixture Charm",
    "accessory",
    "Charm",
    "luck_rank",
    5,
  );
  const insertUser = game.sqlite.prepare(
    "INSERT INTO users (id, name, email, password_hash, exp, hp, gold) VALUES (?, ?, ?, 'fixture', 58, 18, 135)",
  );
  const insertInventory = game.sqlite.prepare(
    "INSERT INTO inventory (user_id, item_id, quantity) VALUES (?, ?, ?)",
  );
  for (const id of [1, 2]) {
    insertUser.run(id, `Fixture ${id}`, `fixture-${id}@example.test`);
    insertInventory.run(id, ROD, 1);
    insertInventory.run(id, HOOK, 1);
    insertInventory.run(id, BAIT, 2);
    if (setup) {
      game.db
        .insert(fishingState)
        .values({
          userId: id,
          habitatId: "pond",
          rodId: "rod",
          hookId: "hook",
          baitId: "test-bait",
        })
        .run();
    }
  }
  return game;
}

function fixture(t: TestContext) {
  return seedFixture(disposable(t));
}

function cast(
  game: Game,
  {
    userId = 1,
    revision = 0,
    habitatId = "pond",
    time = sampleTime,
    day = getGameDate(new Date(time)),
    rolls = [0, 0.99, 0.5],
    definitions = catalog as FishingCastCatalog,
  }: {
    userId?: number;
    revision?: FishingCastRequest["expectedRevision"];
    habitatId?: string;
    time?: string;
    day?: string;
    rolls?: number[];
    definitions?: FishingCastCatalog;
  } = {},
) {
  const random = rolls.values();
  const result = casting.castFishingLine(
    game.db,
    userId,
    { habitatId, expectedRevision: revision, day },
    definitions,
    {
      now: () => new Date(time),
      random: () => {
        const next = random.next();
        assert.equal(next.done, false, "unexpected draw");
        return next.value;
      },
    },
  );
  assert.equal(random.next().done, true, "unused draw");
  return result;
}

function expectReceipt(
  result: ReturnType<typeof cast>,
  status: "committed" | "replay" = "committed",
) {
  assert.equal(result.status, status);
  return result.receipt;
}

function player(game: Game, id = 1) {
  return game.db.select().from(users).where(eq(users.id, id)).get()!;
}

function quantity(game: Game, itemId: number, userId = 1) {
  return (
    game.sqlite
      .prepare<[number, number], { quantity: number }>(
        "SELECT quantity FROM inventory WHERE user_id = ? AND item_id = ?",
      )
      .get(userId, itemId)?.quantity ?? 0
  );
}

function setQuantity(game: Game, itemId: number, amount: number, userId = 1) {
  game.sqlite
    .prepare(
      `
    INSERT INTO inventory (user_id, item_id, quantity) VALUES (?, ?, ?)
    ON CONFLICT (user_id, item_id) DO UPDATE SET quantity = excluded.quantity
  `,
    )
    .run(userId, itemId, amount);
}

function snapshot(game: Game) {
  return {
    users: game.db.select().from(users).orderBy(users.id).all(),
    items: game.sqlite.prepare("SELECT * FROM items ORDER BY id").all(),
    inventory: game.db.select().from(inventory).orderBy(inventory.id).all(),
    catches: game.db.select().from(fishingCatchObservations).all(),
    abundance: game.db
      .select()
      .from(fishingAbundance)
      .orderBy(fishingAbundance.userId, fishingAbundance.habitatId)
      .all(),
    state: game.db
      .select()
      .from(fishingState)
      .orderBy(fishingState.userId)
      .all(),
  };
}

function legacyMigrations(t: TestContext) {
  const destination = mkdtempSync(
    path.join(tmpdir(), "drevan-fishing-legacy-"),
  );
  t.after(() => rmSync(destination, { recursive: true, force: true }));
  const journal = JSON.parse(
    readFileSync(path.join(migrations, "meta", "_journal.json"), "utf8"),
  ) as {
    entries: { idx: number; tag: string }[];
  };
  journal.entries = journal.entries.filter(({ idx }) => idx <= 22);
  mkdirSync(path.join(destination, "meta"));
  writeFileSync(
    path.join(destination, "meta", "_journal.json"),
    JSON.stringify(journal),
  );
  for (const { tag } of journal.entries) {
    copyFileSync(
      path.join(migrations, `${tag}.sql`),
      path.join(destination, `${tag}.sql`),
    );
  }
  return destination;
}

test("fresh migrations add empty fishing state and enforce ownership and numeric bounds", (t) => {
  const game = disposable(t);
  assert.deepEqual(snapshot(game), {
    users: [],
    items: [],
    inventory: [],
    catches: [],
    abundance: [],
    state: [],
  });
  assert.throws(
    () =>
      game.db
        .insert(fishingState)
        .values({
          userId: 99,
          habitatId: "pond",
          rodId: "rod",
          hookId: "hook",
        })
        .run(),
    /FOREIGN KEY/,
  );
  seedFixture(game);
  assert.throws(
    () =>
      game.db
        .insert(fishingAbundance)
        .values({
          userId: 1,
          habitatId: "pond",
          day: "2026-12-15",
          ordinaryCatches: -1,
        })
        .run(),
    /fishing_abundance_count_check/,
  );
  assert.throws(
    () =>
      game.db
        .update(fishingState)
        .set({ revision: MAX + 1 })
        .run(),
    /fishing_state_revision_check/,
  );
  assert.throws(
    () => game.db.update(fishingState).set({ pendingHostileRevision: 0 }).run(),
    /fishing_state_pending_hostile_check/,
  );
  assert.deepEqual(game.sqlite.pragma("foreign_key_check"), []);
});

test("upgrading migration 0022 preserves existing characters, equipment, activities and fish stacks", (t) => {
  const game = seedFixture(disposable(t, legacyMigrations(t)), {
    setup: false,
  });
  for (const id of [FISH, FISH + 1, FISH + 2]) setQuantity(game, id, id - 10);
  setQuantity(game, LUCK_GEAR, 1);
  game.db
    .update(users)
    .set({
      exp: 219,
      hp: 19,
      gold: 291,
      characterClass: "ranged",
      luck: 1,
      dexterity: 1,
      equippedAccessoryId: LUCK_GEAR,
      fishing_casts_used: 45,
      fishing_cast_date: "2026-12-15",
      recallDate: "2026-12-14",
      ruinsTile: 10,
      ruinsRevision: 4,
    })
    .where(eq(users.id, 1))
    .run();
  game.sqlite.exec(
    "UPDATE users SET ruins_explored_tiles = '[0,10]' WHERE id = 1",
  );
  const before = {
    users: game.sqlite
      .prepare<[], Record<string, unknown>>("SELECT * FROM users ORDER BY id")
      .all(),
    items: game.sqlite
      .prepare<[], object>("SELECT * FROM items ORDER BY id")
      .all()
      .map((item) => ({
        ...item,
        fishing_key: null,
        equipment_modifiers: null,
      })),
    inventory: game.sqlite
      .prepare<
        [],
        { id: number; userId: number; itemId: number; quantity: number }
      >(
        "SELECT id, user_id AS userId, item_id AS itemId, quantity FROM inventory ORDER BY id",
      )
      .all()
      .map((stack) => ({ ...stack, protected: false })),
  };
  migrate(game.db, { migrationsFolder: migrations });
  migrate(game.db, { migrationsFolder: migrations });
  assert.deepEqual(snapshot(game), {
    ...before,
    users: game.db.select().from(users).orderBy(users.id).all(),
    catches: [],
    abundance: [],
    state: [],
  });
  const migrated = game.sqlite
    .prepare<[], Record<string, unknown>>("SELECT * FROM users ORDER BY id")
    .all();
  for (const [index, row] of before.users.entries()) {
    for (const [column, value] of Object.entries(row)) {
      if (column in migrated[index])
        assert.deepEqual(migrated[index][column], value, column);
    }
  }
  assert.deepEqual(player(game).ruinsState?.floors[0].explored, [0, 10]);
  assert.equal(casting.getFishingCastState(game.db, 1), undefined);
  assert.deepEqual(cast(game, { rolls: [] }), { status: "setup-missing" });
  assert.equal(getProgression(player(game).exp).level, 3);
  assert.deepEqual(game.sqlite.pragma("foreign_key_check"), []);
});

test("a baited ordinary catch commits inventory, XP, depletion and the recoverable receipt", (t) => {
  const game = fixture(t);
  const receipt = expectReceipt(cast(game, { revision: "0" }));
  assert.deepEqual(receipt, {
    version: 1,
    revision: 1,
    day: "2026-12-15",
    setup: {
      habitatId: "pond",
      rodId: "rod",
      hookId: "hook",
      baitId: "test-bait",
    },
    bait: "consume",
    outcome: {
      kind: "caught",
      creatureId: "test-fish",
      itemId: FISH,
      quantity: 1,
      xpEarned: 12,
      catchXpEarned: 7,
      discoveryBonusXp: 5,
      discovery: {
        firstSpecies: true,
        firstHabitat: true,
        unlocked: ["identification"],
      },
      levelsGained: 1,
    },
  });
  assert.equal(quantity(game, BAIT), 1);
  assert.equal(quantity(game, FISH), 1);
  assert.equal(player(game).exp, 70);
  assert.equal(getProgression(player(game).exp).level, 2);
  assert.equal(player(game).hp, 18);
  assert.equal(player(game).gold, 135);
  assert.deepEqual(snapshot(game).abundance, [
    { userId: 1, habitatId: "pond", day: "2026-12-15", ordinaryCatches: 1 },
  ]);

  game.sqlite.close();
  const reopened = openGame(game.file);
  try {
    assert.deepEqual(
      casting.getFishingCastState(reopened.db, 1)?.latestReceipt,
      receipt,
    );
    assert.deepEqual(
      expectReceipt(cast(reopened, { rolls: [] }), "replay"),
      receipt,
    );
    assert.equal(quantity(reopened, BAIT), 1);
    assert.equal(player(reopened).exp, 70);
  } finally {
    reopened.sqlite.close();
  }
});

test("a pre-F2.5 peaceful receipt replays without granting sighting XP", (t) => {
  const game = fixture(t);
  const receipt = {
    version: 1,
    revision: 1,
    day: "2026-12-15",
    setup: {
      habitatId: "pond",
      rodId: "rod",
      hookId: "hook",
      baitId: "test-bait",
    },
    bait: "consume",
    outcome: { kind: "peaceful", creatureId: "test-peaceful" },
  } as const;
  game.db
    .update(fishingState)
    .set({ revision: 1, latestReceipt: receipt })
    .where(eq(fishingState.userId, 1))
    .run();
  const before = snapshot(game);
  assert.deepEqual(cast(game, { revision: 0, rolls: [] }), {
    status: "replay",
    receipt,
  });
  assert.deepEqual(snapshot(game), before);
});

test("an unbaited ordinary catch clamps credited XP and still grants the item at the XP cap", (t) => {
  const game = fixture(t);
  game.db
    .update(fishingState)
    .set({ baitId: null })
    .where(eq(fishingState.userId, 1))
    .run();
  game.db
    .update(users)
    .set({ exp: MAX - 2, gold: MAX })
    .where(eq(users.id, 1))
    .run();
  for (const [revision, xpEarned] of [
    [0, 2],
    [1, 0],
  ] as const) {
    const receipt = expectReceipt(cast(game, { revision, rolls: [0, 0.99] }));
    assert.equal(receipt.bait, "unbaited");
    assert.deepEqual(receipt.outcome, {
      kind: "caught",
      creatureId: "test-fish",
      itemId: FISH,
      quantity: 1,
      xpEarned,
      catchXpEarned: xpEarned,
      discoveryBonusXp: 0,
      discovery: {
        firstSpecies: revision === 0,
        firstHabitat: revision === 0,
        unlocked: revision === 0 ? ["identification"] : [],
      },
      levelsGained: 0,
    });
  }
  assert.equal(player(game).exp, MAX);
  assert.equal(player(game).gold, MAX);
  assert.equal(quantity(game, FISH), 2);
  assert.equal(quantity(game, BAIT), 2);
});

test("misses spend bait unless preserved, and a preserved catch spends none", (t) => {
  const game = fixture(t);
  assert.deepEqual(expectReceipt(cast(game, { rolls: [0.9, 0.5] })).outcome, {
    kind: "empty",
  });
  const preserving = {
    ...catalog,
    rods: new Map([
      ["rod", { itemId: ROD, effects: { baitPreservationChance: 1 } }],
    ]),
  };
  const miss = expectReceipt(
    cast(game, { revision: 1, rolls: [0.9, 0.5], definitions: preserving }),
  );
  assert.equal(miss.bait, "preserve");
  assert.equal(quantity(game, BAIT), 1);
  assert.deepEqual(snapshot(game).abundance, []);
  const caught = expectReceipt(
    cast(game, { revision: 2, definitions: preserving }),
  );
  assert.equal(caught.bait, "preserve");
  assert.equal(caught.outcome.kind, "caught");
  assert.equal(quantity(game, BAIT), 1);
});

test("a full stack releases and consumes bait without discovery, XP or depletion", (t) => {
  const game = fixture(t);
  setQuantity(game, FISH, MAX);
  const receipt = expectReceipt(cast(game));
  assert.equal(receipt.bait, "consume");
  assert.deepEqual(receipt.outcome, {
    kind: "released",
    creatureId: "test-fish",
  });
  assert.equal(quantity(game, BAIT), 1);
  assert.equal(quantity(game, FISH), MAX);
  assert.equal(player(game).exp, 58);
  assert.deepEqual(snapshot(game).abundance, []);
  assert.deepEqual(
    casting.getFishingCastState(game.db, 1)?.latestReceipt,
    receipt,
  );
  assert.deepEqual(snapshot(game).catches, []);
});

test("a full-stack release preserves bait when the preservation roll succeeds", (t) => {
  const game = fixture(t);
  setQuantity(game, FISH, MAX);
  const definitions = {
    ...catalog,
    hooks: new Map([
      ["hook", { itemId: HOOK, effects: { baitPreservationChance: 1 } }],
    ]),
  };
  const receipt = expectReceipt(cast(game, { definitions }));
  assert.equal(receipt.bait, "preserve");
  assert.deepEqual(receipt.outcome, {
    kind: "released",
    creatureId: "test-fish",
  });
  assert.equal(quantity(game, BAIT), 2);
  assert.equal(quantity(game, FISH), MAX);
  assert.equal(player(game).exp, 58);
  assert.deepEqual(snapshot(game).abundance, []);
});

test("using a fish as bait frees room before granting a catch of the same fish", (t) => {
  const game = fixture(t);
  game.db
    .update(fishingState)
    .set({ baitId: "test-fish" })
    .where(eq(fishingState.userId, 1))
    .run();
  setQuantity(game, FISH, MAX);
  const receipt = expectReceipt(cast(game));
  assert.equal(receipt.outcome.kind, "caught");
  assert.equal(receipt.bait, "consume");
  assert.equal(quantity(game, FISH), MAX);
  assert.equal(player(game).exp, 70);
  assert.equal(snapshot(game).abundance[0]?.ordinaryCatches, 1);
  assert.deepEqual(
    snapshot(game).catches.map(({ catchCount }) => catchCount),
    [1],
  );
});

test("missing characters, unowned gear and exhausted selected bait fail without drawing", (t) => {
  const game = fixture(t);
  assert.deepEqual(cast(game, { userId: 99, rolls: [] }), {
    status: "player-missing",
  });
  setQuantity(game, ROD, 0);
  assert.deepEqual(cast(game, { rolls: [] }), { status: "gear-unowned" });
  setQuantity(game, ROD, 1);
  setQuantity(game, BAIT, 0);
  const state = snapshot(game);
  assert.deepEqual(cast(game, { rolls: [] }), { status: "bait-exhausted" });
  assert.deepEqual(snapshot(game), state);
});

test("effective Luck includes current eligible conventional equipment", (t) => {
  const game = fixture(t);
  setQuantity(game, LUCK_GEAR, 1);
  game.db
    .update(users)
    .set({ equippedAccessoryId: LUCK_GEAR })
    .where(eq(users.id, 1))
    .run();
  // Rank five boosts the peaceful weight from 1 to 1.375, moving its
  // upper cutoff above 0.52. The unboosted second slot ends at 0.5.
  assert.deepEqual(
    expectReceipt(cast(game, { rolls: [0, 0.52, 0.5] })).outcome,
    peacefulOutcome,
  );
  assert.equal(
    expectReceipt(cast(game, { userId: 2, rolls: [0, 0.52, 0.5] })).outcome
      .kind,
    "caught",
  );
});

test("successful catches only deplete their own character and habitat", (t) => {
  const game = fixture(t);
  expectReceipt(cast(game));
  // The fixture's first catch lowers bite probability from 0.8 to 0.5.
  assert.equal(
    expectReceipt(cast(game, { revision: 1, rolls: [0.6, 0.5] })).outcome.kind,
    "empty",
  );
  assert.equal(
    expectReceipt(cast(game, { userId: 2, rolls: [0.6, 0.99, 0.5] })).outcome
      .kind,
    "caught",
  );
  game.db
    .update(fishingState)
    .set({ habitatId: "canal", baitId: null, revision: 3 })
    .where(eq(fishingState.userId, 1))
    .run();
  assert.deepEqual(cast(game, { revision: 3, rolls: [] }), {
    status: "refresh",
    reason: "location",
  });
  assert.equal(
    expectReceipt(
      cast(game, { revision: 3, habitatId: "canal", rolls: [0.6, 0.99] }),
    ).outcome.kind,
    "caught",
  );
  assert.deepEqual(
    snapshot(game).abundance.map(({ userId, habitatId, ordinaryCatches }) => [
      userId,
      habitatId,
      ordinaryCatches,
    ]),
    [
      [1, "canal", 1],
      [1, "pond", 1],
      [2, "pond", 1],
    ],
  );
});

for (const [season, before, after] of [
  ["standard time", "2026-12-15T05:59:59Z", "2026-12-15T06:00:00Z"],
  ["daylight time", "2026-07-15T04:59:59Z", "2026-07-15T05:00:00Z"],
  ["New Year", "2027-01-01T05:59:59Z", "2027-01-01T06:00:00Z"],
] as const) {
  test(`Central midnight resets lazily in ${season} and rejects an old form`, (t) => {
    const game = fixture(t);
    const receipt = expectReceipt(cast(game, { time: before }));
    game.db
      .update(users)
      .set({ recallDate: receipt.day })
      .where(eq(users.id, 1))
      .run();
    const original = snapshot(game);
    const request = { time: after, day: receipt.day, rolls: [] };
    assert.deepEqual(cast(game, request), { status: "refresh", reason: "day" });
    assert.deepEqual(cast(game, { ...request, revision: 1 }), {
      status: "refresh",
      reason: "day",
    });
    assert.deepEqual(snapshot(game), original);
    const caught = expectReceipt(
      cast(game, { time: after, revision: 1, rolls: [0.6, 0.99, 0.5] }),
    );
    assert.equal(caught.outcome.kind, "caught");
    assert.ok("discoveryBonusXp" in caught.outcome);
    assert.equal(caught.outcome.discoveryBonusXp, 0);
    assert.deepEqual(
      snapshot(game).catches.map(({ catchCount }) => catchCount),
      [2],
    );
    assert.notEqual(caught.day, receipt.day);
    assert.equal(player(game).recallDate, receipt.day);
    assert.deepEqual(snapshot(game).abundance, [
      { userId: 1, habitatId: "pond", day: caught.day, ordinaryCatches: 1 },
    ]);
  });
}

test("the catch count saturates safely while depleted locations still accept casts", (t) => {
  const game = fixture(t);
  game.db
    .insert(fishingAbundance)
    .values({
      userId: 1,
      habitatId: "pond",
      day: "2026-12-15",
      ordinaryCatches: MAX,
    })
    .run();
  assert.equal(
    expectReceipt(cast(game, { rolls: [0.19, 0.99, 0.5] })).outcome.kind,
    "caught",
  );
  assert.equal(snapshot(game).abundance[0]?.ordinaryCatches, MAX);
  assert.equal(
    expectReceipt(cast(game, { revision: 1, rolls: [0.6, 0.5] })).outcome.kind,
    "empty",
  );
  assert.equal(snapshot(game).abundance[0]?.ordinaryCatches, MAX);
  assert.equal(casting.getFishingCastState(game.db, 1)?.revision, 2);
});

test("an unresolved hostile blocks new casts while a peaceful observation allows them", (t) => {
  const game = fixture(t);
  game.db.update(users).set({ ruinsTile: 1 }).where(eq(users.id, 1)).run();
  assert.deepEqual(cast(game, { rolls: [] }), { status: "in-expedition" });
  game.db.update(users).set({ ruinsTile: null }).where(eq(users.id, 1)).run();

  const hostile = expectReceipt(cast(game, { rolls: [0, 0, 0.5] }));
  assert.deepEqual(hostile.outcome, {
    kind: "hostile",
    creatureId: "test-hostile",
    discovery: {
      firstSpecies: true,
      firstHabitat: true,
      unlocked: ["identification"],
    },
  });
  assert.equal(
    casting.getFishingCastState(game.db, 1)?.pendingHostileRevision,
    hostile.revision,
  );
  assert.deepEqual(expectReceipt(cast(game, { rolls: [] }), "replay"), hostile);
  assert.deepEqual(cast(game, { revision: 1, rolls: [] }), {
    status: "hostile-pending",
  });
  assert.deepEqual(
    cast(game, { time: "2026-12-16T17:00:00Z", revision: 1, rolls: [] }),
    { status: "hostile-pending" },
  );
  assert.deepEqual(
    casting.getFishingCastState(game.db, 1)?.latestReceipt,
    hostile,
  );

  const peaceful = expectReceipt(
    cast(game, { userId: 2, rolls: [0, 0.25, 0.5] }),
  );
  assert.deepEqual(peaceful.outcome, peacefulOutcome);
  assert.equal(
    casting.getFishingCastState(game.db, 2)?.pendingHostileRevision,
    null,
  );
  assert.equal(
    expectReceipt(cast(game, { userId: 2, revision: 1, rolls: [0.9, 0.5] }))
      .outcome.kind,
    "empty",
  );
  assert.deepEqual(snapshot(game).abundance, []);
  assert.equal(player(game).hp, 18);
  assert.equal(player(game).exp, 58);
  assert.equal(player(game, 2).exp, 58);
  assert.equal(quantity(game, FISH), 0);
});

test("only the latest matching revision, location and day can replay", (t) => {
  const game = fixture(t);
  const first = expectReceipt(cast(game));
  assert.deepEqual(expectReceipt(cast(game, { rolls: [] }), "replay"), first);
  assert.deepEqual(cast(game, { habitatId: "canal", rolls: [] }), {
    status: "refresh",
    reason: "revision",
  });
  const second = expectReceipt(cast(game, { revision: 1 }));
  assert.deepEqual(cast(game, { revision: 0, rolls: [] }), {
    status: "refresh",
    reason: "revision",
  });
  assert.deepEqual(cast(game, { revision: "1e0", rolls: [] }), {
    status: "refresh",
    reason: "revision",
  });
  const after = snapshot(game);
  assert.deepEqual(
    expectReceipt(cast(game, { revision: 1, rolls: [] }), "replay"),
    second,
  );
  assert.deepEqual(snapshot(game), after);
});

for (const [failure, body, matcher] of [
  [
    "bait update",
    "BEFORE UPDATE ON inventory WHEN OLD.item_id = 31 BEGIN SELECT RAISE(IGNORE); END",
    /consume the selected/,
  ],
  [
    "item grant",
    "BEFORE INSERT ON inventory WHEN NEW.item_id = 21 BEGIN SELECT RAISE(IGNORE); END",
    /grant the fishing catch/,
  ],
  [
    "XP award",
    "BEFORE UPDATE OF exp ON users BEGIN SELECT RAISE(IGNORE); END",
    /save fishing experience/,
  ],
  [
    "Journal save",
    "BEFORE INSERT ON fishing_catch_observations BEGIN SELECT RAISE(IGNORE); END",
    /save fishing discovery/,
  ],
  [
    "abundance save",
    "BEFORE INSERT ON fishing_abundance BEGIN SELECT RAISE(IGNORE); END",
    /save fishing abundance/,
  ],
  [
    "receipt save",
    "BEFORE UPDATE ON fishing_state BEGIN SELECT RAISE(IGNORE); END",
    /save the fishing receipt/,
  ],
] as const) {
  test(`a failed ${failure} rolls back every write and allows retry`, (t) => {
    const game = fixture(t);
    setQuantity(game, BAIT, 1); // Rollback must also restore a stack deleted by the cast.
    const before = snapshot(game);
    game.sqlite.exec(`CREATE TRIGGER fail_cast ${body}`);
    assert.throws(() => cast(game), matcher);
    assert.deepEqual(snapshot(game), before);
    game.sqlite.exec("DROP TRIGGER fail_cast");
    assert.equal(expectReceipt(cast(game)).outcome.kind, "caught");
    assert.equal(quantity(game, BAIT), 0);
  });
}

test("malformed ecology or missing reward mapping throws before changing resources", (t) => {
  const game = fixture(t);
  const before = snapshot(game);
  const badEcology = {
    ...catalog.ecology,
    habitats: [{ ...catalog.ecology.habitats[0]!, baseBiteChance: NaN }],
  };
  assert.throws(
    () =>
      cast(game, {
        rolls: [],
        definitions: { ...catalog, ecology: badEcology },
      }),
    /base bite probability/,
  );
  assert.throws(
    () => cast(game, { definitions: { ...catalog, catches: new Map() } }),
    /Missing fishing reward mapping/,
  );
  const badRewards = new Map([["test-fish", { itemId: 999, xp: 7 }]]);
  assert.throws(
    () => cast(game, { definitions: { ...catalog, catches: badRewards } }),
    /Missing fishing catalog item/,
  );
  const badXp = new Map([["test-fish", { itemId: FISH, xp: -1 }]]);
  assert.throws(
    () => cast(game, { definitions: { ...catalog, catches: badXp } }),
    /Invalid fishing reward/,
  );
  assert.deepEqual(snapshot(game), before);
});

test("a forced ordinary cast works with the default random source", (t) => {
  const game = fixture(t);
  const definitions = {
    ...catalog,
    ecology: {
      ...catalog.ecology,
      habitats: [
        {
          ...catalog.ecology.habitats[0]!,
          baseBiteChance: 1,
          population: [{ creatureId: "test-fish", baseWeight: 1 }],
        },
      ],
    },
  };
  const result = casting.castFishingLine(
    game.db,
    1,
    { habitatId: "pond", day: "2026-12-15", expectedRevision: 0 },
    definitions,
    { now: () => new Date(sampleTime) },
  );
  assert.equal(expectReceipt(result).outcome.kind, "caught");
});

const workerSource = `
require("tsx/cjs");
const { parentPort, workerData } = require("node:worker_threads");
const Database = require("better-sqlite3");
const { drizzle } = require("drizzle-orm/better-sqlite3");
const { castFishingLine } = require(workerData.service);
const { consumeInventoryUnit } = require(workerData.inventory);
const sqlite = new Database(workerData.file);
sqlite.pragma("foreign_keys = ON");
const db = drizzle(sqlite);
const gate = new Int32Array(workerData.gate);
let draws = 0;
try {
  parentPort.postMessage("ready");
  if (Atomics.wait(gate, 0, 0, 5000) === "timed-out") throw new Error("Cast worker start timed out");
  if (workerData.spend) {
    const spent = db.transaction(tx => consumeInventoryUnit(tx, 1, workerData.bait), { behavior: "immediate" });
    parentPort.postMessage({ spent });
  } else {
    const result = castFishingLine(db, 1, workerData.request, workerData.catalog, {
      now: () => new Date(workerData.time),
      random: () => [0, 0.99, 0.5][draws++],
    });
    parentPort.postMessage({ result, draws });
  }
} finally {
  sqlite.close();
}
`;

async function race(t: TestContext, game: Game, secondSpendsBait: boolean) {
  const gate = new Int32Array(new SharedArrayBuffer(4));
  const workers = [false, secondSpendsBait].map(
    (spend) =>
      new Worker(workerSource, {
        eval: true,
        workerData: {
          spend,
          gate: gate.buffer,
          file: game.file,
          catalog,
          bait: BAIT,
          time: sampleTime,
          request: {
            habitatId: "pond",
            expectedRevision: 0,
            day: "2026-12-15",
          },
          service: path.resolve(__dirname, "../src/services/fishing/cast.ts"),
          inventory: path.resolve(
            __dirname,
            "../src/services/inventory/inventory.ts",
          ),
        },
      }),
  );
  t.after(async () => {
    await Promise.all(workers.map((worker) => worker.terminate()));
  });
  await Promise.all(workers.map((worker) => once(worker, "message")));
  const results = workers.map((worker) => once(worker, "message"));
  Atomics.store(gate, 0, 1);
  Atomics.notify(gate, 0);
  return (await Promise.all(results)).map(([result]) => result) as (
    { result: ReturnType<typeof cast>; draws: number } | { spent: boolean }
  )[];
}

test("competing connections commit one cast and replay its receipt without another draw", async (t) => {
  const game = fixture(t);
  const results = await race(t, game, false);
  const castResults = results.flatMap((entry) =>
    "result" in entry ? [entry] : [],
  );
  assert.equal(castResults.length, 2);
  const committed = castResults.find(
    (entry) => entry.result.status === "committed",
  );
  const replayed = castResults.find(
    (entry) => entry.result.status === "replay",
  );
  assert.ok(committed);
  assert.ok(replayed);
  assert.equal(committed.draws, 3);
  assert.equal(replayed.draws, 0);
  assert.deepEqual(
    expectReceipt(replayed.result, "replay"),
    expectReceipt(committed.result),
  );
  assert.equal(quantity(game, BAIT), 1);
  assert.equal(quantity(game, FISH), 1);
  assert.equal(player(game).exp, 70);
  assert.equal(snapshot(game).abundance[0]?.ordinaryCatches, 1);
  assert.deepEqual(
    snapshot(game).catches.map(({ catchCount }) => catchCount),
    [1],
  );
});

test("casting and another connection spending the last bait cannot both consume it", async (t) => {
  const game = fixture(t);
  setQuantity(game, BAIT, 1);
  const [castAttempt, spendAttempt] = await race(t, game, true);
  assert.ok(castAttempt && "result" in castAttempt);
  assert.ok(spendAttempt && "spent" in spendAttempt);
  assert.equal(quantity(game, BAIT), 0);
  if (spendAttempt.spent) {
    assert.equal(castAttempt.result.status, "bait-exhausted");
    assert.equal(castAttempt.draws, 0);
    assert.equal(quantity(game, FISH), 0);
  } else {
    assert.equal(castAttempt.result.status, "committed");
    assert.equal(castAttempt.draws, 3);
    assert.equal(quantity(game, FISH), 1);
  }
});
