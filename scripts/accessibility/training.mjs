import assert from "node:assert/strict";

export const enhancedCapacity = "12 HP capacity (10 base + 2 bonus)";

// Playwright locators resolve against the current page on each use, including Ruins receipts.
export function battleControls(page) {
  const enemyPortrait = page.locator(".battle-encounter img");
  const battleDisclosure = page.locator(".battle-details > summary");
  const battleLedger = page.getByRole("table", { name: "Combat actions" });
  const ledgerWrapper = page.locator('[data-scroll-label="Combat actions"]');
  const scrollableLedger = page.getByRole("region", { name: "Combat actions" });
  return {
    enemyPortrait,
    battleDisclosure,
    battleLedger,
    ledgerWrapper,
    scrollableLedger,
  };
}

export async function checkTraining({ page, base, applicationDatabase, scan }) {
  const {
    enemyPortrait,
    battleDisclosure,
    battleLedger,
    ledgerWrapper,
    scrollableLedger,
  } = battleControls(page);
  // These stats guarantee a training win in one attack regardless of initiative.
  applicationDatabase.exec(
    "UPDATE users SET exp = 4996530, hp = 319 WHERE id = 1",
  );
  await page.goto(base + "/game/arena");
  await page.getByRole("button", { name: "Fight training dummy" }).click();
  await page.waitForURL("**/game/training");
  await scan("training-result");
  assert.equal(await enemyPortrait.count(), 0);
  assert.equal(
    await page.getByRole("heading", { name: "Combat readiness" }).count(),
    1,
  );
  assert.match(
    await page.locator("#dominion-status-hp-value").innerText(),
    /\d+ \/ \d+/,
  );
  assert.match(
    await page.locator("#dominion-status-xp-value").innerText(),
    /\d+ \/ \d+/,
  );
  assert.equal(await page.locator(":focus").innerText(), "Battle summary");
  await battleDisclosure.focus();
  await page.keyboard.press("Space");
  assert.deepEqual(
    await battleLedger.getByRole("columnheader").allTextContents(),
    ["#Action number", "Attacker", "Target", "Damage", "Modifiers"],
  );
  // Force local overflow even when this short battle fits at 320 CSS pixels.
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
  assert.match(
    await battleDisclosure.innerText(),
    /^Battle log · [12] actions?$/,
  );
  assert.equal(
    await battleLedger
      .getByRole("rowheader", { name: "1", exact: true })
      .count(),
    1,
  );
  await page.setViewportSize({ width: 1280, height: 800 });
  await ledgerWrapper.evaluate((wrapper) => {
    wrapper.style.removeProperty("inline-size");
  });
  await scrollableLedger.waitFor({ state: "hidden" });
  await scan("training-result-wide");
  await page.setViewportSize({ width: 320, height: 768 });

  applicationDatabase.exec(
    "UPDATE users SET aptitude_endurance = 9 WHERE id = 1",
  );
  for (const [name, route] of [
    ["inventory", "/game?category=consumables"],
    ["buy", "/game/store?category=consumables"],
  ]) {
    await page.goto(base + route);
    await page.getByText(enhancedCapacity, { exact: true }).waitFor();
    await page.addStyleTag({ content: "html { font-size: 200%; }" });
    await scan(`${name}-endurance-enlarged-text`);
  }
}
