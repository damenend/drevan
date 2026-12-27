import assert from "node:assert/strict";

export async function checkHealing({ page, applicationDatabase, scan }) {
  // Stage a wounded level-four player.
  applicationDatabase.exec("UPDATE users SET hp = 1, exp = 480");
  await scan("critical-health", "/game?view=inventory");
  assert.match(
    await page.locator("#quarters-hp-value").innerText(),
    /Critical/,
  );
  await page.getByRole("button", { name: "Use Lesser Potion" }).focus();
  await page.keyboard.press("Enter");
  await page.getByText(/restored.*HP/i).waitFor();
  assert.equal(
    await page.locator(":focus").getAttribute("id"),
    "inventory-result",
  );
  await page.setViewportSize({ width: 1024, height: 520 });
  await scan("sanctum-treatment-short", "/game/hospital");
  const heal = page.getByRole("button", { name: "Heal", exact: true });
  await heal.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  const healBounds = await heal.boundingBox();
  assert.ok(healBounds.y + healBounds.height <= 520);
  assert.equal(
    await heal.evaluate(
      (button) =>
        button.matches(":focus-visible") &&
        getComputedStyle(button).outlineStyle === "solid",
    ),
    true,
  );
  await page.keyboard.press("Enter");
  await page.waitForURL("**/game/hospital?healed=*");
  await scan("healing-result");
  assert.match(
    await page.locator(":focus").innerText(),
    /Success\. Sanctum restored/,
  );
  assert.equal(await heal.count(), 0);
  await page.getByText("You’re at full health.", { exact: true }).waitFor();
  await page.setViewportSize({ width: 320, height: 768 });
}

export async function checkRecovery({
  page,
  base,
  browser,
  context,
  applicationDatabase,
  scan,
}) {
  const heal = page.getByRole("button", { name: "Heal", exact: true });
  const setSanctumVitals = applicationDatabase.prepare(
    "UPDATE users SET hp = ?, gold = ? WHERE id = 1",
  );
  setSanctumVitals.run(1, 0);
  await page.setViewportSize({ width: 320, height: 768 });
  await scan("sanctum-unaffordable", "/game/hospital");
  await page.getByText("You do not have enough gold to heal.").waitFor();
  assert.equal(await heal.count(), 0);
  assert.equal(await page.getByText("Gold after healing").count(), 0);

  setSanctumVitals.run(1, Number.MAX_SAFE_INTEGER);
  await page.setViewportSize({ width: 390, height: 600 });
  await page.goto(base + "/game/hospital?from=driftwater");
  await page.addStyleTag({ content: "html { font-size: 200%; }" });
  await scan("sanctum-enlarged-balance");
  const balanceLabel = await page
    .getByText("Available gold", { exact: true })
    .boundingBox();
  const balanceValue = await page
    .getByText("9,007,199,254,740,991", { exact: true })
    .boundingBox();
  assert.ok(balanceValue.y >= balanceLabel.y + balanceLabel.height);

  setSanctumVitals.run(0, 214);
  const recoveryContext = await browser.newContext({
    storageState: await context.storageState(),
    javaScriptEnabled: false,
    viewport: { width: 320, height: 768 },
  });
  await recoveryContext.route("https://fonts.googleapis.com/**", (route) =>
    route.abort(),
  );
  const recoveryPage = await recoveryContext.newPage();
  await recoveryPage.goto(base + "/game/hospital?from=driftwater");
  const revive = recoveryPage.getByRole("button", {
    name: "Revive",
    exact: true,
  });
  assert.equal(
    await revive.getAttribute("aria-describedby"),
    "sanctum-treatment-cost",
  );
  await revive.press("Enter");
  await recoveryPage.waitForURL("**/game/hospital?revived=10&from=driftwater");
  await recoveryPage.getByText("Revived with 1 HP for 10 gold.").waitFor();
  await recoveryPage
    .getByRole("button", { name: "Heal", exact: true })
    .press("Space");
  await recoveryPage.waitForURL("**/game/hospital?healed=*&from=driftwater");
  await recoveryPage
    .getByText("You’re at full health.", { exact: true })
    .waitFor();
  await recoveryPage
    .getByRole("link", { name: "Return to The Driftwater" })
    .press("Enter");
  await recoveryPage.waitForURL("**/game/fishing");
  applicationDatabase.exec(
    "UPDATE users SET ruins_tile = 0, ruins_state = '{' WHERE id = 1",
  );
  await page.setViewportSize({ width: 320, height: 768 });
  await scan("expedition-recovery", "/game/ruins", 409);
  assert.equal(
    await page
      .locator("h1")
      .evaluate((node) => node === document.activeElement),
    true,
  );
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.keyboard.press("Tab");
  assert.equal(
    await page
      .locator("form[action='/logout'] button")
      .evaluate((node) => node === document.activeElement),
    true,
  );
  await recoveryPage.goto(base + "/game/ruins");
  await recoveryPage.keyboard.press("Tab");
  await recoveryPage.keyboard.press("Tab");
  assert.equal(
    await recoveryPage
      .locator("form[action='/logout'] button")
      .evaluate((node) => node === document.activeElement),
    true,
  );
  await recoveryPage.keyboard.press("Enter");
  await recoveryPage.waitForURL(base + "/");
  assert.equal(
    applicationDatabase
      .prepare("SELECT ruins_state FROM users WHERE id = 1")
      .pluck()
      .get(),
    "{",
  );
  await recoveryContext.close();
}
