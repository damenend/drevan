import assert from "node:assert/strict";
import { chooseCategory } from "../browser.mjs";

export async function checkMaterialSales({ page, base, scan }) {
  await page.goto(base + "/game?view=inventory");
  const inventoryCategories = page.getByRole("navigation", {
    name: "Inventory categories",
  });
  for (const [filter, gear] of [
    ["Weapons", "Sword +2"],
    ["Armor", "Armor +2"],
  ]) {
    await chooseCategory(inventoryCategories, filter);
    await page.getByRole("button", { name: `Equip ${gear}` }).waitFor();
    await scan(`inventory-${filter.toLowerCase()}`);
  }
  await chooseCategory(inventoryCategories, "Materials");
  const material = page
    .getByRole("list", { name: "Inventory" })
    .getByRole("listitem")
    .filter({
      has: page.getByText("Metal Scraps", { exact: true }),
    });
  await material.waitFor();
  await material
    .getByRole("button", { name: "Protect Metal Scraps" })
    .waitFor();
  assert.equal(await material.getByRole("button").count(), 1);
  assert.equal(
    await material
      .getByRole("list", { name: "Equipment requirements" })
      .count(),
    0,
  );
  await scan("materials-inventory");
  await scan("material-buyback", "/game/store?view=sell");
  await page.setViewportSize({ width: 320, height: 768 });
  await page
    .getByRole("button", {
      name: /^Review sale of all eligible items for [\d,]+ gold$/,
    })
    .press("Enter");
  for (const stage of ["review", "result"]) {
    const title = stage === "review" ? "Review bulk sale" : "Bulk sale receipt";
    await page.getByRole("heading", { name: title, exact: true }).waitFor();
    assert.equal(await page.locator(":focus").innerText(), title);
    await scan("bulk-sale-" + stage);
    const enlarged = await page.addStyleTag({
      content: "html {font-size:200%}",
    });
    await scan("bulk-sale-" + stage + "-enlarged");
    await enlarged.evaluate((style) => style.remove());
    const nav = page.getByRole("navigation", { name: "Sale options" });
    for (const link of await nav.getByRole("link").all()) {
      const box = await link.boundingBox();
      assert.ok(box.width >= 24 && box.height >= 24);
    }
    await page.keyboard.press("Tab");
    if (stage === "review") {
      assert.equal(await page.locator(":focus").innerText(), "Confirm sale");
      await page.keyboard.press("Enter");
    } else {
      assert.equal(
        await page.locator(":focus").innerText(),
        "Return to Sell items",
      );
      await page.getByText("Sale complete.", { exact: true }).waitFor();
    }
  }
}

export async function checkBulkSales({
  browser,
  base,
  applicationDatabase,
  form,
}) {
  const user = await browser.newContext();
  const email = "seller@example.test";
  await user.request.post(base + "/signup", {
    headers: { origin: base },
    form: { ...form, email, name: "Seller" },
  });
  const storageState = await user.storageState();
  await user.close();
  const db = applicationDatabase;
  const id = db
    .prepare("SELECT id FROM users WHERE email=?")
    .pluck()
    .get(email);
  assert.ok(id);
  const shop = base + "/game/store";
  const weapons = shop + "?view=sell&category=weapon";
  const fish = shop + "?view=sell&category=fish";
  const state = () =>
    db
      .prepare(
        "SELECT gold,items.name,quantity FROM users JOIN inventory ON users.id=user_id JOIN items ON items.id=item_id WHERE user_id=? ORDER BY item_id",
      )
      .all(id);
  for (const mode of ["native", "blocked", "enhanced"]) {
    const ctx = await browser.newContext({
      storageState,
      javaScriptEnabled: mode !== "native",
      viewport: { width: 320, height: 768 },
    });
    try {
      await ctx.route("https://fonts.googleapis.com/**", (route) =>
        route.abort(),
      );
      if (mode === "blocked")
        await ctx.addInitScript(() =>
          Object.defineProperty(window, "sessionStorage", {
            get() {
              throw Error("No storage");
            },
          }),
        );
      db.prepare("UPDATE users SET gold=125 WHERE id=?").run(id);
      db.prepare(
        "INSERT INTO inventory(user_id,item_id,quantity) SELECT ?,id,2 FROM items WHERE name IN ('Sword +1','Murkfin') ON CONFLICT(user_id,item_id) DO UPDATE SET quantity=2",
      ).run(id);
      const page = await ctx.newPage();
      const button = (p, name) => p.getByRole("button", { name, exact: true });
      const weapon = page.getByLabel("Quantity of Sword +1 to sell");
      const potion = page.getByLabel("Quantity of Lesser Potion", {
        exact: true,
      });
      const draft = async () => {
        await page.goto(weapons);
        assert.equal(await weapon.inputValue(), "1");
        await page.goto(shop + "?category=consumables");
        assert.equal(await potion.inputValue(), "2");
      };
      if (mode === "enhanced") {
        await page.goto(shop + "?category=consumables");
        await potion.fill("2");
        await page.goto(weapons);
        await weapon.fill("1");
      }
      const review = async () => {
        await page.goto(fish);
        await page.getByLabel("Quantity of Murkfin to sell").fill("2");
        await page
          .getByRole("button", { name: /Review sale of all fish/ })
          .click();
        await button(page, "Confirm sale").waitFor();
        return page.url();
      };
      const before = state();
      const cancelled = await review();
      await button(page, "Cancel sale").click();
      await page.getByText(/Sale cancelled/).waitFor();
      assert.deepEqual(state(), before);
      if (mode === "enhanced") await draft();
      const rejected = await review();
      db.prepare(
        "UPDATE inventory SET quantity=1 WHERE user_id=? AND item_id=(SELECT id FROM items WHERE name='Murkfin')",
      ).run(id);
      await button(page, "Confirm sale").click();
      await page.getByText(/Nothing sold/).waitFor();
      assert.equal(
        new URL(page.url()).searchParams.get("order"),
        new URL(rejected).searchParams.get("order"),
      );
      if (mode === "enhanced") {
        await page.goto(weapons);
        await button(page, "Review items").click();
        await page.getByText(/Murkfin × 2 · Only 1 available/).waitFor();
        assert.ok(await button(page, "Review sale").isDisabled());
        await draft();
      }
      db.prepare(
        "UPDATE inventory SET quantity=2 WHERE user_id=? AND item_id=(SELECT id FROM items WHERE name='Murkfin')",
      ).run(id);
      const url = await review();
      const duplicate = await ctx.newPage();
      await duplicate.goto(url);
      await page.goBack();
      await page.goForward();
      await page.reload();
      assert.equal(page.url(), url);
      assert.deepEqual(state(), before);
      await button(page, "Confirm sale").click();
      await page.getByRole("heading", { name: "Bulk sale receipt" }).waitFor();
      const after = state();
      assert.ok(!after.some((row) => row.name === "Murkfin"));
      await button(duplicate, "Confirm sale").click();
      assert.equal(duplicate.url(), url);
      await duplicate.getByText("Sale complete.", { exact: true }).waitFor();
      for (const stale of [cancelled, rejected]) {
        await duplicate.goto(stale);
        assert.equal(await button(duplicate, "Confirm sale").count(), 0);
        assert.equal(
          await duplicate.getByText("Sale complete.", { exact: true }).count(),
          0,
        );
      }
      if (mode === "enhanced") {
        await draft();
        await page.goto(weapons);
        await button(page, "Review items").click();
        await page.getByText(/Murkfin × 2 · Unavailable/).waitFor();
        assert.ok(await button(page, "Review sale").isDisabled());
        await button(page, "Remove Murkfin").click();
        assert.ok(await button(page, "Review sale").isEnabled());
        await weapon.fill("2");
        await page.goto(url);
        await page.getByRole("link", { name: "Recent transactions" }).click();
        await page
          .getByRole("link", { name: "Bulk sale receipt 1", exact: true })
          .click();
        await page.getByRole("link", { name: "Return to Sell items" }).click();
        await page.goto(weapons);
        assert.equal(await weapon.inputValue(), "2");
      }
      assert.deepEqual(state(), after);
    } finally {
      await ctx.close();
    }
  }
}
