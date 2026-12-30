import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { test } from "node:test";
import { startShop } from "./commerce-fixture";
import {
  ingredients,
  recipes,
  validateCraftingCatalog,
  craftedEquipment,
} from "../src/db/crafting-catalog";

const base = "/game/crafting";

test("the Artificer uses the seeded catalog and saves each craft exactly once", async (t) => {
  await using cleanup = new AsyncDisposableStack();
  const {
    sqlite,
    databasePath,
    get,
    post,
    review: purchase,
    confirm: buy,
    setCookie,
  } = await startShop(cleanup);
  const seed = () =>
    execFileSync(process.execPath, ["--import", "tsx", "src/db/seed.ts"], {
      cwd: path.resolve(__dirname, ".."),
      env: {
        ...process.env,
        DATABASE_URL: databasePath,
        DOTENV_CONFIG_PATH: path.join(path.dirname(databasePath), "no.env"),
      },
    });
  seed();
  const { verifyGameCatalog, db } = await import("../src/db/index.js");
  const { items } = await import("../src/db/schema.js");
  verifyGameCatalog();

  function supply(name: string, count: number, protect = false) {
    const item = sqlite
      .prepare("SELECT id FROM items WHERE name=?")
      .pluck()
      .get(name);
    assert.ok(item, name);
    sqlite
      .prepare(
        "INSERT INTO inventory(user_id,item_id,quantity,protected) VALUES(1,?,?,?) ON CONFLICT(user_id,item_id) DO UPDATE SET quantity=excluded.quantity, protected=excluded.protected",
      )
      .run(item, count, Number(protect));
  }
  const owned = (name: string) =>
    sqlite
      .prepare(
        "SELECT quantity FROM inventory JOIN items ON item_id=items.id WHERE user_id=1 AND name=?",
      )
      .pluck()
      .get(name);
  const player = () =>
    sqlite
      .prepare("SELECT gold,hp,equipped_accessory_id FROM users WHERE id=1")
      .get();
  const gold = () =>
    sqlite.prepare("SELECT gold FROM users WHERE id=1").pluck().get();
  const status = (id: string) =>
    sqlite
      .prepare("SELECT status FROM crafting_reviews WHERE id=?")
      .pluck()
      .get(id);
  const redirect = async (
    action: string,
    fields: Record<string, string> | URLSearchParams,
  ) => {
    const response = await post(base + "/" + action, fields);
    assert.equal(response.status, 303);
    const url = response.headers.get("location");
    assert.ok(url);
    return url;
  };
  async function fields(recipeKey: string) {
    const html = await get(base);
    const forms = Array.from(
      html.matchAll(
        /<form [^>]*action="\/game\/crafting\/review"[^>]*>(.*?)<\/form>/g,
      ),
    );
    const form = forms.find(([, text]) =>
      text.includes('value="' + recipeKey + '"'),
    );
    const token = form?.[1].match(/name="token" value="([^"]+)"/)?.[1];
    assert.ok(token, recipeKey);
    return { recipeKey, token };
  }
  async function review(key: string) {
    const form = await fields(key);
    const url = await redirect("review", form);
    assert.match(url, /\/review\/[a-f0-9]{32}/);
    const html = await get(url);
    const reviewId = html.match(/name="reviewId" value="([^"]+)"/)?.[1];
    assert.equal(reviewId, form.token.split(".")[0]);
    assert.ok(reviewId);
    return { reviewId };
  }
  await t.test(
    "all six definitions validate and a seed refresh preserves IDs and protection",
    async () => {
      const rows = db.select().from(items).all();
      assert.equal(craftedEquipment.length, 5);
      assert.equal(recipes.length, 6);
      for (const recipe of recipes)
        assert.ok((await get(base)).includes(recipe.output.name));
      const [first] = recipes;
      assert.throws(() => ingredients(["Copper Ore", 1], ["Copper Ore", 1]));
      assert.throws(() => validateCraftingCatalog(rows, [first, first]));
      assert.throws(() =>
        validateCraftingCatalog(rows.filter((r) => r.name !== "Gatelatch")),
      );
      for (const change of [
        { goldCost: Number.MAX_SAFE_INTEGER },
        { ingredients: { "Copper Ore": 0 } },
        { ingredients: { "Copper Ore": 1.2 } },
        { ingredients: { Unknown: 1 } },
        { output: { name: "Gatelatch", quantity: -1 } },
      ]) {
        assert.throws(() =>
          validateCraftingCatalog(rows, [{ ...first, ...change }]),
        );
      }
      supply("Ferrite Ore", 2, true);
      const inventory = () =>
        sqlite
          .prepare("SELECT * FROM inventory WHERE user_id=1 ORDER BY id")
          .all();
      const before = inventory();
      seed();
      verifyGameCatalog();
      assert.deepEqual(inventory(), before);
      assert.deepEqual(db.select().from(items).all(), rows);
    },
  );
  await t.test(
    "malformed forms fail and retries return a saved receipt after the output is gone",
    async () => {
      sqlite.exec("UPDATE users SET gold=15,hp=7 WHERE id=1");
      supply("Copper Ore", 2);
      supply("Ferrite Ore", 2);
      const form = await fields("gatelatch");
      const duplicate = new URLSearchParams(form);
      duplicate.append("recipeKey", "gatelatch");
      for (const bad of [
        duplicate,
        { ...form, recipeKey: "rot-shrimp" },
        { ...form, recipeKey: "unknown" },
        { recipeKey: "gatelatch", token: "" },
      ])
        assert.match(await redirect("review", bad), /result=invalid/);
      const url = await redirect("review", {
        ...form,
        userId: "2",
        goldCost: "0",
        quantity: "99",
      });
      assert.equal(await redirect("review", form), url);
      const body = await get(url);
      assert.match(body, /2 Copper Ore · 0 left/);
      assert.match(body, /Gold after crafting<\/dt><dd>0/);
      const reviewId = form.token.split(".")[0];
      const replay = () => redirect("confirm", { reviewId });
      const receipts = await Promise.all([replay(), replay()]);
      assert.equal(receipts[0], receipts[1]);
      assert.match(receipts[0], /\/receipt\//);
      assert.equal(owned("Copper Ore"), undefined);
      assert.equal(owned("Ferrite Ore"), undefined);
      assert.equal(owned("Gatelatch"), 1);
      assert.deepEqual(player(), {
        gold: 0,
        hp: 7,
        equipped_accessory_id: null,
      });
      const receipt = await get(receipts[0]);
      assert.match(receipt, /You made Gatelatch/);
      assert.match(receipt, /view=inventory&amp;category=accessory/);
      sqlite.exec(
        "DELETE FROM inventory WHERE item_id=(SELECT id FROM items WHERE name='Gatelatch'); UPDATE users SET gold=40 WHERE id=1",
      );
      assert.match(await get(receipts[0]), /Gold after crafting<\/dt><dd>0/);
      supply("Copper Ore", 2);
      supply("Ferrite Ore", 2);
      const second = await review("gatelatch");
      assert.notEqual(second.reviewId, reviewId);
      assert.match(await redirect("confirm", second), /\/receipt\//);
      assert.equal(await replay(), receipts[0]);
      assert.equal(owned("Gatelatch"), 1);
      assert.equal(gold(), 25);
    },
  );
  await t.test(
    "bait shares the shop stack and the full batch must fit",
    async () => {
      const bait = sqlite
        .prepare(
          "SELECT id,price,sell_price FROM items WHERE fishing_key='rot-shrimp'",
        )
        .get() as { id: number; price: number; sell_price: null };
      assert.equal(bait.price, 3);
      assert.equal(bait.sell_price, null);
      await buy(await purchase({ ["items[item-" + bait.id + "]"]: "3" }));
      assert.equal(owned("Rot Shrimp"), 3);
      supply("Bog Shrimp", 2);
      supply("Plague Shrimp", 2);
      const first = await review("rot-shrimp");
      assert.match(await redirect("confirm", first), /receipt/);
      assert.equal(owned("Rot Shrimp"), 7);
      const next = await review("rot-shrimp");
      supply("Rot Shrimp", Number.MAX_SAFE_INTEGER - 3);
      assert.match(await redirect("confirm", next), /result=full/);
      assert.equal(owned("Bog Shrimp"), 1);
      assert.equal(owned("Plague Shrimp"), 1);
      assert.equal(gold(), 14);
    },
  );
  await t.test(
    "buying Glassscale and catching it both work, only the Journal proves a source",
    async () => {
      sqlite.exec("UPDATE users SET gold=400 WHERE id=1");
      await redirect("track", { recipeKey: "springglass-pendant" });
      const fish = sqlite
        .prepare("SELECT id FROM items WHERE fishing_key='glassscale'")
        .pluck()
        .get();
      await buy(await purchase({ ["items[item-" + fish + "]"]: "2" }));
      assert.equal(owned("Glassscale"), 2);
      supply("Emerald Catfish", 2);
      const pendant = await review("springglass-pendant");
      assert.match(await redirect("confirm", pendant), /receipt/);
      assert.doesNotMatch(await get(base), /You caught Glassscale/);
      sqlite.exec(
        "INSERT INTO fishing_catch_observations(user_id,creature_id,habitat_id,rod_id,hook_id,bait_key,catch_count,first_caught_at) VALUES (1,'glassscale','nexaris-spring','simple-fishing-rod','iron-hook','',2,'2026-12-01')",
      );
      assert.match(await get(base), /You caught Glassscale in Nexaris Spring/);
      supply("Glassscale", 2);
      assert.match(
        await redirect("confirm", await review("springglass-pendant")),
        /receipt/,
      );
      assert.equal(owned("Springglass Pendant"), 2);
    },
  );
  await t.test(
    "protection, rollback, stale stacks and cancel are safe for Aetherweave",
    async () => {
      supply("Crystallized Aether", 1);
      supply("Copper Ore", 2);
      supply("Ferrite Ore", 4);
      const blocked = await review("aetherweave");
      supply("Copper Ore", 2, true);
      const before = player();
      assert.match(await redirect("confirm", blocked), /result=protected/);
      assert.equal(status(blocked.reviewId), "rejected");
      supply("Copper Ore", 2);
      const stale = await review("aetherweave");
      supply("Copper Ore", 1);
      assert.match(
        await redirect("confirm", stale),
        /result=missing-ingredients/,
      );
      assert.equal(owned("Copper Ore"), 1);
      supply("Copper Ore", 2);
      const cancelled = await review("aetherweave");
      await redirect("cancel", cancelled);
      assert.match(await redirect("confirm", cancelled), /result=unavailable/);
      const next = await review("aetherweave");
      sqlite.exec(
        "CREATE TRIGGER failed_grant BEFORE INSERT ON inventory BEGIN SELECT RAISE(IGNORE); END;",
      );
      try {
        assert.match(await redirect("confirm", next), /result=failed/);
        assert.deepEqual(player(), before);
        assert.equal(owned("Crystallized Aether"), 1);
        assert.equal(owned("Ferrite Ore"), 4);
        assert.equal(owned("Aetherweave"), undefined);
        assert.equal(status(next.reviewId), "pending");
      } finally {
        sqlite.exec("DROP TRIGGER failed_grant");
      }
      const beforeRace = Number(gold());
      await Promise.all([redirect("confirm", next), redirect("cancel", next)]);
      const won = status(next.reviewId) === "completed";
      assert.equal(owned("Aetherweave"), won ? 1 : undefined);
      assert.equal(gold(), beforeRace - (won ? 75 : 0));
      if (!won) await redirect("confirm", await review("aetherweave"));
      assert.equal(owned("Aetherweave"), 1);
    },
  );
  await t.test(
    "making Spinewheel updates the tracked Regulator and keeps the Signet",
    async () => {
      await redirect("track", { recipeKey: "containment-regulator" });
      assert.match(await get(base), /Seek the keeper/);
      sqlite.exec(
        "INSERT INTO ruins_boss_victories VALUES(1,'containment-architect')",
      );
      supply("Architect's Core", 3);
      supply("Primal Cobalt", 6);
      supply("Resonant Quartz", 2);
      supply("Decay Spine", 1);
      supply("Architect's Signet", 1);
      await redirect("confirm", await review("spinewheel"));
      const tracked = await get(base);
      assert.match(tracked, /You defeated the Containment Architect/);
      assert.match(tracked, /You still need 2 Architect&#x27;s Core/);
      assert.equal(owned("Spinewheel"), 1);
      assert.equal(owned("Architect's Core"), 1);
      supply("Architect's Core", 3);
      await redirect("confirm", await review("containment-regulator"));
      assert.equal(owned("Containment Regulator"), 1);
      assert.equal(owned("Architect's Signet"), 1);
    },
  );
  await t.test(
    "a different character cannot read or submit a private review or receipt",
    async () => {
      supply("Copper Ore", 2);
      supply("Ferrite Ore", 2);
      const pending = await review("gatelatch");
      const latest = (await get(base)).match(
        /href="(\/game\/crafting\/receipt\/[a-f0-9]+)"/,
      )?.[1];
      assert.ok(latest);
      const signup = await post("/signup", {
        name: "Second crafter",
        email: "second@example.test",
        avatarModel: "female",
        password: "test password",
        passwordConfirmation: "test password",
      });
      setCookie(signup);
      const cookie = signup.headers.get("set-cookie")?.split(";")[0];
      assert.ok(cookie);
      for (const url of [latest, base + "/review/" + pending.reviewId]) {
        const response: Response = await fetch(new URL(url, signup.url), {
          headers: { cookie },
          redirect: "manual",
        });
        assert.equal(response.status, 303);
        const location = response.headers.get("location");
        assert.equal(location, base + "?result=unavailable#craft-result");
        const page = await get(location);
        assert.match(page, /This review is unavailable/);
        assert.doesNotMatch(
          page,
          /Confirm craft|You made |Latest crafting receipt/,
        );
      }
      assert.match(await redirect("confirm", pending), /result=unavailable/);
      assert.equal(status(pending.reviewId), "pending");
    },
  );
});
