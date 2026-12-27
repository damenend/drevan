import { expectTrade } from "./playtest-commerce.mjs";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";

export async function runFishingBaselineJourney({
  browser,
  base,
  database,
  signup,
  fishWithDraws,
  outcomeDraw,
  output,
}) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
  });
  let native;
  const samples = {};
  const driftwater = base + "/game/fishing";
  try {
    await context.route("https://fonts.googleapis.com/**", (route) =>
      route.abort(),
    );
    const response = await context.request.post(base + "/signup", {
      headers: { origin: base },
      form: {
        ...signup,
        name: "Fishing baseline",
        email: "f28a@example.test",
      },
    });
    assert.equal(response.status(), 200);
    const user = database
      .prepare("SELECT * FROM users WHERE email = ?")
      .get("f28a@example.test");
    const player = () =>
      database
        .prepare("SELECT exp, hp, gold FROM users WHERE id = ?")
        .get(user.id);
    const state = () =>
      database
        .prepare("SELECT * FROM fishing_state WHERE user_id = ?")
        .get(user.id);
    const quantity = (key) =>
      database
        .prepare(
          "SELECT quantity FROM inventory JOIN items ON item_id = items.id WHERE user_id = ? AND fishing_key = ?",
        )
        .get(user.id, key)?.quantity ?? 0;
    const page = await context.newPage();
    const button = (name, current = page) =>
      current.getByRole("button", { name, exact: true });
    const heading = (name, current = page) =>
      current.getByRole("heading", { name, exact: true });
    async function time(label, action) {
      const start = performance.now();
      await action();
      (samples[label] ??= []).push(Math.round(performance.now() - start));
    }
    async function checkout(selection, selling) {
      const { check } = expectTrade(database, user.id, selection, selling);
      const action = selling ? "sale" : "purchase";
      const token = await page
        .locator('input[name="review"]')
        .first()
        .inputValue();
      const order = token.split(".")[0];
      await button("Review " + action).click();
      await heading("Review " + action).waitFor();
      check(await page.content(), order, false);
      await button("Confirm " + action).click();
      await page
        .getByText(selling ? "Sale complete." : "Purchase complete.", {
          exact: true,
        })
        .waitFor();
      check(await page.content(), order, true);
    }
    async function buy(category, quantities) {
      await time("Emporium purchase", async () => {
        await page.goto(base + "/game/store?category=" + category);
        for (const [item, quantity] of Object.entries(quantities))
          await page
            .getByLabel("Quantity of " + item, { exact: true })
            .fill(String(quantity));
        await checkout(quantities, false);
      });
    }
    async function setup(bait, equipStarter = false) {
      await time("save setup", async () => {
        await page.locator("#fishing-setup > summary").click();
        if (equipStarter) {
          await page
            .getByLabel("Rod", { exact: true })
            .selectOption({ label: "Simple Fishing Rod" });
          await page
            .getByLabel("Hook", { exact: true })
            .selectOption({ label: "Iron Hook" });
        }
        await page
          .getByLabel("Bait", { exact: true })
          .selectOption({ label: bait });
        await button("Save setup").click();
        await page.getByText("Fishing setup saved.", { exact: true }).waitFor();
      });
    }
    async function cast(draws, result, label, current = page) {
      const revision = state().revision;
      await fishWithDraws(draws, () =>
        time(label, async () => {
          await button("Cast line", current).click();
          await current
            .locator(
              `[data-driftwater] input[name="revision"][value="${revision + 1}"]`,
            )
            .first()
            .waitFor({ state: "attached" });
          await heading(result, current).waitFor();
        }),
      );
      assert.equal(state().revision, revision + 1);
    }
    async function habitat(id, name) {
      await time("change habitat", async () => {
        await page.getByLabel("Habitat", { exact: true }).selectOption(id);
        await button("Change habitat").click();
        await heading(name).waitFor();
      });
      assert.equal(state().habitat_id, id);
    }
    await page.goto(driftwater);
    assert.equal(user.gold, 125);
    assert.equal(user.exp, 0);
    assert.ok(await button("Cast line").isDisabled());
    await buy("fishing-gear", { "Simple Fishing Rod": 1, "Iron Hook": 1 });
    await page.goto(driftwater);
    await setup("Unbaited", true);
    const murkfin = outcomeDraw("nexaris-spring", "murkfin", null);
    await cast([0, murkfin], "Caught Murkfin", "enhanced catch");
    await page
      .getByRole("link", { name: "Fishing Journal", exact: true })
      .click();
    await page.getByRole("link", { name: "Back to The Driftwater" }).click();
    await heading("Ready to fish").waitFor();

    await cast([0, murkfin], "Caught Murkfin", "enhanced catch");
    await page.goto(base + "/game/store");
    await page.getByRole("link", { name: "Nexaris", exact: true }).click();
    await page
      .getByRole("link", { name: "The Driftwater", exact: true })
      .click();
    await heading("Ready to fish").waitFor();

    await cast([0, murkfin], "Caught Murkfin", "enhanced catch");
    assert.equal(quantity("murkfin"), 3);
    await setup("Murkfin");
    await heading("Caught Murkfin").waitFor();
    await habitat("kinetic-reservoir", "Kinetic Reservoir");
    await heading("Ready to fish").waitFor();
    await cast([0.99, 0.99], "Nothing bit this time.", "self-caught bait miss");
    assert.equal(quantity("murkfin"), 2);
    await time("sell catch", async () => {
      await page.goto(base + "/game/store?view=sell&category=fish");
      await page.getByLabel("Quantity of Murkfin to sell").fill("1");
      await checkout({ Murkfin: 1 }, true);
    });
    assert.equal(quantity("murkfin"), 1);

    await buy("fishing-bait", { "Bread Ball": 2, "Ember Scraps": 1 });
    await page.goto(driftwater);
    await habitat("nexaris-spring", "Nexaris Spring");
    await setup("Bread Ball");
    await cast(
      [0, outcomeDraw("nexaris-spring", "murkfin", "bread-ball"), 0.99],
      "Caught Murkfin",
      "enhanced baited catch",
    );
    await cast(
      [0.99, 0.99],
      "Nothing bit this time.",
      "exhaust purchased bait",
    );
    assert.equal(quantity("bread-ball"), 0);
    assert.ok(await button("Cast line").isDisabled());
    await button("Switch to unbaited").click();
    await habitat("kinetic-reservoir", "Kinetic Reservoir");
    await page.goto(base + "/game/fishing-journal/murkfin");
    await heading("Murkfin").waitFor();
    // The only usable setup is unbaited because the Bread Ball is gone.
    await time("restore Journal setup", async () => {
      await button("Use this setup").click();
      await page.getByText("Fishing setup saved.", { exact: true }).waitFor();
    });
    assert.equal(state().bait_id, null);
    assert.equal(state().habitat_id, "nexaris-spring");

    native = await browser.newContext({
      javaScriptEnabled: false,
      viewport: { width: 1280, height: 800 },
      storageState: await context.storageState(),
    });
    await native.route("https://fonts.googleapis.com/**", (route) =>
      route.abort(),
    );
    const nativePage = await native.newPage();
    await nativePage.goto(driftwater);
    for (let i = 0; i < 12; i++) {
      await nativePage.reload();
      await cast([0.99], "Nothing bit this time.", "native miss", nativePage);
      await page.reload();
      await cast([0.99], "Nothing bit this time.", "enhanced miss");
    }

    await setup("Ember Scraps");
    database.prepare("UPDATE users SET hp = 1 WHERE id = ?").run(user.id);
    await cast(
      [0, outcomeDraw("nexaris-spring", "cinder-minnow", "ember-scraps"), 0.99],
      "Hostile encounter: Cinder Minnow",
      "hostile handoff",
    );
    const originalRandom = Math.random;
    // Use the standard battle engine, with a fixed high draw to resolve a defeat fixture at 1 HP.
    Math.random = () => 0.99;
    try {
      await time("engage hostile", async () => {
        await button("Engage").click();
        await page
          .getByText(/Defeat/i)
          .first()
          .waitFor();
      });
    } finally {
      Math.random = originalRandom;
    }
    assert.equal(player().hp, 0);
    await time("Sanctum revival and heal", async () => {
      await page.goto(base + "/game/hospital");
      await page.getByRole("button", { name: /^Revive/ }).click();
      await page.getByText(/Revived with 1 HP/).waitFor();
      await button("Heal").click();
      await page.waitForURL(/healed=/);
    });
    assert.ok(player().hp > 1);

    const NativeDate = Date;
    let clock = "2026-12-16T05:59:59.000Z";
    globalThis.Date = class extends NativeDate {
      constructor(...args) {
        super(...(args.length ? args : [clock]));
      }
      static now() {
        return NativeDate.parse(clock);
      }
    };
    try {
      database
        .prepare(
          `INSERT INTO fishing_abundance VALUES (?, 'nexaris-spring', '2026-12-15', 500)
        ON CONFLICT(user_id, habitat_id) DO UPDATE SET day = excluded.day, ordinary_catches = 500`,
        )
        .run(user.id);
      await page.goto(driftwater);
      const meter = page.getByRole("meter", { name: "Local abundance" });
      assert.equal(await meter.getAttribute("aria-valuetext"), "Very scarce");
      clock = "2026-12-16T06:00:00.000Z";
      await time("midnight reload", () => page.reload());
      assert.equal(await meter.getAttribute("aria-valuetext"), "Abundant");
    } finally {
      globalThis.Date = NativeDate;
    }

    await page.goto(base + "/game/arena");
    const before = player();
    const dominionTarget = 3;
    const dominionFights = 6;
    let dominionHealing = 0;
    for (let fight = 0; fight < dominionFights; fight++) {
      const beforeFight = player();
      await time("Dominion fight and report", async () => {
        await page
          .getByLabel("Training dummy level")
          .fill(String(dominionTarget));
        await button("Fight training dummy").click();
        await heading("Battle result").waitFor();
      });
      assert.equal(player().exp - beforeFight.exp, 30);
      const beforeHeal = player();
      await time("Dominion Sanctum round trip", async () => {
        await page.goto(base + "/game/hospital");
        if (await button("Heal").count()) {
          await button("Heal").click();
          await page.waitForURL(/healed=/);
        } else {
          await page
            .getByText("You’re at full health.", { exact: true })
            .waitFor();
        }
        await page.goto(base + "/game/arena");
      });
      dominionHealing += beforeHeal.gold - player().gold;
    }
    const after = player();
    // Exercise the recovery entry point with a second fresh, impoverished save.
    const recoveryContext = await browser.newContext();
    try {
      await recoveryContext.route("https://fonts.googleapis.com/**", (route) =>
        route.abort(),
      );
      const recoveredSignup = await recoveryContext.request.post(
        base + "/signup",
        {
          headers: { origin: base },
          form: {
            ...signup,
            name: "Tackle recovery",
            email: "f28a-recovery@example.test",
          },
        },
      );
      assert.equal(recoveredSignup.status(), 200);
      database
        .prepare("UPDATE users SET gold = 0 WHERE email = ?")
        .run("f28a-recovery@example.test");
      const recoveryPage = await recoveryContext.newPage();
      await recoveryPage.goto(driftwater);
      await time("recover starter tackle", async () => {
        await button("Recover starter tackle", recoveryPage).click();
        await recoveryPage
          .getByLabel("Rod", { exact: true })
          .locator("option")
          .filter({ hasText: "Simple Fishing Rod" })
          .waitFor({ state: "attached" });
      });
      const recovered = database
        .prepare(
          `SELECT count(*) AS pieces FROM inventory
        JOIN users ON users.id = user_id JOIN items ON items.id = item_id
        WHERE users.email = ? AND fishing_key IN ('simple-fishing-rod', 'iron-hook')`,
        )
        .get("f28a-recovery@example.test");
      assert.equal(recovered.pieces, 2);
    } finally {
      await recoveryContext.close();
    }
    writeFileSync(
      output,
      JSON.stringify(
        {
          browser: browser.version(),
          viewport: "1280x800",
          samples,
          dominion: {
            target: dominionTarget,
            fights: dominionFights,
            before,
            after,
            healing: dominionHealing,
          },
          starter: { hp: user.hp, xp: user.exp, gold: user.gold },
        },
        null,
        2,
      ) + "\n",
    );
  } finally {
    await native?.close();
    await context.close();
  }
}
