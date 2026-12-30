import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { chooseCategory } from "./browser.mjs";

const require = createRequire(import.meta.url);

export async function checkEquipmentProtection({
  page,
  base,
  browser,
  context,
  applicationDatabase,
  scan,
}) {
  applicationDatabase.exec(`
    WITH RECURSIVE pages(n) AS (
      SELECT 1 UNION ALL SELECT n + 1 FROM pages WHERE n < 16
    )
    INSERT INTO items (name, description, type, sell_price, level)
      SELECT printf('ZZ Protection Fixture %02d', n), 'Test gear', 'weapon', 1, 1 FROM pages;
    INSERT INTO inventory (user_id, item_id)
      SELECT 1, id FROM items WHERE name LIKE 'ZZ Protection Fixture %';
  `);
  try {
    const secondPage = "/game?view=inventory&category=weapon&eligible=1&page=2";
    await page.goto(base + secondPage);
    await page
      .getByRole("button", {
        name: "Protect ZZ Protection Fixture 16",
        exact: true,
      })
      .press("Enter");
    await page.waitForURL(
      /category=weapon&eligible=1&page=2#inventory-result$/,
    );
    await page
      .getByRole("button", { name: "Unprotect ZZ Protection Fixture 16" })
      .waitFor();
    assert.equal(
      await page.locator(":focus").getAttribute("id"),
      "inventory-result",
    );
    await page
      .getByRole("button", { name: "Unprotect ZZ Protection Fixture 16" })
      .press("Enter");
    await page.waitForURL(
      /category=weapon&eligible=1&page=2#inventory-result$/,
    );
    await page
      .getByText(
        "ZZ Protection Fixture 16 is no longer protected from sales.",
        { exact: true },
      )
      .waitFor();
  } finally {
    applicationDatabase.exec(
      "DELETE FROM items WHERE name LIKE 'ZZ Protection Fixture %'",
    );
  }

  // Temporarily give the existing protection fixture a three-stat catalog profile.
  const swordModifiers = applicationDatabase.prepare(
    "UPDATE items SET equipment_modifiers = ? WHERE name = 'Sword +1'",
  );
  swordModifiers.run(
    JSON.stringify([
      { effect: "attack_power", value: 4 },
      { effect: "defense", value: 3 },
      { effect: "speed", value: 2 },
    ]),
  );
  await page.setViewportSize({ width: 320, height: 768 });
  const multiStatLabels = ["+4 Attack Power", "+3 Defense", "+2 Speed"];
  const assertMultiStatLabels = async () => {
    const sword = page.locator(".item-group").filter({
      has: page.getByText("Sword +1", { exact: true }),
    });
    for (const label of multiStatLabels) {
      assert.equal(
        await sword.getByText(label, { exact: true }).isVisible(),
        true,
      );
    }
  };
  await scan("multi-stat-emporium", "/game/store?category=weapon");
  await assertMultiStatLabels();
  await scan("multi-stat-inventory", "/game?view=inventory&category=weapon");
  await assertMultiStatLabels();

  await page.goto(base + "/game?view=inventory");
  await chooseCategory(
    page.getByRole("navigation", { name: "Inventory categories" }),
    "Equipment",
  );
  await page.getByRole("button", { name: "Equip Sword +1" }).click();
  await page.getByText("Item equipped.", { exact: true }).waitFor();
  await page
    .getByRole("navigation", { name: "Quarters sections" })
    .getByRole("link", { name: "Equipment", exact: true })
    .click();
  await page.getByRole("button", { name: "Unequip Sword +1" }).waitFor();
  await scan("multi-stat-equipment");
  await assertMultiStatLabels();
  const protectSword = page.getByRole("button", {
    name: "Protect Sword +1",
    exact: true,
  });
  await protectSword.focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  assert.equal(
    await protectSword.evaluate((button) => button.matches(":focus-visible")),
    true,
  );
  await page.keyboard.press("Enter");
  await page
    .getByText("Sword +1 is now protected from sales.", { exact: true })
    .waitFor();
  assert.equal(
    await page.locator(":focus").getAttribute("id"),
    "inventory-result",
  );
  await scan("protected-equipment");
  await page.emulateMedia({ forcedColors: "active" });
  await assertMultiStatLabels();
  // Axe compares author foregrounds to the forced canvas. Check the resolved system colors directly.
  assert.deepEqual(
    await page
      .locator('section[aria-labelledby="slot-weapon"] .stat-change')
      .evaluateAll((bonuses) => {
        const reference = document.createElement("span");
        reference.style.color = "CanvasText";
        document.body.append(reference);
        const expected = getComputedStyle(reference).color;
        const matches = bonuses.map(
          (bonus) => getComputedStyle(bonus).color === expected,
        );
        reference.remove();
        return matches;
      }),
    [true, true, true],
  );
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    320,
  );
  const protectionLabel = page
    .getByText("Protected", { exact: false })
    .filter({ hasText: /^🔒 Protected$/ });
  await protectionLabel.waitFor();
  assert.equal(
    await protectionLabel.evaluate((label) => {
      const reference = document.createElement("span");
      reference.style.color = "CanvasText";
      document.body.append(reference);
      const matches =
        getComputedStyle(label).color === getComputedStyle(reference).color;
      reference.remove();
      return matches;
    }),
    true,
  );
  await page.emulateMedia({ forcedColors: "none" });

  const nativeProtection = await browser.newContext({
    storageState: await context.storageState(),
    javaScriptEnabled: false,
    viewport: { width: 320, height: 568 },
  });
  try {
    const nativePage = await nativeProtection.newPage();
    await nativePage.goto(base + "/game?view=equipment");
    await nativePage
      .getByRole("button", { name: "Unprotect Sword +1" })
      .press("Space");
    await nativePage
      .getByText("Sword +1 is no longer protected from sales.", { exact: true })
      .waitFor();
    await nativePage
      .getByRole("button", { name: "Protect Sword +1", exact: true })
      .press("Enter");
    await nativePage
      .getByText("Sword +1 is now protected from sales.", { exact: true })
      .waitFor();
  } finally {
    await nativeProtection.close();
  }

  await page.getByRole("button", { name: "Unequip Sword +1" }).click();
  await page.getByText("Item unequipped.", { exact: true }).waitFor();
  await page.goto(base + "/game?view=inventory");
  await page.getByRole("button", { name: "Equip Sword +1" }).waitFor();
  await page
    .getByText("Protected", { exact: false })
    .filter({ hasText: /^🔒 Protected$/ })
    .waitFor();
  await scan("protected-inventory");
  swordModifiers.run(null);
  await page.getByRole("button", { name: "Unprotect Sword +1" }).press("Enter");
  await page
    .getByText("Sword +1 is no longer protected from sales.", { exact: true })
    .waitFor();
}

export async function checkAccessories(
  { page, base, applicationDatabase, scan },
  signetName,
) {
  const originalRandom = Math.random;
  applicationDatabase.exec(`
    UPDATE users SET gold = 100, hp = 97, exp = 97490 WHERE id = 1;
    INSERT INTO inventory (user_id, item_id, quantity)
    SELECT 1, id, 1 FROM items WHERE name = 'Warden Seal';
  `);
  await scan("accessory-stock", "/game/store?category=accessory");
  const bandStock = page
    .getByRole("list", { name: "Buy items" })
    .getByRole("listitem")
    .filter({
      has: page.getByText("Wayfarer Band", { exact: true }),
    })
    .filter({ has: page.getByRole("spinbutton") });
  await bandStock.getByText("Common", { exact: true }).waitFor();
  assert.equal(
    await bandStock
      .locator('img[src="/images/accessory-placeholder.webp"]')
      .evaluate((icon) => icon.naturalWidth > 0),
    true,
  );
  await page.getByLabel("Quantity of Wayfarer Band").fill("1");
  await page.getByRole("button", { name: "Review purchase" }).click();
  await page.getByRole("button", { name: "Confirm purchase" }).click();
  await page.getByText("Purchase complete.", { exact: true }).waitFor();
  await scan("accessories-inventory", "/game?category=accessory");
  await page
    .getByRole("list", { name: "Inventory" })
    .getByText(signetName, { exact: true })
    .waitFor({ state: "visible" });
  const quartersHp = page.locator("#quarters-hp");
  const hpBreakdown = page.locator("#quarters-max-hp-breakdown");
  assert.equal(await hpBreakdown.count(), 0);
  assert.equal(
    await quartersHp.getAttribute("aria-describedby"),
    "quarters-hp-value",
  );
  const sealRow = page
    .getByRole("list", { name: "Inventory" })
    .getByRole("listitem")
    .filter({
      has: page.getByText("Warden Seal", { exact: true }),
    });
  assert.equal(
    await sealRow
      .locator('img[src="/images/accessory-placeholder.webp"]')
      .evaluate((icon) => icon.naturalWidth > 0),
    true,
  );
  const sealRarity = sealRow.getByText("Uncommon", { exact: true });
  await sealRarity.waitFor();
  const requirements = sealRow.getByRole("list", {
    name: "Equipment requirements",
  });
  await requirements.getByText("Level 3", { exact: false }).waitFor();
  await requirements.getByText("Vanguard", { exact: false }).waitFor();
  assert.match(await requirements.ariaSnapshot(), /Level 3 — requirement met/);
  assert.match(
    await requirements.ariaSnapshot(),
    /Vanguard — requirement not met/,
  );
  assert.equal(
    await sealRow.getByRole("button", { name: "Equip Warden Seal" }).count(),
    0,
  );
  assert.equal(
    await sealRarity.evaluate((element) => getComputedStyle(element).color),
    "rgb(156, 222, 155)",
  );
  await page.emulateMedia({ forcedColors: "active" });
  // Compare system text directly because axe mixes forced and authored colors.
  const requirementStates = requirements.getByRole("listitem");
  assert.deepEqual(
    await requirementStates.locator('[aria-hidden="true"]').allTextContents(),
    ["✓", "✕"],
  );
  const colors = await sealRow
    .locator(".item-rarity, .item-requirement")
    .evaluateAll((elements) => {
      const reference = document.createElement("span");
      reference.style.color = "CanvasText";
      document.body.append(reference);
      const canvasText = getComputedStyle(reference).color;
      const matches = elements.map(
        (element) => getComputedStyle(element).color === canvasText,
      );
      reference.remove();
      return matches;
    });
  assert.deepEqual(colors, [true, true, true]);
  await page.emulateMedia({ forcedColors: "none" });
  await page.getByRole("button", { name: "Equip Wayfarer Band" }).focus();
  await page.keyboard.press("Enter");
  await page.getByText("Item equipped.", { exact: true }).waitFor();
  await page.goto(base + "/game?view=equipment");
  const accessory = page.getByRole("region", {
    name: "Accessory",
    exact: true,
  });
  await accessory
    .getByRole("button", { name: "Unequip Wayfarer Band" })
    .waitFor();
  await scan("equipped-accessory");
  assert.equal(await quartersHp.getAttribute("value"), "97");
  assert.equal(await quartersHp.getAttribute("max"), "102");
  assert.equal(await hpBreakdown.innerText(), "Max HP: 97 + 5");
  assert.equal(
    await hpBreakdown.locator(".stat-change--positive").innerText(),
    "+ 5",
  );
  assert.equal(
    await quartersHp.getAttribute("aria-describedby"),
    "quarters-hp-value quarters-max-hp-breakdown",
  );
  assert.equal(
    await hpBreakdown.evaluate(
      (element) => getComputedStyle(element).textAlign,
    ),
    "end",
  );
  assert.equal(
    await page
      .getByRole("region", { name: "Combat stats" })
      .getByText("Max HP", { exact: true })
      .count(),
    0,
  );

  await page.setViewportSize({ width: 1280, height: 800 });
  await scan("equipped-accessory-wide");
  await page.setViewportSize({ width: 320, height: 768 });
  await page.addStyleTag({ content: "html { font-size: 200%; }" });
  await scan("equipped-accessory-enlarged-text");
  await page.emulateMedia({ forcedColors: "active" });
  await hpBreakdown.waitFor({ state: "visible" });
  await page.emulateMedia({ forcedColors: "none" });
  await scan("artificer-comparison", "/game/crafting");
  const changes = page
    .locator("summary")
    .filter({ hasText: "View stat changes for Gatelatch" });
  await changes.press("Enter");
  const stats = page.getByRole("table", { name: "Stat changes for Gatelatch" });
  await stats.waitFor();
  await scan("artificer-comparison-open");
  await page.setViewportSize({ width: 1280, height: 800 });
  await scan("artificer-comparison-wide");
  await changes.press("Space");
  await stats.waitFor({ state: "hidden" });

  await page.goto(base + "/game/arena");
  try {
    Math.random = () => 0.25;
    await page.getByRole("button", { name: "Fight training dummy" }).click();
    await page.getByText("You reached level 26.", { exact: true }).waitFor();
  } finally {
    Math.random = originalRandom;
  }
  await page.goto(base + "/game?view=equipment");
  assert.equal(await hpBreakdown.innerText(), "Max HP: 100 + 5");
  assert.equal(await quartersHp.getAttribute("max"), "105");
  assert.equal(await quartersHp.getAttribute("value"), "97");

  await accessory
    .getByRole("button", { name: "Unequip Wayfarer Band" })
    .click();
  await page.getByText("Item unequipped.", { exact: true }).waitFor();
  assert.equal(await hpBreakdown.count(), 0);
  assert.equal(await quartersHp.getAttribute("max"), "100");
  assert.equal(await quartersHp.getAttribute("value"), "97");
  assert.equal(
    await quartersHp.getAttribute("aria-describedby"),
    "quarters-hp-value",
  );
}

export async function checkRangerEquipment({
  page,
  base,
  applicationDatabase,
  scan,
}) {
  // Prepare a level-5 Ranger with a numbered sword, then trade through the real forms.
  const {
    getLevelStartXp,
  } = require("../../src/services/character/progression.ts");
  applicationDatabase
    .prepare(
      `
    UPDATE users SET exp = ?, character_class = 'ranged', gold = 500,
      equipped_weapon_id = (SELECT id FROM items WHERE name = 'Sword +3') WHERE id = 1
  `,
    )
    .run(getLevelStartXp(5));
  applicationDatabase.exec(`
    INSERT OR IGNORE INTO inventory (user_id, item_id, quantity)
    SELECT 1, id, 1 FROM items WHERE name = 'Sword +3';
  `);
  await scan("ruins-preparation-weapon-stock", "/game/store?category=weapon");
  const breachBow = page.locator(".item-list__entry").filter({
    has: page.getByText("Breach Bow", { exact: true }),
  });
  await breachBow.getByText("+8% Armor Penetration", { exact: true }).waitFor();
  await breachBow
    .getByText("Ranger — requirement met", { exact: false })
    .waitFor();
  await page
    .getByRole("link", { name: "Only show equipment I can use" })
    .click();
  await breachBow.waitFor();
  assert.match(
    await breachBow.ariaSnapshot(),
    /Armor Penetration: \+8 percentage points to the share of Defense ignored by Piercing Shot for Rangers/,
  );
  assert.equal(await page.getByLabel("Quantity of Pulse Rod").count(), 0);
  await page.getByLabel("Quantity of Breach Bow").fill("1");
  await page
    .getByRole("button", { name: "Review purchase", exact: true })
    .press("Enter");
  await page.getByRole("button", { name: "Confirm purchase" }).click();
  await page.getByText("Purchase complete.", { exact: true }).waitFor();
  await scan(
    "ruins-preparation-inventory",
    "/game?view=inventory&category=weapon",
  );
  await page.getByRole("button", { name: "Equip Breach Bow" }).press("Enter");
  await page.getByText("Item equipped.", { exact: true }).waitFor();
  await scan("ruins-preparation-effective-passive", "/game");
  await page
    .getByText(/25% base \+ 8 percentage points from equipment/)
    .waitFor();
  await scan("ruins-preparation-registry-passive", "/game/users/1");
  await page
    .getByText(/Ignores 33% \(25% base \+ 8 percentage points from equipment\)/)
    .waitFor();
  await page.goto(base + "/game?view=equipment");
  await page
    .getByRole("button", { name: "Protect Breach Bow", exact: true })
    .press("Enter");
  await page
    .getByText("Breach Bow is now protected from sales.", { exact: true })
    .waitFor();
  await page.getByRole("button", { name: "Unequip Breach Bow" }).press("Enter");
  await page.getByText("Item unequipped.", { exact: true }).waitFor();
  await page.goto(base + "/game/store?view=sell&category=weapon");
  assert.equal(
    await page.getByLabel("Quantity of Breach Bow to sell").count(),
    0,
  );
  await page.goto(base + "/game?view=inventory&category=weapon");
  await page
    .getByRole("button", { name: "Unprotect Breach Bow" })
    .press("Enter");
  await page
    .getByText("Breach Bow is no longer protected from sales.", { exact: true })
    .waitFor();
  await page.goto(base + "/game/store?view=sell&category=weapon");
  await page.getByLabel("Quantity of Breach Bow to sell").fill("1");
  await page
    .getByRole("button", { name: "Review sale", exact: true })
    .press("Enter");
  await page.getByRole("button", { name: "Confirm sale" }).press("Enter");
  await page.getByText("Sale complete.", { exact: true }).waitFor();
}
