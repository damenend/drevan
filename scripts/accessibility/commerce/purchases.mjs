import assert from "node:assert/strict";
import { chooseCategory } from "../browser.mjs";

export async function checkPurchases({
  page,
  base,
  context,
  applicationDatabase,
  scan,
}) {
  await scan("emporium-catalog-desktop", "/game/store?category=equipment");
  await page.goto(base + "/game/store?category=weapon&page=2");
  await page.getByLabel("Quantity of Sword +15", { exact: true }).waitFor();
  await page.goto(base + "/game/store?category=armor&page=2");
  await page.getByLabel("Quantity of Armor +15", { exact: true }).waitFor();
  await page.setViewportSize({ width: 320, height: 768 });

  await scan("named-gear-emporium-mobile", "/game/store?category=weapon");
  const pulseRod = page.locator(".item-group").filter({
    has: page.getByText("Pulse Rod", { exact: true }),
  });
  await pulseRod.getByText("+3 Attack Power", { exact: true }).waitFor();
  await pulseRod.getByText("+5% Surge Chance", { exact: true }).waitFor();
  assert.match(
    await pulseRod.ariaSnapshot(),
    /Surge Chance: \+5 percentage points to Arcane Surge activation chance for Arcanists/,
  );
  const modifierHelp = page.locator("summary").filter({
    hasText: "How equipment bonuses work",
  });
  await modifierHelp.press("Enter");
  const help = page.locator("details[open]").filter({ has: modifierHelp });
  await help.getByText(/raises a 20% Arcane Surge chance to 25%/).waitFor();
  await help.getByText(/raises an eligible 4% drop chance to 4.2%/).waitFor();
  await scan("equipment-bonus-help-mobile");
  await modifierHelp.press("Space");
  assert.equal(await help.count(), 0);
  await page.getByLabel("Quantity of Pulse Rod", { exact: true }).focus();

  await page.goto(base + "/game?view=inventory");
  assert.equal(
    await page.getByRole("button", { name: "Use Lesser Potion" }).count(),
    1,
  );
  await page.goto(base + "/game/store");
  const buy = page.getByRole("list", { name: "Buy items" });
  const potionEntry = buy.getByRole("listitem").filter({
    has: page.getByText("Lesser Potion", { exact: true }),
  });
  await potionEntry.getByText("10 HP capacity", { exact: true }).waitFor();
  await potionEntry.getByText("5 gold", { exact: true }).waitFor();
  assert.equal(
    await potionEntry
      .getByRole("list", { name: "Equipment requirements" })
      .count(),
    0,
  );
  assert.equal(await potionEntry.locator(".item-rarity").count(), 0);
  assert.ok(await potionEntry.locator(".item-description").innerText());
  const purchase = page.getByRole("button", {
    name: "Review purchase",
    exact: true,
  });
  const checkoutBar = page.locator("[data-cart-summary]");
  const reviewSelection = page.getByRole("button", {
    name: "Review items",
  });
  assert.equal(await checkoutBar.isHidden(), true);
  const potionQuantity = potionEntry.getByRole("spinbutton", {
    name: "Quantity of Lesser Potion",
  });
  await potionQuantity.focus();
  await page.keyboard.press("ArrowUp");
  assert.equal(await potionQuantity.inputValue(), "1");
  const swordQuantity = page.getByLabel("Quantity of Sword +1", {
    exact: true,
  });
  await swordQuantity.fill("10");
  assert.equal(await purchase.isDisabled(), true);
  assert.equal(await page.locator("#total-gold").innerText(), "205");
  await page
    .getByText("You do not have enough gold.", { exact: true })
    .waitFor();
  await swordQuantity.fill("1");

  // Simulate a browser restoring a field without an input event.
  await swordQuantity.evaluate((field) => {
    field.value = "10";
  });
  await purchase.click();
  await checkoutBar.getByText("You do not have enough gold.").waitFor();
  assert.equal(await page.locator("#total-gold").innerText(), "205");
  await swordQuantity.fill("1");

  // Server-rendered navigation, reload and browser history all recover the same draft.
  await chooseCategory(
    page.getByRole("navigation", { name: "Purchase categories" }),
    "Equipment",
  );
  await page
    .getByRole("navigation", { name: "Purchase pages" })
    .getByRole("link", { name: "Next" })
    .click();
  await page.waitForLoadState();
  assert.equal(
    await page.getByLabel("Quantity of Sword +1", { exact: true }).count(),
    0,
  );
  assert.equal(await page.locator("#total-gold").innerText(), "25");
  await page
    .getByRole("link", { name: "Only show equipment I can use" })
    .click();
  await page.waitForLoadState();
  assert.equal(await swordQuantity.inputValue(), "1");
  await page.goBack();
  assert.match(page.url(), /page=2#buy-heading$/);
  assert.equal(await page.locator("#total-gold").innerText(), "25");
  await page.goForward();
  await page.reload();
  assert.equal(await swordQuantity.inputValue(), "1");
  assert.equal(await page.locator("#total-gold").innerText(), "25");

  await reviewSelection.focus();
  await page.keyboard.press("Enter");
  assert.equal(await page.locator(":focus").innerText(), "Purchase selection");
  const review = page.getByRole("region", { name: "Purchase selection" });
  await review.getByText("Lesser Potion × 1 · 5 gold").waitFor();
  await review.getByText("Sword +1 × 1 · 20 gold").waitFor();
  await scan("purchase-review");
  await review.getByRole("button", { name: "Back to transaction" }).click();
  assert.equal(await page.locator(":focus").innerText(), "Review items");

  const unavailableStorage = await context.newPage();
  try {
    await unavailableStorage.addInitScript(() => {
      Object.defineProperty(window, "sessionStorage", {
        get() {
          throw new DOMException("Storage is unavailable", "SecurityError");
        },
      });
    });
    await unavailableStorage.goto(base + "/game/store?category=consumables");
    await unavailableStorage.getByLabel("Quantity of Lesser Potion").fill("1");
    assert.equal(
      await unavailableStorage.locator("#total-gold").innerText(),
      "5",
    );
    await unavailableStorage
      .getByRole("button", { name: "Review items" })
      .click();
    await unavailableStorage
      .getByText("Lesser Potion × 1 · 5 gold", { exact: true })
      .waitFor();
  } finally {
    await unavailableStorage.close();
  }

  applicationDatabase.exec(`
    INSERT INTO inventory (user_id, item_id, quantity)
    SELECT 1, id, 1 FROM items WHERE name = 'Murkfin';
  `);
  const emporiumNav = page.getByRole("navigation", {
    name: "Emporium activities",
  });
  await emporiumNav.getByRole("link", { name: "Sell items" }).click();
  await page.waitForLoadState();
  assert.equal(await checkoutBar.isHidden(), true);
  await page.getByLabel("Quantity of Murkfin to sell").fill("1");
  await emporiumNav.getByRole("link", { name: "Buy items" }).click();
  await page.waitForLoadState();
  assert.equal(await potionQuantity.inputValue(), "1");
  assert.equal(await page.locator("#total-gold").innerText(), "25");

  // The player balance can change after the server renders the cart.
  const beforePurchase = applicationDatabase
    .prepare("SELECT gold FROM users WHERE id = 1")
    .pluck()
    .get();
  applicationDatabase.exec("UPDATE users SET gold = 0 WHERE id = 1");
  await purchase.focus();
  await page.keyboard.press("Enter");
  await page.waitForURL("**/game/store/review");
  await page.waitForLoadState();
  await page
    .locator("#purchase-result")
    .getByText("You do not have enough gold.")
    .waitFor();
  assert.equal(
    await page.getByLabel("Quantity of Lesser Potion").inputValue(),
    "1",
  );
  assert.equal(await swordQuantity.inputValue(), "1");
  assert.equal(
    await page.locator(":focus").getAttribute("id"),
    "purchase-result",
  );
  applicationDatabase
    .prepare("UPDATE users SET gold = ? WHERE id = 1")
    .run(beforePurchase);
  await page.getByRole("link", { name: "Return to Buy items" }).click();
  await chooseCategory(
    page.getByRole("navigation", { name: "Purchase categories" }),
    "Weapons",
  );
  await page.waitForLoadState();
  assert.equal(await potionQuantity.count(), 0);
  assert.equal(await page.locator("#total-gold").innerText(), "25");

  await purchase.focus();
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Confirm purchase" }).waitFor();
  await scan("purchase-confirmation");
  assert.equal(page.viewportSize().width, 320);
  const historyLink = page.getByRole("link", {
    name: "Recent transactions",
    exact: true,
  });
  assert.ok(await historyLink.isVisible());
  assert.equal(await historyLink.getAttribute("href"), "/game/store/recent");
  const historyBounds = await historyLink.boundingBox();
  assert.ok(
    historyBounds.width >= 24 && historyBounds.height >= 24,
    `Recent transactions target is ${historyBounds.width} × ${historyBounds.height} CSS pixels, expected at least 24 × 24`,
  );
  assert.equal(await page.locator(":focus").innerText(), "Review purchase");
  await page.getByRole("button", { name: "Edit selection" }).click();
  await swordQuantity.waitFor();
  assert.equal(await swordQuantity.inputValue(), "1");
  await purchase.click();
  await page.getByRole("button", { name: "Cancel purchase" }).click();
  await page.getByText("Purchase cancelled.", { exact: true }).waitFor();
  await purchase.click();
  const confirmPurchase = page.getByRole("button", {
    name: "Confirm purchase",
  });
  await confirmPurchase.waitFor();
  const duplicate = await context.newPage();
  try {
    await duplicate.goto(page.url());
    await Promise.all([
      confirmPurchase.press("Enter"),
      duplicate.getByRole("button", { name: "Confirm purchase" }).click(),
    ]);
    for (const tab of [page, duplicate]) {
      await tab.getByText("Purchase complete.", { exact: true }).waitFor();
    }
  } finally {
    await duplicate.close();
  }
  await scan("purchase-result");
  assert.equal(
    await page.locator(":focus").innerText(),
    "Success. Purchase complete.",
  );
  assert.equal(await checkoutBar.isHidden(), true);
  const receiptUrl = page.url();
  await swordQuantity.fill("1");
  await page.getByRole("link", { name: "Recent transactions" }).click();
  await scan("recent-purchases");
  await page
    .getByRole("link", { name: "Purchase receipt 1", exact: true })
    .click();
  await page.reload();
  await page.goBack();
  await page.goForward();
  await page.waitForLoadState();
  assert.equal(
    new URL(page.url()).searchParams.get("order"),
    new URL(receiptUrl).searchParams.get("order"),
  );
  assert.equal(
    await swordQuantity.inputValue(),
    "1",
    "older receipt preserves newer Buy draft",
  );
  await swordQuantity.fill("0");
  const noStorage = await context.newPage();
  try {
    await noStorage.addInitScript(() =>
      Object.defineProperty(window, "sessionStorage", {
        get() {
          throw new Error("Storage disabled");
        },
      }),
    );
    await noStorage.goto(base + "/game/store?category=consumables");
    const field = noStorage.getByLabel("Quantity of Lesser Potion");
    await field.fill("1");
    await noStorage.getByRole("button", { name: "Review purchase" }).click();
    await noStorage.getByRole("button", { name: "Edit selection" }).click();
    assert.equal(await field.inputValue(), "1");
    await noStorage.goto(receiptUrl);
    await noStorage.getByText("Purchase complete.", { exact: true }).waitFor();
  } finally {
    await noStorage.close();
  }

  assert.equal(
    applicationDatabase
      .prepare("SELECT gold FROM users WHERE id = 1")
      .pluck()
      .get(),
    beforePurchase - 25,
  );
  await emporiumNav.getByRole("link", { name: "Sell items" }).click();
  await page.waitForLoadState();
  assert.equal(
    await page.getByLabel("Quantity of Murkfin to sell").inputValue(),
    "1",
  );
  const protectionTab = await context.newPage();
  try {
    await protectionTab.goto(base + "/game?view=inventory&category=fish");
    await protectionTab
      .getByRole("button", { name: "Protect Murkfin", exact: true })
      .click();
    await protectionTab
      .getByText("Murkfin is now protected from sales.", { exact: true })
      .waitFor();
    // The original tab still has the old sale form. Checkout must reject it whole.
    await page
      .getByRole("button", { name: "Review sale", exact: true })
      .click();
    await page
      .locator("#sale-result")
      .getByText(/unprotect it in The Quarters/)
      .waitFor();
    await page.getByRole("link", { name: "Return to Sell items" }).click();
    assert.equal(
      await page.getByLabel("Quantity of Murkfin to sell").count(),
      0,
    );
    assert.equal(
      await page
        .getByRole("button", { name: "Review sale", exact: true })
        .isDisabled(),
      true,
    );
    await reviewSelection.click();
    await page
      .locator("[data-cart-lines]")
      .getByText(/Murkfin.*Protected/)
      .waitFor();
    await page.getByRole("button", { name: "Remove Murkfin" }).click();
    assert.equal(await checkoutBar.isHidden(), true);
    await protectionTab
      .getByRole("button", { name: "Unprotect Murkfin" })
      .click();
    await protectionTab
      .getByText("Murkfin is no longer protected from sales.", { exact: true })
      .waitFor();
  } finally {
    await protectionTab.close();
  }
  await page.reload();
  await page.getByLabel("Quantity of Murkfin to sell").fill("1");
  await reviewSelection.click();
  await page.getByRole("button", { name: "Remove Murkfin" }).click();
  assert.equal(await checkoutBar.isHidden(), true);
  assert.equal(
    await page.locator(":focus").getAttribute("id"),
    "sell-" +
      applicationDatabase
        .prepare("SELECT id FROM items WHERE name='Murkfin'")
        .pluck()
        .get(),
  );
  applicationDatabase.exec(
    "DELETE FROM inventory WHERE item_id IN (SELECT id FROM items WHERE name = 'Murkfin') AND user_id = 1",
  );
  await emporiumNav.getByRole("link", { name: "Buy items" }).click();
  await page.waitForLoadState();

  const purchaseFilters = page.getByRole("navigation", {
    name: "Purchase categories",
  });
  await chooseCategory(purchaseFilters, "Weapons");
  await page.waitForURL("**/game/store?category=weapon#buy-heading");
  assert.equal(await page.getByLabel("Quantity of Lesser Potion").count(), 0);
  await page.getByLabel("Quantity of Sword +1", { exact: true }).waitFor();
  await scan("purchase-weapons");
}

export async function checkNativePurchases({ base }, nativePage) {
  await nativePage.setViewportSize({ width: 390, height: 844 });
  await nativePage.goto(base + "/game/store?category=accessory");
  const nativeEquipmentHelp = nativePage.getByText(
    "How equipment bonuses work",
    { exact: true },
  );
  await nativeEquipmentHelp.press("Space");
  await nativePage
    .getByText(/raises an eligible 4% drop chance to 4.2%/)
    .waitFor();
  const surveyorLens = nativePage.getByRole("listitem").filter({
    has: nativePage.getByText("Surveyor Lens", { exact: true }),
  });
  await surveyorLens.getByText("+4 Luck", { exact: true }).waitFor();
  await surveyorLens.getByText("+5% Rare Find", { exact: true }).waitFor();
  assert.match(
    await surveyorLens.ariaSnapshot(),
    /Rare Find: \+5 percent of base drop chance or selection weight/,
  );
  await nativePage.goto(base + "/game/store?eligible=1");
  await chooseCategory(
    nativePage.getByRole("navigation", { name: "Purchase categories" }),
    "Consumables",
  );
  assert.equal(new URL(nativePage.url()).searchParams.get("eligible"), "1");
  await nativePage.goto(base + "/game/store?category=consumables");
  await nativePage.getByLabel("Quantity of Lesser Potion").fill("1");
  await nativePage
    .getByRole("button", { name: "Review purchase", exact: true })
    .click();
  await nativePage.getByRole("button", { name: "Edit selection" }).click();
  assert.equal(
    await nativePage.getByLabel("Quantity of Lesser Potion").inputValue(),
    "1",
  );
  await nativePage.getByRole("button", { name: "Review purchase" }).click();
  await nativePage.getByRole("button", { name: "Confirm purchase" }).click();
  await nativePage.getByText("Purchase complete.", { exact: true }).waitFor();

  await nativePage.getByRole("link", { name: "Recent transactions" }).click();
  await nativePage
    .getByRole("link", { name: "Purchase receipt 1", exact: true })
    .click();
  await nativePage.getByText("Purchase complete.", { exact: true }).waitFor();
}
