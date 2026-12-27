import assert from "node:assert/strict";
import { battleControls, enhancedCapacity } from "../training.mjs";
import { assertRuinsIcon } from "./layout.mjs";

export async function checkRuinsEntry(
  { page, base, applicationDatabase, scan },
  { captureRuinsLayouts },
) {
  const { enemyPortrait, battleDisclosure, battleLedger } =
    battleControls(page);
  await page.goto(base + "/game/ruins");
  await assertRuinsIcon(page, "ruins-entrance-icon");
  await page.getByRole("meter", { name: "HP" }).waitFor();
  assert.ok(
    await page
      .getByRole("button", { name: "Enter The Ruins" })
      .evaluate(
        (button) => button.getBoundingClientRect().bottom <= window.innerHeight,
      ),
  );
  await captureRuinsLayouts("entrance", [320, 1280]);
  const originalRandom = Math.random;
  const playerTile = page.locator("[data-player-tile]");
  try {
    Math.random = () => 0;
    await page.getByRole("button", { name: "Enter The Ruins" }).click();
    await playerTile.waitFor();
  } finally {
    Math.random = originalRandom;
  }
  applicationDatabase.exec(`
    UPDATE users
    SET ruins_state = json_set(ruins_state,
      '$.floors[0].discoveries', json('[{"id":"gold-cache","tile":1,"claimed":false},{"id":"potion-cache","tile":14,"claimed":false}]'),
      '$.floors[0].enemies', json('[{"enemyId":"vault-scavenger","tile":9}]'),
      '$.floors[0].explored', json('[0]'))
    WHERE email = 'audit@example.test'
  `);
  assert.equal(
    await page
      .getByRole("button", { name: "Move east to (1, 0)", exact: true })
      .count(),
    1,
  );
  assert.doesNotMatch(
    await page.locator("[data-ruins-map]").innerHTML(),
    /gold-cache|potion-cache|gold discovery|item discovery/,
  );
  await scan("expedition");
  assert.doesNotMatch(
    await page.content(),
    /treasure-cache\.webp|potion-cache\.webp|ruins-descend-stairs\.webp/,
  );
  await assertRuinsIcon(playerTile, "ruins-player-marker");
  await assertRuinsIcon(playerTile, "ruins-exit-icon");
  assert.equal(await enemyPortrait.count(), 0);
  for (
    let step = 0;
    step < 12 && !(await page.locator("[data-player-tile]:focus").count());
    step++
  ) {
    await page.keyboard.press("Tab");
  }
  assert.equal(await page.locator("[data-player-tile]:focus").count(), 1);
  await page.keyboard.press("ArrowLeft");
  assert.equal(await page.locator("[data-player-tile]:focus").count(), 1);
  await page.keyboard.press("ArrowRight");
  assert.equal(await page.locator(":focus").getAttribute("value"), "1");
  await page.keyboard.press("Enter");
  await page.locator('[data-position="1"]').waitFor();
  await scan("discovery");
  await assertRuinsIcon(page, "treasure-cache");
  await page.getByText(/You collect 8 gold/).waitFor();
  assert.equal(await page.locator("[data-player-tile]:focus").count(), 1);
  await page.keyboard.press("Tab");
  assert.equal(
    await page.locator(":focus").getAttribute("name"),
    "destination",
  );
  await page.getByText("Map markers", { exact: true }).focus();
  await page.keyboard.press("Space");
  assert.match(
    await page.locator("details[open]").innerText(),
    /entrance and exit/,
  );

  await page.emulateMedia({ forcedColors: "active", reducedMotion: "reduce" });
  // Inspect system-color boundaries directly. Axe's contrast checker compares
  // forced text colors with authored backgrounds in this browser mode.
  assert.equal(
    await page.evaluate(() => matchMedia("(forced-colors: active)").matches),
    true,
  );
  await playerTile.focus();
  await page.keyboard.press("ArrowRight");
  const forcedTile = page.locator("button.ruins-tile:focus");
  assert.equal(await forcedTile.count(), 1);
  assert.equal(
    await forcedTile.evaluate((tile) => getComputedStyle(tile).outlineStyle),
    "solid",
  );
  await page.emulateMedia({ forcedColors: "none" });
  await page.addStyleTag({
    content:
      "* {line-height:1.5 !important; letter-spacing:.12em !important; word-spacing:.16em !important} p {margin-block-end:2em !important}",
  });
  await scan("expedition-text-spacing");
  await page.locator('button[name="destination"][value="2"]').click();
  await page.locator('[data-position="2"]').waitFor();
  try {
    applicationDatabase.exec(
      "UPDATE users SET character_class = 'caster' WHERE id = 1",
    );
    Math.random = () => 0;
    await page.locator('button[name="destination"][value="9"]').click();
    await page.locator('[data-position="9"]').waitFor();
    await page
      .getByRole("list", { name: "Loot:" })
      .getByText(/Metal Scraps ×1/)
      .waitFor();
  } finally {
    Math.random = originalRandom;
    applicationDatabase.exec(
      "UPDATE users SET character_class = 'unaligned' WHERE id = 1",
    );
  }
  await page
    .getByRole("list", { name: "Loot:" })
    .getByText(/Sword \+2 ×1 \(Common\)/)
    .waitFor();
  await scan("victory-loot");
  assert.equal(await enemyPortrait.count(), 1);
  await assertRuinsIcon(page, "ruins-vault-scavenger");
  assert.equal(await page.locator(".ruins-empty").count(), 0);
  assert.match(
    await page.locator(".battle-encounter").innerText(),
    /^Vault Scavenger encountered\. The scavenger winds a strand of copper/,
  );
  assert.deepEqual(
    await enemyPortrait.evaluate((image) => ({
      width: image.width,
      height: image.height,
      loaded: image.naturalWidth > 0,
    })),
    { width: 48, height: 48, loaded: true },
  );
  assert.equal(await page.locator(":focus").innerText(), "Battle summary");
  await battleDisclosure.click();
  const surge = battleLedger.getByRole("cell", {
    name: /^Critical hit · Arcane Surge \(\+\d+ damage\)$/,
  });
  await surge.waitFor();
  await scan("victory-battle-log");
  await page.setViewportSize({ width: 1280, height: 800 });
  await scan("victory-portrait-wide");
  await page.setViewportSize({ width: 320, height: 768 });

  // A 12 HP capacity restores only the 8 HP missing from this fixture.
  applicationDatabase.exec("UPDATE users SET hp = 311 WHERE id = 1");
  await scan("expedition-endurance", "/game/ruins");
  const useLesserPotion = page.getByRole("button", {
    name: "Use Lesser Potion",
  });
  assert.equal(
    await useLesserPotion.getAttribute("aria-describedby"),
    await page
      .getByText(enhancedCapacity, { exact: true })
      .evaluate((text) => text.parentElement.id),
  );
  await page.addStyleTag({ content: "html { font-size: 200%; }" });
  await scan("expedition-endurance-enlarged-text");
  await useLesserPotion.focus();
  await page.keyboard.press("Enter");
  await page.getByText("Restored 8 HP.", { exact: false }).waitFor();
  assert.equal(
    await page.locator(":focus").getAttribute("id"),
    "ruins-tile-feedback",
  );
  applicationDatabase.exec(
    "UPDATE users SET aptitude_endurance = 0 WHERE id = 1",
  );
  await page.locator('[data-position="9"]').waitFor();

  applicationDatabase
    .prepare(
      "UPDATE users SET ruins_state = json_set(ruins_state, '$.floors[0].explored', json(?)) WHERE id = 1",
    )
    .run(
      JSON.stringify(
        Array.from({ length: 49 }, (_, tile) => tile).filter(
          (tile) => tile !== 10,
        ),
      ),
    );
  await page.locator('button[name="destination"][value="10"]').click();
  await page.getByText("Floor 1 cleared.", { exact: true }).waitFor();
  assert.match(
    await playerTile.getAttribute("aria-describedby"),
    /ruins-clear-bonus/,
  );
  await scan("expedition-clear");

  await page.setViewportSize({ width: 1280, height: 800 });
  await scan("expedition-wide");
  await page.getByRole("button", { name: "Activate Recall Beacon" }).click();
  assert.match(page.url(), /\/game\/ruins\/summary$/);
  await page.getByRole("heading", { name: "Emergency extraction" }).waitFor();
  await page.getByText("Floor 1 cleared.", { exact: true }).waitFor();
  assert.equal(
    await page.locator(":focus").getAttribute("data-result-focus"),
    "",
  );
  await scan("expedition-summary-wide");

  await page.setViewportSize({ width: 320, height: 768 });
  await scan("expedition-summary");
  const recallStatistics = page.getByRole("region", {
    name: "Expedition statistics",
  });
  await recallStatistics
    .getByRole("heading", { name: "Consumables used" })
    .waitFor();
  await recallStatistics.getByText("Lesser Potion", { exact: true }).waitFor();
  const receiptNexaris = page.getByRole("link", { name: "Return to Nexaris" });
  await receiptNexaris.press("Enter");
  assert.match(page.url(), /\/game\/nexaris\??$/);
}
