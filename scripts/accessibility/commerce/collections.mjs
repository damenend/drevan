import assert from "node:assert/strict";
import { chooseCategory } from "../browser.mjs";

export async function checkCollectionReflow({
  page,
  base,
  browser,
  context,
  applicationDatabase,
  scan,
}) {
  const checkoutBar = page.locator("[data-cart-summary]");
  // Use a long catalog record and a minimal legacy-style item to exercise reflow.
  const longName = "Crystalline" + "Lattice".repeat(10);
  const longDescription = "A long description from the catalog. "
    .repeat(8)
    .trim();
  applicationDatabase
    .prepare(
      "UPDATE items SET name = ?, description = ? WHERE name = 'Warden Seal'",
    )
    .run(longName, longDescription);
  applicationDatabase.exec(`
    INSERT INTO items (name, type, description, sell_price)
    VALUES ('Unmarked Relic', 'material', '  ', 2);
    INSERT INTO inventory (user_id, item_id, quantity)
    SELECT 1, id, 2 FROM items WHERE name = 'Unmarked Relic';
  `);
  const collectionWidths = [320, 390, 640, 679, 680, 768, 1024, 1280, 1440];
  const collection = page.locator(".item-collection");
  for (const width of collectionWidths) {
    await page.setViewportSize({ width, height: 800 });
    await scan(`inventory-reflow-${width}`, "/game?view=inventory");
    const inventoryBounds = await collection.boundingBox();
    assert.equal(inventoryBounds.width, Math.min(width - 32, 960));
    const inventory = page.getByRole("list", { name: "Inventory" });
    const longEntry = inventory.getByRole("listitem").filter({
      has: page.getByText(longName, { exact: true }),
    });
    assert.equal(
      await longEntry.getByText(longDescription, { exact: true }).count(),
      1,
    );
    assert.equal(
      await longEntry
        .evaluate((entry) => {
          const details = entry.querySelector(".item-group__details");
          const context = entry.querySelector(".item-list__context");
          const name = document.createRange();
          name.selectNodeContents(details.querySelector("strong"));
          return {
            lines: name.getClientRects().length,
            detailsBottom: details.getBoundingClientRect().bottom,
            detailsRight: details.getBoundingClientRect().right,
            contextTop: context.getBoundingClientRect().top,
            contextLeft: context.getBoundingClientRect().left,
          };
        })
        .then(
          ({ lines, detailsBottom, detailsRight, contextTop, contextLeft }) =>
            width < 680
              ? (width > 390 || lines > 1) && contextTop >= detailsBottom
              : contextLeft >= detailsRight,
        ),
      true,
    );

    const minimal = inventory.getByRole("listitem").filter({
      has: page.getByText("Unmarked Relic", { exact: true }),
    });
    await minimal.getByText("Quantity: 2", { exact: true }).waitFor();
    await minimal
      .getByRole("button", { name: "Protect Unmarked Relic" })
      .waitFor();
    assert.equal(
      await minimal
        .locator(
          "img, .item-rarity, .item-description, .item-group__effects, .item-requirements",
        )
        .count(),
      0,
    );
    await scan(
      `purchase-reflow-${width}`,
      "/game/store?category=weapon#buy-heading",
    );
    let bounds = await collection.boundingBox();
    assert.equal(bounds.x, inventoryBounds.x);
    assert.equal(bounds.width, inventoryBounds.width);
    await scan(`sale-reflow-${width}`, "/game/store?view=sell#sell-heading");
    bounds = await collection.boundingBox();
    assert.equal(bounds.x, inventoryBounds.x);
    assert.equal(bounds.width, inventoryBounds.width);
  }
  for (const width of [320, 768]) {
    await page.setViewportSize({ width, height: 800 });
    for (const [name, route] of [
      ["inventory", "/game?view=inventory"],
      ["purchase", "/game/store?category=weapon#buy-heading"],
      ["sale", "/game/store?view=sell#sell-heading"],
    ]) {
      await page.goto(base + route);
      await page.addStyleTag({ content: "html { font-size: 200%; }" });
      await scan(`${name}-collection-enlarged-${width}`);
    }
  }
  await page.reload();
  const touch = await browser.newContext({
    storageState: await context.storageState(),
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  try {
    await touch.route("https://fonts.googleapis.com/**", (route) =>
      route.abort(),
    );
    const touchPage = await touch.newPage();
    for (const viewport of [
      { width: 390, height: 844 },
      { width: 844, height: 390 },
    ]) {
      await touchPage.setViewportSize(viewport);
      for (const [route, name] of [
        ["/game?category=accessory#inventory-heading", longName],
        ["/game/store?category=weapon#buy-heading", "Resonant Staff"],
        ["/game/store?view=sell&category=accessory#sell-heading", longName],
      ]) {
        await touchPage.goto(base + route);
        await touchPage.getByText(name, { exact: true }).waitFor();
        assert.deepEqual(
          await touchPage.evaluate(() => ({
            viewport: window.innerWidth,
            content: document.documentElement.scrollWidth,
          })),
          { viewport: viewport.width, content: viewport.width },
          `${route} at ${viewport.width}×${viewport.height}`,
        );
        if (name === "Resonant Staff") {
          await touchPage
            .getByRole("navigation", { name: "Purchase pages" })
            .getByRole("link", { name: "Next", exact: true })
            .tap();
          await touchPage
            .getByLabel("Quantity of Sword +15", { exact: true })
            .waitFor();
        }
      }
    }
  } finally {
    await touch.close();
  }

  const wardenSale = page.getByRole("spinbutton", {
    name: `Quantity of ${longName} to sell`,
  });
  const relicSale = page.getByRole("spinbutton", {
    name: "Quantity of Unmarked Relic to sell",
  });
  const saleFilters = page.getByRole("navigation", { name: "Sale categories" });
  await chooseCategory(saleFilters, "Accessories");
  await page.waitForLoadState();
  await wardenSale.fill("1");
  await chooseCategory(saleFilters, "Materials");
  await page.waitForLoadState();
  assert.equal(await wardenSale.count(), 0);
  await relicSale.fill("2");
  assert.equal(await page.locator("#sell-total").innerText(), "34");
  for (const width of collectionWidths) {
    await page.setViewportSize({ width, height: 800 });
    await scan(`sale-summary-reflow-${width}`);
    await relicSale.focus();
    await page.waitForFunction(() => {
      const focused = document.activeElement;
      const summary = document.querySelector("[data-cart-summary]");
      return (
        focused.matches("input[data-item]") &&
        focused.getBoundingClientRect().top >= 0 &&
        focused.getBoundingClientRect().bottom <=
          summary.getBoundingClientRect().top &&
        getComputedStyle(summary).position === "fixed"
      );
    });
    await page.keyboard.press("Shift+Tab");
    await page.waitForFunction(() => {
      const focused = document.activeElement;
      const summary = document.querySelector("[data-cart-summary]");
      return (
        summary.contains(focused) ||
        (focused.matches("input[data-item]") &&
          focused.getBoundingClientRect().top >= 0 &&
          focused.getBoundingClientRect().bottom <=
            summary.getBoundingClientRect().top)
      );
    });
  }
  const collectionBounds = await collection.boundingBox();
  const saleTotal = await checkoutBar
    .locator("[data-cart-totals]")
    .boundingBox();
  const sellButton = page.getByRole("button", {
    name: "Review sale",
    exact: true,
  });
  const sellBounds = await sellButton.boundingBox();
  assert.equal(saleTotal.x, collectionBounds.x);
  assert.equal(
    sellBounds.x + sellBounds.width,
    collectionBounds.x + collectionBounds.width,
  );

  await page.setViewportSize({ width: 844, height: 390 });
  await scan("sale-summary-landscape");
  assert.equal(
    await checkoutBar.evaluate((bar) => getComputedStyle(bar).position),
    "fixed",
  );
  await page.setViewportSize({ width: 1280, height: 160 });
  await page.waitForFunction(
    () =>
      getComputedStyle(document.querySelector("[data-cart-summary]"))
        .position === "static",
  );
  await sellButton.focus();
  const shortBounds = await sellButton.boundingBox();
  assert.ok(shortBounds.y >= 0 && shortBounds.y + shortBounds.height <= 160);
  await scan("sale-summary-short-viewport");
  await page.setViewportSize({ width: 320, height: 800 });
  await page.addStyleTag({ content: "html { font-size: 200%; }" });
  await scan("sale-summary-large-text");
  const balanceBeforeSale = applicationDatabase
    .prepare("SELECT gold FROM users WHERE id = 1")
    .pluck()
    .get();
  await page.getByRole("button", { name: "Review sale", exact: true }).focus();
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Confirm sale" }).press("Enter");
  await page.getByText("Sale complete.", { exact: true }).waitFor();
  assert.equal(await page.locator(":focus").innerText(), "Manual sale receipt");
  assert.equal(
    applicationDatabase
      .prepare("SELECT gold FROM users WHERE id = 1")
      .pluck()
      .get(),
    balanceBeforeSale + 34,
    "checkout includes the selection from the other category",
  );
}
