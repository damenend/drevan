import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, test, type TestContext } from "node:test";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { craftingReviews, inventory, items, users } from "../src/db/schema";
import { gatelatch } from "../src/db/crafting-catalog";
import { mineralDeposits } from "../src/db/ruins-mining-catalog";

let reviews: typeof import("../src/services/crafting/reviews");
let finishCraft: typeof import("../src/services/crafting/finish").finishCraft;
const directory = mkdtempSync(path.join(tmpdir(), "drevan-crafting-"));
const original = process.env;
before(async () => {
  // The default connection stays empty. Every service call must use the injected save.
  process.env = {
    ...original,
    NODE_ENV: "test",
    DOTENV_CONFIG_PATH: path.join(directory, "no.env"),
    DATABASE_URL: path.join(directory, "unused.sqlite"),
    SESSION_SECRET: "crafting-tests",
  };
  reviews = await import("../src/services/crafting/reviews.js");
  ({ finishCraft } = await import("../src/services/crafting/finish.js"));
});
after(async () => {
  const { db } = await import("../src/db/index.js");
  db.$client.close();
  process.env = original;
  rmSync(directory, { recursive: true, force: true });
});

function setup(t: TestContext) {
  const sqlite = new Database(":memory:");
  t.after(() => {
    sqlite.close();
  });
  sqlite.pragma("foreign_keys = ON");
  const db = drizzle(sqlite);
  migrate(db, { migrationsFolder: path.resolve(__dirname, "../drizzle") });
  db.insert(users)
    .values({
      id: 1,
      name: "Mira",
      email: "mira@example.test",
      passwordHash: "unused",
      hp: 7,
      gold: 40,
    })
    .run();
  db.insert(items)
    .values([
      {
        id: 1,
        ...mineralDeposits["copper-deposit"].material,
        type: "material",
      },
      {
        id: 2,
        ...mineralDeposits["ferrite-deposit"].material,
        type: "material",
      },
      { id: 3, ...gatelatch },
    ])
    .run();
  db.insert(inventory)
    .values([1, 2].map((itemId) => ({ userId: 1, itemId, quantity: 2 })))
    .run();
  const buyer = reviews.purchaseBuyer(1, "first sign-in");
  const form = () => reviews.craftingReviewForm(buyer, "gatelatch");
  const submit = (token: string) =>
    reviews.reviewCraft(buyer, "gatelatch", token, db);
  function start(token = form()) {
    const result = submit(token);
    assert.ok(typeof result !== "string", String(result));
    return result;
  }
  const finish = (id: string, action: "confirm" | "cancel" = "confirm") =>
    finishCraft(buyer, id, action, db);
  const rows = () => db.select().from(craftingReviews).all();
  const state = () => ({
    player: db.select().from(users).get(),
    stacks: db.select().from(inventory).orderBy(inventory.itemId).all(),
  });
  return { db, sqlite, buyer, form, submit, start, finish, rows, state };
}

test("a blocked preview saves nothing, and the exact fee can be spent down to zero", (t) => {
  const { db, start, finish, rows, state, submit, form } = setup(t);
  db.update(users).set({ gold: 14 }).run();
  assert.equal(submit(form()), "insufficient-gold");
  db.update(users).set({ gold: 15, ruinsTile: 0 }).run();
  assert.equal(submit(form()), "in-expedition");
  db.update(users).set({ ruinsTile: null }).run();
  db.update(inventory).set({ protected: true }).run();
  assert.equal(submit(form()), "protected");
  assert.deepEqual(rows(), []);
  db.update(inventory).set({ protected: false }).run();
  const first = start();
  const second = start();
  assert.ok(typeof finish(first.id) !== "string");
  const after = state();
  assert.equal(after.player?.gold, 0);
  assert.equal(finish(second.id), "missing-ingredients");
  assert.deepEqual(state(), after);
});

test("one signed form saves one review, and cancelling it spends nothing", (t) => {
  const { state, form, submit, start, finish, rows } = setup(t);
  const before = state();
  const token = form();
  const review = start(token);
  assert.equal(review.status, "pending");
  assert.deepEqual(review.snapshot.ingredients, [
    { itemId: 1, name: "Copper Ore", quantity: 2, owned: 2 },
    { itemId: 2, name: "Ferrite Ore", quantity: 2, owned: 2 },
  ]);
  assert.equal(review.snapshot.ingredientSaleValue, 14);
  assert.deepEqual(submit(token), review);
  assert.equal(rows().length, 1);
  assert.deepEqual(state(), before);
  assert.equal(finish(review.id, "cancel"), "cancelled");
  assert.equal(finish(review.id), "unavailable");
  assert.equal(submit(token), "invalid");
  assert.equal(rows()[0].status, "cancelled");
  assert.deepEqual(state(), before);
});

test("a repeated confirmation returns the same receipt after the last ore was consumed", (t) => {
  const { db, buyer, state, start, form, submit, finish, rows } = setup(t);
  const before = state();
  const token = form();
  const review = start(token);
  const receipt = finish(review.id);
  assert.ok(typeof receipt !== "string");
  assert.equal(receipt.status, "completed");
  assert.deepEqual(receipt.snapshot, review.snapshot);
  assert.deepEqual(finish(review.id), receipt);
  assert.deepEqual(submit(token), receipt);
  assert.equal(rows().length, 1);
  assert.equal(rows()[0].status, "completed");
  const { player, stacks } = state();
  assert.deepEqual(player, { ...before.player, gold: 25 });
  assert.deepEqual(
    stacks.map(({ itemId, quantity }) => [itemId, quantity]),
    [[3, 1]],
  );
  db.delete(inventory).run();
  db.update(users).set({ gold: 0 }).run();
  assert.deepEqual(reviews.getCraftingReview(buyer, review.id, db), receipt);
  assert.deepEqual(finish(review.id), receipt);
  assert.deepEqual(state().stacks, []);
});

test("partial stacks survive and a second intentional craft requires a new review", (t) => {
  const { db, start, finish, state } = setup(t);
  db.update(inventory).set({ quantity: 4 }).run();
  const first = start();
  const receipt = finish(first.id);
  assert.deepEqual(
    state().stacks.map((s) => s.quantity),
    [2, 2, 1],
  );
  const second = start();
  assert.notEqual(first.id, second.id);
  assert.deepEqual(finish(first.id), receipt);
  assert.ok(typeof finish(second.id) !== "string");
  assert.equal(state().player?.gold, 10);
  assert.deepEqual(
    state().stacks.map((s) => [s.itemId, s.quantity]),
    [[3, 2]],
  );
});

test("review tokens, pending reviews and receipts belong to one player and sign-in", (t) => {
  const { buyer, db, state, start, submit, finish, form, rows } = setup(t);
  const token = form();
  const others = [
    reviews.purchaseBuyer(2, "first sign-in"),
    reviews.purchaseBuyer(1, "later sign-in"),
  ];
  assert.equal(submit(reviews.craftingReviewForm(buyer, "other")), "invalid");
  assert.equal(submit(token + "x"), "invalid");
  for (const other of others)
    assert.equal(reviews.reviewCraft(other, "gatelatch", token, db), "invalid");
  assert.equal(rows().length, 0);
  const review = start(token);
  for (const status of ["pending", "completed"]) {
    if (status === "completed") finish(review.id);
    const before = state();
    for (const other of others) {
      assert.equal(reviews.getCraftingReview(other, review.id, db), undefined);
      assert.equal(finishCraft(other, review.id, "confirm", db), "unavailable");
      assert.equal(finishCraft(other, review.id, "cancel", db), "unavailable");
    }
    assert.equal(rows()[0].status, status);
    assert.deepEqual(state(), before);
  }
});

test("future and expired forms cannot create reviews or reopen expired records", (t) => {
  const { form, start, submit, finish, rows, state } = setup(t);
  const before = state();
  const now = Date.now();
  const window = 30 * 60_000;
  t.mock.timers.enable({ apis: ["Date"], now });
  const token = form();
  t.mock.timers.setTime(now - 1);
  assert.equal(submit(token), "invalid");
  t.mock.timers.setTime(now);
  const review = start(token);
  t.mock.timers.tick(window);
  assert.equal(finish(review.id), "unavailable");
  assert.equal(submit(token), "expired");
  assert.equal(rows().length, 0);
  assert.deepEqual(state(), before);
});

test("a pending review has its own deadline and receipts expire seven days after completion", (t) => {
  const { db, buyer, form, start, submit, finish, rows } = setup(t);
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() });
  const token = form();
  t.mock.timers.tick(15 * 60_000);
  const review = start(token);
  t.mock.timers.tick(15 * 60_000);
  assert.deepEqual(submit(token), review);
  const receipt = finish(review.id);
  assert.ok(typeof receipt !== "string");
  t.mock.timers.tick(7 * 24 * 60 * 60_000 - 1);
  assert.deepEqual(finish(review.id), receipt);
  t.mock.timers.tick(1);
  assert.equal(reviews.getCraftingReview(buyer, review.id, db), undefined);
  assert.equal(submit(token), "expired");
  assert.equal(rows().length, 0);
});

for (const [change, sql, reason] of [
  [
    "protecting a stack",
    "UPDATE inventory SET protected=1 WHERE item_id=1",
    "protected",
  ],
  [
    "selling one ore",
    "UPDATE inventory SET quantity=1 WHERE item_id=2",
    "missing-ingredients",
  ],
  [
    "collecting extra ore",
    "UPDATE inventory SET quantity=3 WHERE item_id=1",
    "changed",
  ],
  ["spending the fee", "UPDATE users SET gold=14", "insufficient-gold"],
  ["changing affordable gold", "UPDATE users SET gold=39", "changed"],
  ["entering The Ruins", "UPDATE users SET ruins_tile=0", "in-expedition"],
  [
    "filling the output stack",
    "INSERT INTO inventory(user_id,item_id,quantity) VALUES(1,3,9007199254740991)",
    "full",
  ],
  [
    "changing an equip requirement",
    "UPDATE items SET level=4 WHERE id=3",
    "changed",
  ],
  [
    "changing a bonus",
    "UPDATE items SET equipment_modifiers='[]' WHERE id=3",
    "changed",
  ],
  [
    "changing the ore value",
    "UPDATE items SET sell_price=10 WHERE id=1",
    "changed",
  ],
] as const) {
  test(change + " after review rejects confirmation without spending", (t) => {
    const { sqlite, start, finish, rows, state, submit, form } = setup(t);
    const token = form();
    const { id } = start(token);
    sqlite.exec(sql);
    const before = state();
    assert.equal(finish(id), reason);
    assert.equal(rows()[0].status, "rejected");
    assert.equal(finish(id), "unavailable");
    assert.equal(submit(token), "invalid");
    assert.deepEqual(state(), before);
  });
}

test("invalid snapshots fail closed and changed fees require a new review", (t) => {
  const { db, start, finish, rows, state, submit, form } = setup(t);
  const token = form();
  const { id, snapshot } = start(token);
  const before = state();
  for (const text of [
    "{",
    "null",
    ...[
      { version: 2 },
      { gold: -1 },
      { output: { ...snapshot.output, owned: -1 } },
      { ingredients: [] },
      { ingredients: [snapshot.ingredients[0], snapshot.ingredients[0]] },
      { outputTerms: { ...snapshot.outputTerms, modifiers: [{}] } },
    ].map((change) => JSON.stringify({ ...snapshot, ...change })),
  ]) {
    db.update(craftingReviews).set({ snapshot: text }).run();
    assert.equal(submit(token), "invalid");
    assert.equal(finish(id), "unavailable");
  }
  db.update(craftingReviews)
    .set({ snapshot: JSON.stringify({ ...snapshot, recipeKey: "another" }) })
    .run();
  assert.equal(submit(token), "invalid");
  db.update(craftingReviews)
    .set({ snapshot: JSON.stringify({ ...snapshot, goldCost: 25 }) })
    .run();
  assert.equal(finish(id), "changed");
  assert.equal(rows()[0].status, "rejected");
  assert.deepEqual(state(), before);
});

for (const [name, event] of [
  ["fee", "UPDATE OF gold ON users"],
  ["second ingredient", "DELETE ON inventory WHEN OLD.item_id=2"],
  ["grant", "INSERT ON inventory WHEN NEW.item_id=3"],
  ["receipt", "UPDATE ON crafting_reviews"],
]) {
  test(
    "a failed " + name + " write rolls back the craft and permits a retry",
    (t) => {
      const { sqlite, start, finish, rows, state } = setup(t);
      const { id } = start();
      const before = state();
      sqlite.exec(
        "CREATE TRIGGER block_write BEFORE " +
          event +
          " BEGIN SELECT RAISE(IGNORE); END;",
      );
      assert.throws(() => finish(id), /Craft/);
      assert.deepEqual(state(), before);
      assert.equal(rows()[0].status, "pending");
      sqlite.exec("DROP TRIGGER block_write");
      assert.ok(typeof finish(id) !== "string");
      assert.equal(state().player?.gold, 25);
    },
  );
}
