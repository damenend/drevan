import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { battleControls } from "../training.mjs";
import { assertRuinsIcon } from "./layout.mjs";

const require = createRequire(import.meta.url);

export async function checkRuinsDefeat(
  { page, base, applicationDatabase, scan },
  { captureRuinsLayouts },
) {
  const { enemyPortrait, battleLedger, ledgerWrapper, scrollableLedger } =
    battleControls(page);
  const originalRandom = Math.random;
  // Use the active expedition from the no-JavaScript check to verify defeat.
  applicationDatabase
    .prepare(
      "UPDATE users SET hp = 1, exp = 210, ruins_state = json_set(ruins_state, '$.floors[0].discoveries', json('[]'), '$.floors[0].enemies', json(?)) WHERE id = 1",
    )
    .run(JSON.stringify([{ enemyId: "hemovore", tile: 2 }]));
  await page.goto(base + "/game/ruins");
  try {
    Math.random = () => 0;
    await page.locator('button[name="destination"][value="2"]').click();
    await page
      .getByRole("heading", { name: "Expedition ended in defeat" })
      .waitFor();
  } finally {
    Math.random = originalRandom;
  }
  assert.match(
    await page.locator(":focus").innerText(),
    /Expedition ended in defeat/,
  );
  await captureRuinsLayouts("defeat");
  const outcome = page.locator("header[data-result-focus]");
  assert.match(await outcome.innerText(), /HP at expedition end 0 \/ /);
  const receiptActions = page.getByRole("navigation", {
    name: "Expedition next actions",
  });
  const reviveFromReceipt = receiptActions.getByRole("link", {
    name: "Revive at Sanctum",
  });
  const statistics = page.getByRole("region", {
    name: "Expedition statistics",
  });
  const finalEncounter = page.getByRole("region", { name: "Final encounter" });
  assert.equal(await receiptActions.getByRole("button").count(), 0);
  await page.keyboard.press("Tab");
  assert.equal(
    await reviveFromReceipt.evaluate((link) => document.activeElement === link),
    true,
  );
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 768 });
    await scan(`expedition-defeat-layout-${width}`);
    assert.ok(
      (await reviveFromReceipt.boundingBox()).y <
        (await statistics.boundingBox()).y &&
        (await statistics.boundingBox()).y <
          (await finalEncounter.boundingBox()).y,
    );
  }
  assert.equal(
    await page.getByRole("table", { name: "Combat actions" }).count(),
    0,
  );
  await page.setViewportSize({ width: 640, height: 768 });
  await page.addStyleTag({ content: "html { font-size: 200%; }" });
  await scan("expedition-defeat-intermediate-enlarged");
  await page.reload();
  await page.setViewportSize({ width: 320, height: 768 });
  const defeatLog = page.locator(".battle-details > summary");
  await defeatLog.focus();
  await page.keyboard.press("Enter");
  await page.getByRole("table", { name: "Combat actions" }).waitFor();
  await battleLedger
    .getByRole("cell", {
      name: /Hemovore uses Regeneration and restores [1-4] HP/,
    })
    .waitFor();
  await scan("expedition-defeat");
  await assertRuinsIcon(page, "ruins-hemovore");
  assert.equal(await enemyPortrait.count(), 1);

  // The expanded ledger must scroll inside the receipt even at enlarged text.
  await page.addStyleTag({ content: "html { font-size: 200%; }" });
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 768 });
    assert.ok(
      await ledgerWrapper.evaluate(
        (wrapper) => wrapper.scrollWidth > wrapper.clientWidth,
      ),
    );
    // ResizeObserver adds the named keyboard stop after the layout changes.
    await scrollableLedger.waitFor();
    await scan(`expedition-final-log-enlarged-${width}`);
  }
  await defeatLog.focus();
  await page.keyboard.press("Tab");
  assert.ok(
    await scrollableLedger.evaluate(
      (region) => document.activeElement === region,
    ),
  );
  await page.keyboard.press("ArrowRight");
  await page.waitForFunction(
    () =>
      document.querySelector('[data-scroll-label="Combat actions"]')
        .scrollLeft > 0,
  );
  await page.setViewportSize({ width: 1280, height: 768 });
  await scrollableLedger.waitFor({ state: "hidden" });
  assert.equal(await ledgerWrapper.getAttribute("tabindex"), null);
  await page.setViewportSize({ width: 320, height: 768 });
  await page.reload();
  await page.getByRole("heading", { name: "Battle summary" }).waitFor();
  assert.equal(await enemyPortrait.count(), 1);
  await reviveFromReceipt.press("Enter");
  await scan("sanctum-defeated");
  await page.goBack();
  await page
    .getByRole("heading", { name: "Expedition ended in defeat" })
    .waitFor();
  await reviveFromReceipt.press("Enter");
  await page.getByRole("button", { name: /Revive/ }).click();
  await page.getByText(/Revived with 1 HP/).waitFor();
  await scan("sanctum-revived");
  await scan("expedition-revived", "/game/ruins/summary");
  assert.match(
    await outcome.innerText(),
    /HP at expedition end 0 \/ .*Current HP 1 \/ /s,
  );
  assert.equal(await reviveFromReceipt.count(), 0);
  await page.keyboard.press("Tab");
  assert.equal(await page.locator(":focus").innerText(), "Heal at Sanctum");
  await receiptActions
    .getByRole("button", { name: "Begin another expedition" })
    .waitFor();

  assert.equal(
    applicationDatabase
      .prepare("SELECT hp FROM users WHERE id = 1")
      .pluck()
      .get(),
    1,
  );

  // Keep the long fight deterministic without changing the persisted catalog.
  await receiptActions
    .getByRole("button", { name: "Begin another expedition" })
    .click();
  await page.locator("[data-player-tile]").waitFor();
  applicationDatabase.exec(`
    UPDATE users SET hp = 22, exp = 210, ruins_state = json_set(ruins_state,
      '$.floors[0].enemies', json('[{"enemyId":"vault-scavenger","tile":1}]'),
      '$.floors[0].discoveries', json('[]')) WHERE id = 1;
  `);
  const {
    getRuinsEncounter,
  } = require("../../../src/services/ruins/encounters.ts");
  const longOpponent = getRuinsEncounter("vault-scavenger").enemy;
  const originalOpponent = { ...longOpponent };
  try {
    Object.assign(longOpponent, { hp: 100000, attackPower: 1, speed: 3 });
    Math.random = () => 0.5;
    await page.locator('button[name="destination"][value="1"]').click();
    await page.waitForURL("**/game/ruins/summary");
  } finally {
    Object.assign(longOpponent, originalOpponent);
    Math.random = originalRandom;
  }
  const savedReceipt = JSON.parse(
    applicationDatabase
      .prepare("SELECT ruins_summary FROM users WHERE id = 1")
      .pluck()
      .get(),
  );
  const savedActions = savedReceipt.terminalBattle.battleLog.filter(
    ({ type }) => type === "attack" || type === "ability",
  );
  assert.ok(savedActions.length > 50);
  await defeatLog.press("Space");
  const combatTable = page.getByRole("table", { name: "Combat actions" });
  await combatTable.waitFor();
  const rows = combatTable
    .getByRole("row")
    .filter({ has: page.getByRole("rowheader") });
  assert.deepEqual(
    await rows.getByRole("rowheader").allTextContents(),
    savedActions.map((_, index) => String(index + 1)),
  );
  assert.deepEqual(
    await combatTable.locator("tbody tr td:nth-child(2)").allTextContents(),
    savedActions.map(({ player }) => player),
  );
  await scan("expedition-long-combat-ledger");
  // The saved names fit at this viewport. Constrain the wrapper to test
  // keyboard access to the local scroll region with the same complete ledger.
  await ledgerWrapper.evaluate((wrapper) => {
    wrapper.style.inlineSize = "160px";
  });
  await scrollableLedger.waitFor();
  await page.keyboard.press("Tab");
  assert.equal(
    await scrollableLedger.evaluate(
      (region) => document.activeElement === region,
    ),
    true,
  );
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Enter");
  assert.equal(await combatTable.count(), 0);
}
