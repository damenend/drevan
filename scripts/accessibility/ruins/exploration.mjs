import assert from "node:assert/strict";
import { assertRuinsIcon } from "./layout.mjs";

export async function checkRuinsExploration(
  { page, base, applicationDatabase, scan },
  nativePage,
  { captureRuins, captureRuinsLayouts, assertDesktopRuinsAction },
) {
  const playerTile = page.locator("[data-player-tile]");
  applicationDatabase.exec("UPDATE users SET gold = 100 WHERE id = 1");
  await nativePage.goto(base + "/game/store?category=other");
  await assertRuinsIcon(nativePage, "shovel");
  await nativePage.getByLabel("Quantity of Shovel").fill("1");
  await nativePage
    .getByRole("button", { name: "Review purchase", exact: true })
    .click();
  await nativePage.getByRole("button", { name: "Confirm purchase" }).click();
  await nativePage.getByText("Purchase complete.", { exact: true }).waitFor();

  await nativePage.goto(base + "/game/ruins");
  await nativePage.getByRole("button", { name: "Enter The Ruins" }).click();
  await nativePage.locator("[data-player-tile]").waitFor();
  const readExpedition = applicationDatabase.prepare(
    "SELECT hp, ruins_tile, ruins_revision, ruins_state, ruins_stats FROM users WHERE id = 1",
  );
  const readExpeditionInventory = applicationDatabase.prepare(
    "SELECT item_id, quantity FROM inventory WHERE user_id = 1 ORDER BY item_id",
  );
  const expeditionBeforeError = readExpedition.get();
  const inventoryBeforeError = readExpeditionInventory.all();
  assert.equal(expeditionBeforeError.ruins_tile, 0);

  await scan("expedition-not-found", "/missing-page", 404);
  const recoveryHeading = page.getByRole("heading", {
    name: "404 · Page not found",
  });
  assert.equal(
    await page.locator(":focus").getAttribute("id"),
    "error-heading",
  );
  assert.equal(
    await recoveryHeading.getAttribute("aria-describedby"),
    "error-message",
  );
  const returnToRuins = page.getByRole("link", { name: "Return to The Ruins" });
  assert.equal(await returnToRuins.getAttribute("href"), "/game/ruins");
  await page.keyboard.press("Tab");
  assert.equal(await page.locator(":focus").innerText(), "Return to The Ruins");
  await page.keyboard.press("Enter");
  await page.waitForURL(base + "/game/ruins");
  await page.locator('[data-position="0"]').waitFor();
  await page.reload();
  await page.locator('[data-position="0"]').waitFor();
  await page.goBack();
  await recoveryHeading.waitFor();
  assert.equal((await page.reload()).status(), 404);
  await returnToRuins.press("Enter");
  await page.waitForURL(base + "/game/ruins");

  assert.equal((await nativePage.goto(base + "/missing-page")).status(), 404);
  await nativePage
    .getByRole("link", { name: "Return to The Ruins" })
    .press("Enter");
  await nativePage.waitForURL(base + "/game/ruins");
  await nativePage.locator('[data-position="0"]').waitFor();
  assert.deepEqual(readExpedition.get(), expeditionBeforeError);
  assert.deepEqual(readExpeditionInventory.all(), inventoryBeforeError);

  await nativePage.getByRole("button", { name: "Return to Nexaris" }).click();
  await nativePage.getByText("No rewards earned.", { exact: true }).waitFor();
  const minimalReceipt = page.getByRole("article", {
    name: "Returned to Nexaris",
  });
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 768 });
    await scan(`expedition-minimal-${width}`, "/game/ruins/summary");
    assert.equal(
      await minimalReceipt.getByRole("heading", { level: 2 }).count(),
      1,
    );
    const statsList = minimalReceipt.locator(".data-list");
    const exploration = minimalReceipt.getByRole("progressbar", {
      name: "Tiles explored",
    });
    const listBounds = await statsList.boundingBox();
    const progressBounds = await exploration.boundingBox();
    const entryBounds = await minimalReceipt.locator("form").boundingBox();
    assert.equal(listBounds.x, progressBounds.x);
    assert.equal(listBounds.width, progressBounds.width);
    assert.equal(listBounds.width, entryBounds.width);
  }
  await page.setViewportSize({ width: 320, height: 768 });
  await nativePage
    .getByRole("button", { name: "Begin another expedition" })
    .press("Enter");
  await nativePage.locator("[data-player-tile]").waitFor();
  // Start this disposable native-form scenario with an undiscovered staircase.
  applicationDatabase.exec(`
    DELETE FROM ruins_floor_unlocks WHERE user_id = 1;
    UPDATE users SET ruins_state = json_set(ruins_state, '$.floors[0].enemies', json('[]'), '$.floors[0].discoveries', json('[]')) WHERE id = 1;
  `);
  await nativePage.locator("[data-player-tile]").focus();
  await nativePage.keyboard.press("Tab");
  assert.equal(await nativePage.locator(":focus").getAttribute("value"), "1");
  await nativePage.keyboard.press("Space");
  await nativePage.locator('[data-position="1"]').waitFor();
  await nativePage
    .getByText("There’s nothing to do here.", { exact: true })
    .waitFor();
  await nativePage.locator('button[name="destination"][value="2"]').click();
  await nativePage.getByText(/Floor 2 permanently unlocked/).waitFor();
  const nativePlayerTile = nativePage.locator("[data-player-tile]");
  await assertRuinsIcon(nativePlayerTile, "ruins-player-marker");
  await assertRuinsIcon(nativePlayerTile, "ruins-descend-stairs");
  assert.match(
    await nativePlayerTile.getAttribute("aria-label"),
    /stairs to Floor 2/,
  );
  assert.equal(
    await nativePlayerTile
      .locator(".ruins-tile__symbol")
      .first()
      .getAttribute("data-symbol"),
    "↓2",
  );
  await nativePage.getByRole("button", { name: "Descend to Floor 2" }).click();
  await nativePage
    .getByRole("heading", { name: "Floor 2", exact: true })
    .waitFor();
  applicationDatabase.exec(`
    UPDATE users SET ruins_state = json_set(ruins_state, '$.floors[1].enemies', json('[]'),
      '$.floors[1].discoveries', json('[{"id":"cobalt-deposit","tile":2,"claimed":false}]')) WHERE id = 1;
  `);
  await scan("ruins-floor-two", "/game/ruins");
  await captureRuinsLayouts("stairs", [1280]);
  await assertDesktopRuinsAction("Ascend to Floor 1");
  await assertRuinsIcon(nativePlayerTile, "ruins-ascend-stairs");
  const floorTwoMap = page.locator("[data-ruins-map]");
  await assertRuinsIcon(floorTwoMap, "ruins-wall");
  await assertRuinsIcon(floorTwoMap, "ruins-flooded-terrain");
  await captureRuins("ruins-map-mobile");
  await nativePage.route("**/images/ruins-*.webp", (route) => route.abort());
  await nativePage.reload();
  const visibleMap = nativePage.locator("[data-ruins-map]");
  const position = visibleMap.locator("[data-player-tile]");
  const playerImage = position.locator(
    'img[src="/images/ruins-player-marker.webp"]',
  );
  assert.equal(await playerImage.evaluate((img) => img.naturalWidth), 0);
  for (const [cell, symbol] of [
    [position, "P"],
    [position, "↑1"],
    [visibleMap.locator(".ruins-tile--exit"), "E"],
    [visibleMap.getByRole("button", { name: "Move east to (2, 0)" }), "•"],
  ]) {
    const marker = cell.locator(`[data-symbol="${symbol}"]`);
    assert.equal(await marker.isVisible(), true);
    assert.equal(
      await marker.evaluate(
        (element) => getComputedStyle(element, "::before").content,
      ),
      JSON.stringify(symbol),
    );
    assert.equal(await marker.getAttribute("aria-hidden"), "true");
  }
  const nativeMove = (tile) =>
    nativePage.locator(`button[name="destination"][value="${tile}"]`).click();
  assert.doesNotMatch(
    await nativePage.content(),
    /Primal Cobalt|primal-cobalt\.webp|Mine deposit|supply-locker\.webp|research-apparatus\.webp/,
  );
  await nativeMove(2);
  await nativePage.unroute("**/images/ruins-*.webp");
  await scan("ruins-mineral-deposit", "/game/ruins");
  await assertRuinsIcon(page, "primal-cobalt");
  await captureRuinsLayouts("mining");
  await assertDesktopRuinsAction("Mine deposit");
  await page.getByText("2 / 39 squares explored", { exact: true }).waitFor();
  for (const width of [320, 640, 703, 704, 844, 1280]) {
    await page.setViewportSize({ width, height: width === 844 ? 390 : 768 });
    await scan(`ruins-mining-layout-${width}`);
    const moves = page.getByRole("button", { name: /^Move / });
    const mapBounds = await page.locator("[data-ruins-map]").boundingBox();
    const surroundingsBounds = await page
      .getByRole("region", { name: "Surroundings" })
      .boundingBox();
    const hpBounds = await page.locator("#ruins-hp").boundingBox();
    const floorBounds = await page.locator("#ruins-floor").boundingBox();
    const markerBounds = await page
      .getByText("Map markers", { exact: true })
      .boundingBox();
    assert.ok(hpBounds.y < mapBounds.y, "HP should precede movement");
    assert.ok(
      hpBounds.y < markerBounds.y && markerBounds.y < mapBounds.y,
      "Map markers should be accessible before entering the movement grid",
    );
    assert.ok(
      await moves.evaluateAll(
        (buttons) =>
          buttons.length > 0 &&
          buttons.every((button) => {
            const { width, height } = button.getBoundingClientRect();
            return width >= 24 && height >= 24;
          }),
      ),
      "Every legal move meets the minimum target size",
    );
    if (width >= 704) {
      assert.ok(surroundingsBounds.x >= mapBounds.x + mapBounds.width);
      assert.ok(Math.abs(surroundingsBounds.y - floorBounds.y) <= 2);
      await moves.last().press("Tab");
      assert.equal(await page.locator(":focus").innerText(), "Mine deposit");
    } else {
      assert.ok(surroundingsBounds.y >= mapBounds.y + mapBounds.height);
    }
  }
  // Exercise the same square with a populated supply list and both Recall states.
  applicationDatabase.exec("SAVEPOINT browser_ruins_supplies");
  try {
    const addSupply = applicationDatabase.prepare(`
      INSERT INTO inventory (user_id, item_id, quantity)
      SELECT 1, id, ? FROM items WHERE name = ?
      ON CONFLICT (user_id, item_id) DO UPDATE SET quantity = excluded.quantity
    `);
    for (const [name, count] of [
      ["Lesser Potion", 2],
      ["Potion", 12],
      ["Greater Potion", 123],
      ["Superior Potion", 4],
    ]) {
      addSupply.run(count, name);
    }
    const recall = page.getByRole("button", { name: "Activate Recall Beacon" });
    await page.setViewportSize({ width: 1280, height: 520 });
    await scan("ruins-four-potions-cooldown", "/game/ruins");
    assert.equal(await recall.isDisabled(), true);
    await page.getByText(/Recall Beacon on cooldown/).waitFor();
    applicationDatabase.exec(
      "UPDATE users SET recall_date = NULL WHERE id = 1",
    );
    await scan("ruins-four-potions-recall-available", "/game/ruins");
    await page.getByText("Recall Beacon available.", { exact: true }).waitFor();
    const recallBounds = await recall.boundingBox();
    assert.equal(await recall.isEnabled(), true);
    assert.ok(recallBounds.y + recallBounds.height <= 520);
    const potions = page.getByRole("form", { name: "Use a healing potion" });
    assert.equal(await potions.getByRole("button").count(), 4);
    assert.match(
      await potions
        .getByRole("button", { name: "Use Greater Potion" })
        .getAttribute("aria-describedby"),
      /^potion-effect-/,
    );
    assert.ok(recallBounds.y < (await potions.boundingBox()).y);
    await captureRuinsLayouts("mining-four-potions", [390, 1280]);

    // The shortcut near HP must lead to the action even with a long supply list.
    await page
      .getByRole("link", { name: "Recall Beacon", exact: true })
      .press("Enter");
    assert.equal(
      await page.locator(":focus").getAttribute("id"),
      "ruins-beacon",
    );
    await page.keyboard.press("Tab");
    assert.ok(
      await recall.evaluate((button) => document.activeElement === button),
    );

    applicationDatabase.exec(`
      DELETE FROM inventory WHERE user_id = 1 AND item_id IN
      (SELECT id FROM items WHERE name IN ('Recall Beacon', 'Shovel'))
    `);
    await scan("ruins-no-beacon-or-shovel", "/game/ruins");
    await page.getByText("You do not have a Recall Beacon.").waitFor();
    assert.equal(await recall.isDisabled(), true);
    assert.equal(
      await page.getByRole("button", { name: "Mine deposit" }).isDisabled(),
      true,
    );
    await page.getByText(/shovel/i).waitFor();
  } finally {
    applicationDatabase.exec(
      "ROLLBACK TO browser_ruins_supplies; RELEASE browser_ruins_supplies",
    );
  }

  await page.setViewportSize({ width: 320, height: 768 });
  await page.goto(base + "/game/ruins");
  await page.addStyleTag({ content: "html { font-size: 200%; }" });
  await scan("ruins-mining-enlarged");
  const enlargedMap = await page.locator("[data-ruins-map]").boundingBox();
  const enlargedSurroundings = await page
    .locator("#ruins-surroundings")
    .boundingBox();
  assert.ok(enlargedSurroundings.y >= enlargedMap.y + enlargedMap.height);
  await page.reload();
  await page.getByRole("link", { name: "Healing potions" }).press("Enter");
  assert.equal(await page.locator(":focus").getAttribute("id"), "ruins-items");
  const mine = nativePage.getByRole("button", { name: "Mine deposit" });
  await mine.focus();
  await nativePage.keyboard.press("Space");
  await nativePage
    .getByText("You recover 2 × Primal Cobalt.", { exact: false })
    .waitFor();
  await nativePage.reload();
  await nativePage
    .getByText("This deposit has already been excavated.", { exact: true })
    .waitFor();
  assert.equal(await mine.count(), 0);

  // The other tab still offers the deposit just mined without JavaScript.
  // Submitting that old form should focus the warning on the updated map.
  const afterMining = readExpedition.get();
  const inventoryAfterMining = readExpeditionInventory.all();
  const outdatedMine = page.getByRole("button", { name: "Mine deposit" });
  await outdatedMine.press("Enter");
  const staleFeedback = page.locator("#ruins-tile-feedback:focus");
  await staleFeedback.getByText(/Your expedition has moved on/).waitFor();
  assert.match(await staleFeedback.innerText(), /already been excavated/);
  assert.doesNotMatch(await staleFeedback.innerText(), /Success\.|Discovery\./);
  assert.equal(await outdatedMine.count(), 0);
  assert.deepEqual(readExpedition.get(), afterMining);
  assert.deepEqual(readExpeditionInventory.all(), inventoryAfterMining);
  await scan("ruins-stale-mining");
  await playerTile.focus();
  await page.keyboard.press("ArrowDown");
  assert.equal(await page.locator(":focus").getAttribute("value"), "9");

  // Exercise the same deposit with JavaScript to check feedback focus.
  applicationDatabase.exec(`
    UPDATE users SET ruins_state = json_set(ruins_state, '$.floors[1].discoveries[0].claimed', json('false')) WHERE id = 1;
  `);
  await page.goto(base + "/game/ruins");
  await page.getByRole("button", { name: "Mine deposit" }).click();
  await page
    .getByText("You recover 2 × Primal Cobalt.", { exact: false })
    .waitFor();
  assert.equal(
    await page.locator(":focus").getAttribute("id"),
    "ruins-tile-feedback",
  );
  await scan("ruins-mineral-depleted", "/game/ruins");
  await page.goto(base + "/game/ruins");
  assert.doesNotMatch(
    await floorTwoMap.innerHTML(),
    /locker|apparatus|Lesser Potion/,
  );
  assert.equal(await floorTwoMap.locator(".ruins-tile--wall").count(), 7);
  assert.equal(await floorTwoMap.locator(".ruins-tile--flooded").count(), 3);
  assert.equal(await floorTwoMap.locator('button[value="3"]').count(), 0);
  await page.getByText("Map markers", { exact: true }).click();
  await page.getByText("(3, 0), wall", { exact: true }).waitFor();
  await page.getByText("(4, 3), flooded terrain", { exact: true }).waitFor();
  await page.locator("[data-player-tile]").focus();
  await page.keyboard.press("ArrowRight");
  assert.equal(await page.locator("[data-player-tile]:focus").count(), 1);
  await page.keyboard.press("ArrowDown");
  assert.equal(await page.locator(":focus").getAttribute("value"), "9");

  await nativePage.reload();
  for (const tile of [9, 10, 11, 4, 5, 6]) await nativeMove(tile);
  const locker = nativePage.getByRole("button", { name: "Open supply locker" });
  await locker.waitFor();
  await scan("ruins-supply-locker", "/game/ruins");
  await assertRuinsIcon(page, "supply-locker");
  const potionId = applicationDatabase
    .prepare("SELECT id FROM items WHERE name = 'Lesser Potion'")
    .pluck()
    .get();
  const readPotions = applicationDatabase
    .prepare("SELECT quantity FROM inventory WHERE user_id = 1 AND item_id = ?")
    .pluck();
  const setPotions = applicationDatabase.prepare(`
    INSERT INTO inventory (user_id, item_id, quantity) VALUES (1, ?, ?)
    ON CONFLICT (user_id, item_id) DO UPDATE SET quantity = excluded.quantity
  `);
  const previousPotions = readPotions.get(potionId) ?? 0;
  setPotions.run(potionId, Number.MAX_SAFE_INTEGER);
  await page.getByRole("button", { name: "Open supply locker" }).click();
  await page.getByText(/cannot carry any more/).waitFor();
  assert.equal(
    await page.locator(":focus").getAttribute("id"),
    "ruins-tile-feedback",
  );
  await page.getByRole("button", { name: "Open supply locker" }).waitFor();
  if (previousPotions > 0) {
    setPotions.run(potionId, previousPotions);
  } else {
    applicationDatabase
      .prepare("DELETE FROM inventory WHERE user_id = 1 AND item_id = ?")
      .run(potionId);
  }
  await locker.click();
  await nativePage
    .getByText("The supply locker is empty.", { exact: true })
    .waitFor();
  assert.equal(await locker.count(), 0);
  for (const tile of [5, 4, 11, 10, 9, 2, 1]) await nativeMove(tile);
  await nativePage.getByRole("button", { name: "Ascend to Floor 1" }).click();
  await nativePage
    .getByRole("heading", { name: "Floor 1", exact: true })
    .waitFor();
  for (const tile of [1, 0]) {
    await nativePage
      .locator(`button[name="destination"][value="${tile}"]`)
      .click();
  }
  await nativePage.getByRole("button", { name: "Return to Nexaris" }).click();
  const floorRecord = nativePage
    .locator("summary")
    .filter({ hasText: "Floors visited" });
  const firstFloor = nativePage.getByText(/Floor 1 · .*49 squares explored/);
  const secondFloor = nativePage.getByText(/Floor 2 · .*39 squares explored/);
  await floorRecord.waitFor();
  assert.equal(await secondFloor.isVisible(), false);
  await floorRecord.press("Space");
  await secondFloor.waitFor();
  assert.ok(
    await firstFloor.evaluate((floor) =>
      floor.nextElementSibling?.textContent.startsWith("Floor 2"),
    ),
  );
  await scan("expedition-mining-receipt", "/game/ruins/summary");
  for (const width of [320, 768]) {
    await page.setViewportSize({ width, height: 768 });
    await page.reload();
    await page.addStyleTag({ content: "html { font-size: 200%; }" });
    await scan(`expedition-mining-receipt-enlarged-${width}`);
  }
  await assertRuinsIcon(nativePage, "primal-cobalt");
  await page.goto(base + "/game?view=inventory&category=materials");
  await assertRuinsIcon(page, "primal-cobalt");
  await page.goto(base + "/game/store?view=sell&category=materials");
  await assertRuinsIcon(page, "primal-cobalt");
  await page.setViewportSize({ width: 1440, height: 900 });
  await scan("ruins-unlocked-entry", "/game/ruins");
  const floorSelect = await page.getByLabel("Entry floor").boundingBox();
  assert.ok(floorSelect.width <= 448);
  await captureRuinsLayouts("entrance-unlocked", [320, 1440]);
  await page.setViewportSize({ width: 320, height: 768 });
  const receiptFloor = nativePage.getByLabel("Entry floor");
  await receiptFloor.selectOption("floor-2");
  await receiptFloor.focus();
  await nativePage.keyboard.press("Tab");
  assert.equal(
    await nativePage.locator(":focus").innerText(),
    "Begin another expedition",
  );
  await nativePage.keyboard.press("Enter");
  await nativePage.locator('[data-position="0"]').waitFor();
  await nativePage
    .getByRole("heading", { name: "Floor 2", exact: true })
    .waitFor();
  applicationDatabase.exec(`
    UPDATE users SET ruins_tile = 47, exp = 5148000, hp = 100,
      ruins_state = json_set(ruins_state, '$.floors[0].enemies', json('[{"enemyId":"containment-architect","tile":48}]'))
      WHERE id = 1;
  `);
  await page.goto(base + "/game/ruins");
  assert.doesNotMatch(
    await page.content(),
    /Containment Architect|containment-architect|ruins-boss-encounter\.webp/,
  );
  await page.locator("[data-player-tile]").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  const bossHeading = page.getByRole("heading", {
    name: "Boss · The Containment Architect",
  });
  await bossHeading.waitFor();
  await assertRuinsIcon(bossHeading, "ruins-boss-encounter");
  assert.equal(
    await page
      .locator('img[src="/images/ruins-containment-architect.webp"]')
      .count(),
    0,
  );
  await page.locator("h3[data-result-focus]:focus").waitFor();
  assert.doesNotMatch(
    await page.locator("[data-ruins-map]").innerHTML(),
    /Containment Architect|Boss/,
  );
  await scan("ruins-boss-discovery", "/game/ruins");
  await captureRuinsLayouts("boss", [1280]);
  await assertDesktopRuinsAction("Engage");
  await nativePage.goto(base + "/game/ruins");
  await nativeMove(47);
  assert.equal(
    await nativePage
      .getByRole("button", { name: "Engage", exact: true })
      .count(),
    0,
  );
  await nativeMove(48);
  const engage = nativePage.getByRole("button", {
    name: "Engage",
    exact: true,
  });
  await engage.focus();
  await nativePage.keyboard.press("Enter");
  await nativePage.getByText("Architect's Core ×1", { exact: false }).waitFor();
  await assertRuinsIcon(nativePage, "ruins-containment-architect");
  assert.equal(await engage.count(), 0);

  // The boss can drop one Signet. Keep its requirement visible in every later
  // inventory and sale scan, without replacing a natural drop or other loot.
  const signetName = "Architect's Signet";
  applicationDatabase
    .prepare(
      `
    INSERT INTO inventory (user_id, item_id, quantity)
    SELECT 1, id, 1 FROM items WHERE name = ?
    ON CONFLICT(user_id, item_id) DO NOTHING
  `,
    )
    .run(signetName);
  assert.deepEqual(
    applicationDatabase
      .prepare(
        `
      SELECT quantity FROM inventory JOIN items ON items.id = inventory.item_id
      WHERE user_id = 1 AND items.name = ?
    `,
      )
      .all(signetName),
    [{ quantity: 1 }],
  );

  applicationDatabase.exec("UPDATE users SET ruins_tile = 0 WHERE id = 1");
  await nativePage.goto(base + "/game/ruins");
  await nativePage.locator('button[name="destination"][value="1"]').click();
  return signetName;
}
