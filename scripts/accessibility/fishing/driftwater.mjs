import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { withCastRandom } from "../../fixtures/fishing-draws.mjs";

const require = createRequire(import.meta.url);

export async function checkDriftwater({
  page,
  base,
  browser,
  context,
  applicationDatabase,
  scan,
}) {
  const fishingUrl = base + "/game/fishing";
  const castLine = page.getByRole("button", { name: "Cast line", exact: true });
  const state = () =>
    applicationDatabase
      .prepare("SELECT * FROM fishing_state WHERE user_id = 1")
      .get();
  function stockTackle(...keys) {
    const add = applicationDatabase.prepare(`
      INSERT INTO inventory (user_id, item_id, quantity)
      SELECT 1, id, 1 FROM items WHERE fishing_key = ?
      ON CONFLICT (user_id, item_id) DO UPDATE SET quantity = max(quantity, 1)
    `);
    for (const key of keys) add.run(key);
  }
  await scan("driftwater-missing-tackle", "/game/fishing");
  await page
    .getByRole("heading", { name: "Tackle needed", exact: true })
    .waitFor();
  assert.ok(await castLine.isDisabled());
  assert.equal(
    await castLine.getAttribute("aria-describedby"),
    "driftwater-cast-requirement",
  );
  assert.equal(await page.getByText(/Cast your line at/).count(), 0);
  await page.getByText(/Equip a rod and hook in Fishing setup/).waitFor();
  stockTackle("simple-fishing-rod", "iron-hook");
  applicationDatabase.exec(`
    INSERT INTO fishing_state (user_id, rod_id, hook_id) VALUES (1, 'simple-fishing-rod', 'iron-hook')
  `);
  const screenshotDir = process.env.DREVAN_DRIFTWATER_SCREENSHOTS;
  if (screenshotDir) mkdirSync(screenshotDir, { recursive: true });
  async function driftwaterScreenshot(name) {
    if (screenshotDir)
      await page.screenshot({
        path: path.join(screenshotDir, `${name}.png`),
        fullPage: true,
      });
  }
  const fishWithDraws = (draws, run) =>
    withCastRandom(() => draws.shift() ?? 0.99, run);

  await page.goto(fishingUrl);
  const setupDisclosure = page.locator("#fishing-setup");
  const setupSummary = setupDisclosure.locator(":scope > summary");
  const rod = page.getByLabel("Rod", { exact: true });
  const compareRod = setupDisclosure.getByText("Compare rod options", {
    exact: true,
  });
  assert.equal(await rod.isVisible(), false);
  await setupSummary.focus();
  const closedChevron = await setupSummary.evaluate(
    (summary) => getComputedStyle(summary, "::after").transform,
  );
  await page.keyboard.press("Enter");
  assert.equal(await setupDisclosure.getAttribute("open"), "");
  assert.notEqual(
    await setupSummary.evaluate(
      (summary) => getComputedStyle(summary, "::after").transform,
    ),
    closedChevron,
  );
  await page.keyboard.press("Tab");
  assert.equal(
    await page.locator(":focus").getAttribute("id"),
    "driftwater-rod",
  );
  await page.keyboard.press("Shift+Tab");
  assert.equal(await page.locator(":focus").innerText(), "Fishing setup");
  await compareRod.focus();
  await page.keyboard.press("Space");
  assert.equal(await compareRod.locator("..").getAttribute("open"), "");
  assert.ok(
    await setupSummary.evaluate(
      (el) => el.getBoundingClientRect().height >= 24,
    ),
  );
  assert.ok(
    await compareRod.evaluate((el) => el.getBoundingClientRect().height >= 24),
  );
  await page.emulateMedia({ forcedColors: "active" });
  assert.equal(
    await compareRod.evaluate((el) => getComputedStyle(el).outlineStyle),
    "solid",
  );
  assert.equal(
    await compareRod.evaluate(
      (el) => getComputedStyle(el, "::after").borderRightStyle,
    ),
    "solid",
  );
  await page.emulateMedia({ forcedColors: "none" });
  const enlargedDisclosure = await page.addStyleTag({
    content: "html { font-size: 200%; }",
  });
  await scan("driftwater-nested-disclosure-enlarged");
  await enlargedDisclosure.evaluate((style) => style.remove());
  await setupSummary.focus();
  await page.keyboard.press("Space");
  assert.equal(await setupDisclosure.getAttribute("open"), null);
  assert.equal(await rod.isVisible(), false);

  let releaseCast;
  const heldCast = new Promise((resolve) => {
    releaseCast = resolve;
  });
  let lineRequests = 0;
  await page.route(fishingUrl, async (route) => {
    lineRequests++;
    await heldCast;
    await route.continue();
  });
  let enhancedBytes;
  try {
    await fishWithDraws([0, 0.99], async () => {
      const received = page.waitForResponse(
        (response) =>
          response.url() === fishingUrl &&
          response.request().method() === "POST",
      );
      await castLine.focus();
      await page.keyboard.press("Enter");
      await page.locator('[data-driftwater][aria-busy="true"]').waitFor();
      await castLine.evaluate((button) => button.form.requestSubmit(button));
      releaseCast();
      enhancedBytes = (await (await received).body()).length;
      await page.getByRole("heading", { name: "Caught Murkfin" }).waitFor();
    });
  } finally {
    releaseCast();
    await page.unroute(fishingUrl);
  }
  assert.equal(lineRequests, 1);
  assert.equal(state().revision, 1);
  assert.match(page.url(), /\?result=[a-f0-9]{64}$/);
  assert.equal(
    await page.locator(":focus").getAttribute("id"),
    "driftwater-cast",
  );
  assert.match(
    await page.locator("#driftwater-status").textContent(),
    /Caught Murkfin. New Journal Discovery/,
  );
  await scan("driftwater-ordinary-320");
  await driftwaterScreenshot("ordinary-320");
  await page.setViewportSize({ width: 1280, height: 800 });
  await scan("driftwater-ordinary-desktop");
  await driftwaterScreenshot("ordinary-desktop");
  await page.setViewportSize({ width: 390, height: 844 });
  await scan("driftwater-portrait");
  await page.setViewportSize({ width: 844, height: 390 });
  await scan("driftwater-landscape");
  await page.emulateMedia({ forcedColors: "active" });
  // Axe's contrast rule compares authored colors against forced backgrounds.
  const locationSelect = page.getByLabel("Habitat", { exact: true });
  await locationSelect.focus();
  assert.deepEqual(
    await locationSelect.evaluate((select) => {
      const style = getComputedStyle(select);
      return [style.appearance, style.backgroundImage, style.outlineStyle];
    }),
    ["auto", "none", "solid"],
  );
  assert.equal(
    await page
      .getByRole("meter", { name: "Local abundance" })
      .getAttribute("aria-valuetext"),
    "Abundant",
  );
  await page.emulateMedia({ forcedColors: "none" });
  await page.setViewportSize({ width: 320, height: 768 });

  // Lose the reply after the server commits, then recover with a GET.
  await page.route(
    fishingUrl,
    async (route) => {
      assert.equal(
        (await route.fetch({ maxRedirects: 0, maxRetries: 0 })).status(),
        200,
      );
      await route.abort("connectionreset");
    },
    { times: 1 },
  );
  await fishWithDraws([0.99], async () => {
    await castLine.click();
    await page.locator("#driftwater-recovery").waitFor();
  });
  const recoverFishing = page.getByRole("link", {
    name: "Refresh The Driftwater",
  });
  assert.equal(
    await page.locator(":focus").getAttribute("id"),
    "driftwater-recovery",
  );
  assert.ok(await castLine.isDisabled());
  assert.equal(state().revision, 2);
  await scan("driftwater-recovery");
  await recoverFishing.click();
  await page.getByRole("heading", { name: "Nothing bit this time." }).waitFor();
  assert.equal(state().revision, 2);

  await page.route(fishingUrl, (route) => route.abort("internetdisconnected"), {
    times: 1,
  });
  await castLine.click();
  await recoverFishing.waitFor();
  assert.equal(state().revision, 2);
  await recoverFishing.click();

  const expired = await browser.newContext({
    storageState: await context.storageState(),
  });
  try {
    await expired.route("https://fonts.googleapis.com/**", (route) =>
      route.abort(),
    );
    const expiredPage = await expired.newPage();
    await expiredPage.goto(fishingUrl);
    await expired.clearCookies();
    await expiredPage.getByRole("button", { name: "Cast line" }).click();
    await expiredPage
      .getByRole("link", { name: "Refresh The Driftwater" })
      .click();
    await expiredPage.waitForURL(base + "/");
    assert.equal(state().revision, 2);
  } finally {
    await expired.close();
  }

  const { db: gameDatabase } = require("../../../src/db/index.ts");
  const {
    loadProductionFishingCatalog,
  } = require("../../../src/services/fishing/catalog.ts");
  const {
    getFishingCastProbabilities,
  } = require("../../../src/services/fishing/ecology.ts");
  function outcomeDraw(habitatId, creatureId, baitId) {
    const catalog = loadProductionFishingCatalog(gameDatabase);
    const { outcomes } = getFishingCastProbabilities(catalog.ecology, {
      habitatId,
      baitId,
      rod: catalog.rods.get("simple-fishing-rod").effects,
      hook: catalog.hooks.get("iron-hook").effects,
      ordinaryCatches: 1,
      luckBonus: 0,
    });
    const target = outcomes.findIndex((row) => row.creatureId === creatureId);
    assert.ok(target >= 0, creatureId);
    return (
      ((outcomes[target - 1]?.selectionCutoff ?? 0) +
        outcomes[target].selectionCutoff) /
      2
    );
  }

  stockTackle("hunters-scent");
  applicationDatabase.exec(
    "UPDATE fishing_state SET bait_id = 'hunters-scent' WHERE user_id = 1",
  );
  await page.reload();
  await fishWithDraws(
    [0, outcomeDraw("nexaris-spring", "cinder-minnow", "hunters-scent"), 0.99],
    async () => {
      await castLine.click();
      await page
        .getByRole("heading", { name: "Hostile encounter: Cinder Minnow" })
        .waitFor();
    },
  );
  assert.equal(
    await page.locator(":focus").getAttribute("id"),
    "driftwater-feedback",
  );
  assert.equal(await castLine.count(), 0);
  assert.equal(await page.viewportSize().width, 320);
  assert.equal(
    await page.getByLabel("Habitat", { exact: true }).isDisabled(),
    true,
  );
  assert.equal(
    await page.getByRole("button", { name: "Change habitat" }).isDisabled(),
    true,
  );
  const spacing = await page
    .locator(".driftwater-result--hostile")
    .evaluate((panel) => {
      const rect = (selector) =>
        panel.querySelector(selector).getBoundingClientRect();
      const engage = rect('button[value="engage"]');
      const release = rect('button[value="release"]');
      return {
        hp: rect("#driftwater-hp").top - rect(".resource-meter__label").bottom,
        actions:
          release.top > engage.top
            ? release.top - engage.bottom
            : release.left - engage.right,
        support: rect("nav").top - rect("form").bottom,
        journal:
          rect('a[href^="/game/fishing-journal/"]').top - rect("nav").bottom,
        wrapped: rect("nav a:last-child").top > rect("nav a:first-child").top,
      };
    });
  assert.ok(spacing.hp >= 8);
  assert.ok(spacing.actions >= 12);
  assert.ok(spacing.support >= 12);
  assert.ok(spacing.journal >= 12);
  assert.equal(spacing.wrapped, true);
  assert.equal(
    await page.locator("#driftwater-warning").getAttribute("role"),
    null,
  );
  assert.equal(await page.locator("#driftwater-status").textContent(), "");
  await scan("driftwater-hostile");
  await driftwaterScreenshot("hostile-320");
  await page.getByRole("link", { name: "Sanctum", exact: true }).last().click();
  await page.waitForURL("**/game/hospital?from=driftwater");
  assert.equal(
    await page
      .getByRole("link", { name: "Return to The Driftwater" })
      .getAttribute("href"),
    "/game/fishing",
  );
  await page.goBack();
  assert.equal(await page.locator("#driftwater-hp").count(), 1);
  await page.getByRole("button", { name: "Release", exact: true }).focus();
  await page.keyboard.press("Enter");
  await page.getByText("The creature was released unharmed.").waitFor();
  assert.equal(
    await page.locator(":focus").getAttribute("id"),
    "driftwater-feedback",
  );
  assert.equal(await page.getByRole("button", { name: "Engage" }).count(), 0);
  assert.ok(await castLine.isDisabled());
  await scan("driftwater-exhausted-bait");
  assert.match(
    await page.locator(":focus").getAttribute("aria-describedby"),
    /driftwater-exhausted/,
  );
  const afterRelease = state();
  await page.getByRole("button", { name: "Dismiss result" }).focus();
  await page.keyboard.press("Enter");
  await page
    .getByRole("heading", { name: "Bait exhausted", exact: true })
    .waitFor();
  assert.ok(await castLine.isDisabled());
  assert.equal(
    await castLine.getAttribute("aria-describedby"),
    "driftwater-exhausted",
  );
  assert.equal(
    await page.locator("[data-announcement]").getAttribute("data-announcement"),
    "Bait exhausted",
  );

  assert.equal(
    await page.locator(":focus").getAttribute("id"),
    "driftwater-feedback",
  );
  assert.equal(new URL(page.url()).searchParams.has("result"), false);
  assert.equal(
    await page.getByText("The creature was released unharmed.").count(),
    0,
  );
  assert.deepEqual(state(), afterRelease);
  await page.keyboard.press("Tab");
  assert.equal(await page.locator(":focus").innerText(), "Switch to unbaited");
  await page.keyboard.press("Enter");
  await castLine.waitFor();
  assert.ok(await castLine.isEnabled());
  await page.getByRole("heading", { name: "Ready to fish" }).waitFor();
  await page.getByText(/Cast your line at/).waitFor();

  stockTackle("hunters-scent", "bread-ball", "amplified-lure");
  applicationDatabase.exec(
    "UPDATE fishing_state SET bait_id = 'bread-ball' WHERE user_id = 1",
  );
  await page.reload();
  await page.locator("#fishing-setup > summary").click();
  const baitSelect = page.getByLabel("Bait", { exact: true });
  await baitSelect.selectOption({ label: "Hunter's Scent" });
  assert.match(
    await page.locator("#driftwater-bait-effect").innerText(),
    /raises the creature’s Attack Power/,
  );
  assert.equal(
    await baitSelect.getAttribute("aria-describedby"),
    "driftwater-bait-effect",
  );
  await baitSelect.selectOption({ label: "Bread Ball" });
  assert.equal(
    await page.locator("#driftwater-bait-effect").innerText(),
    "Improves the chance of a bite.",
  );
  await fishWithDraws([0.99, 0.99], async () => {
    await castLine.focus();
    await page.keyboard.press("Enter");
    await page
      .getByRole("heading", { name: "Nothing bit this time." })
      .waitFor();
  });
  assert.equal(new URL(page.url()).searchParams.has("feedback"), false);
  assert.match(
    await page.locator(":focus").getAttribute("aria-describedby"),
    /driftwater-exhausted/,
  );
  assert.match(
    await page.locator("#driftwater-exhausted").innerText(),
    /out of Bread Ball/,
  );
  await page.keyboard.press("Tab");
  assert.equal(await page.locator(":focus").innerText(), "Switch to unbaited");
  await page.reload();
  assert.equal(
    await page.getByText("Fishing setup saved.", { exact: true }).count(),
    0,
  );

  applicationDatabase.exec(
    "UPDATE fishing_state SET habitat_id = 'spectral-sea', bait_id = 'amplified-lure' WHERE user_id = 1",
  );
  await page.reload();
  await fishWithDraws(
    [0, outcomeDraw("spectral-sea", "aether-whale", "amplified-lure"), 0.99],
    async () => {
      await castLine.click();
      await page
        .getByRole("heading", { name: "Peaceful sighting: Aether Whale" })
        .waitFor();
    },
  );
  async function assertFishingArtwork(selector, width, height) {
    const dimensions = await page.locator(selector).evaluate(async (image) => {
      await image.decode();
      return [image.width, image.height].every((value) => value > 0)
        ? [image.naturalWidth, image.naturalHeight]
        : null;
    });
    assert.deepEqual(dimensions, [width, height]);
  }
  const whaleImage = 'img[src="/images/aether-whale.webp"]';
  await assertFishingArtwork(whaleImage, 1672, 941);
  // A saved receipt may still refer to the former placeholder.
  applicationDatabase.exec(`
    UPDATE fishing_state
    SET latest_receipt = json_set(latest_receipt, '$.outcome.image', '/images/legendary-fish.webp')
    WHERE user_id = 1
  `);
  await page.reload();
  await assertFishingArtwork(whaleImage, 1672, 941);
  await scan("driftwater-peaceful");
  await driftwaterScreenshot("peaceful-320");
  await page.getByRole("link", { name: "View Journal entry" }).click();
  await page.getByRole("heading", { name: "Aether Whale" }).waitFor();
  await assertFishingArtwork(whaleImage, 1672, 941);
  assert.equal(
    await page.getByText(/Further observations may reveal/).count(),
    0,
  );
  assert.match(
    await page.locator("main").innerText(),
    /recorded bait is unavailable or exhausted/,
  );
  await page.goBack();
  await page.getByRole("button", { name: "Switch to unbaited" }).click();
  await castLine.waitFor();

  for (const [habitat, width, height] of [
    ["nexaris-spring", 1280, 720],
    ["kinetic-reservoir", 1280, 720],
    ["desolate-strait", 1280, 720],
    ["spectral-sea", 1672, 941],
  ]) {
    const selection = page.getByLabel("Habitat", { exact: true });
    const change = page.getByRole("button", { name: "Change habitat" });
    assert.equal(await change.isDisabled(), true);
    const active = await selection.inputValue();
    if (active !== habitat) {
      await selection.selectOption(habitat);
      assert.equal(await change.isEnabled(), true);
      await selection.selectOption(active);
      assert.equal(await change.isDisabled(), true);
      await selection.selectOption(habitat);
      await change.click();
      await page.waitForLoadState();
      assert.equal(await change.isDisabled(), true);
    }
    await assertFishingArtwork(
      `.driftwater-location img[src="/images/${habitat}.webp"]`,
      width,
      height,
    );
  }
  // Native casts compare payload sizes. The optional playtest reuses the same draw rules.
  return { fishingUrl, state, fishWithDraws, enhancedBytes, outcomeDraw };
}

export async function checkNativeFishing(
  nativePage,
  { fishingUrl, state, fishWithDraws, enhancedBytes },
) {
  await nativePage.goto(fishingUrl);
  const nativeBefore = state().revision;
  const [nativeFishing] = await fishWithDraws([0.99], () =>
    Promise.all([
      nativePage.waitForResponse(
        (response) =>
          response.url().startsWith(fishingUrl + "?feedback=committed") &&
          response.request().resourceType() === "document",
      ),
      nativePage.getByRole("button", { name: "Cast line" }).click(),
    ]),
  );
  assert.ok(enhancedBytes < (await nativeFishing.body()).length);
  assert.equal(state().revision, nativeBefore + 1);
  await nativePage.reload();
  await nativePage
    .getByRole("heading", { name: "Nothing bit this time." })
    .waitFor();
  assert.equal(state().revision, nativeBefore + 1);

  const nativeDisclosure = nativePage.locator("#fishing-setup");
  const nativeSummary = nativeDisclosure.locator(":scope > summary");
  await nativeSummary.focus();
  await nativePage.keyboard.press("Enter");
  assert.equal(await nativeDisclosure.getAttribute("open"), "");
  await nativePage.keyboard.press("Space");
  assert.equal(await nativeDisclosure.getAttribute("open"), null);
  const nativeHabitat = nativePage.getByLabel("Habitat", { exact: true });
  await nativeHabitat.selectOption("nexaris-spring");
  await nativePage.getByRole("button", { name: "Change habitat" }).click();
  await nativePage.getByRole("heading", { name: "Nexaris Spring" }).waitFor();
  await fishWithDraws([0, 0.99], async () => {
    await nativePage.getByRole("button", { name: "Cast line" }).click();
    await nativePage.getByRole("heading", { name: "Caught Murkfin" }).waitFor();
  });
  const nativeAfter = state();
  await nativePage.getByRole("button", { name: "Dismiss result" }).click();
  await nativePage.getByRole("heading", { name: "Ready to fish" }).waitFor();
  assert.deepEqual(state(), nativeAfter);
}

export async function checkFishingBaseline(
  { browser, base, applicationDatabase, form },
  { fishWithDraws, outcomeDraw },
) {
  const { runFishingBaselineJourney } =
    await import("../../playtests/fishing-browser.mjs");
  await runFishingBaselineJourney({
    browser,
    base,
    database: applicationDatabase,
    signup: form,
    fishWithDraws,
    outcomeDraw,
    output: process.env.DREVAN_F28A_BROWSER_OUTPUT,
  });
}
