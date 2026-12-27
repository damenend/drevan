import { withCastRandom } from "./fixtures/fishing-draws.mjs";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import axe from "axe-core";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { chromium } from "playwright-core";
import {
  buildAccessibilityReport,
  publishAccessibilityReport,
} from "./accessibility-report.ts";

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, "..");
const directory = mkdtempSync(path.join(tmpdir(), "drevan-accessibility-"));
const htmlDirectory = process.env.DREVAN_A11Y_HTML_DIR
  ? path.resolve(process.env.DREVAN_A11Y_HTML_DIR)
  : null;
const reportPath = process.env.DREVAN_A11Y_REPORT
  ? path.resolve(process.env.DREVAN_A11Y_REPORT)
  : undefined;
const summaryPath = process.env.GITHUB_STEP_SUMMARY
  ? path.resolve(process.env.GITHUB_STEP_SUMMARY)
  : undefined;
const scans = [];
const violations = [];
let journeysComplete = false;
let server;
let browser;
let applicationDatabase;

function publishReport(complete) {
  publishAccessibilityReport(
    buildAccessibilityReport(scans, violations, complete),
    reportPath,
    summaryPath,
  );
}

try {
  // Remove the previous report so an interrupted run cannot leave stale results.
  if (reportPath) rmSync(reportPath, { force: true });
  mkdirSync(path.join(directory, "data"));
  if (htmlDirectory) mkdirSync(htmlDirectory, { recursive: true });
  process.chdir(directory);
  process.env.NODE_ENV = "test";
  process.env.HOST = "127.0.0.1";
  process.env.PORT = "3000";
  process.env.SESSION_SECRET = "disposable-accessibility-test";
  process.env.DATABASE_URL = path.join(directory, "data/game.sqlite");
  process.env.SESSION_DB_PATH = "";
  const database = new Database("data/game.sqlite");
  try {
    migrate(drizzle(database), {
      migrationsFolder: path.join(root, "drizzle"),
    });
  } finally {
    database.close();
  }
  // Seed the disposable database with the same catalog used by players.
  require("../src/db/seed.ts");
  applicationDatabase = require("../src/db/index.ts").db.$client;
  const { app } = require("../src/app.ts");
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch({
    executablePath: process.env.DREVAN_CHROMIUM,
  });
  console.log(`Chromium ${browser.version()}, axe-core ${axe.version}`);

  const context = await browser.newContext({
    viewport: { width: 320, height: 768 },
  });
  // Keep the test independent of external font requests.
  await context.route("https://fonts.googleapis.com/**", (route) =>
    route.abort(),
  );
  await context.addInitScript({ content: axe.source });
  const page = await context.newPage();
  let documentResponse;
  page.on("response", (response) => {
    if (
      response.request().resourceType() === "document" &&
      !response.headers().location
    ) {
      documentResponse = response;
    }
  });

  /** Scans the current page or the given route and optionally saves the raw response HTML. */
  async function scan(name, route, expectedStatus = 200) {
    if (route) await page.goto(base + route);
    await page.waitForLoadState();
    assert.equal(documentResponse.status(), expectedStatus, name);
    const { incomplete, forcedColors, ...result } = await page.evaluate(
      async () => {
        const results = await window.axe.run({
          elementRef: true,
          runOnly: {
            type: "tag",
            values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
          },
        });
        return {
          violations: results.violations.map(({ id, nodes }) => ({
            id,
            targets: nodes.map(({ target }) => target),
            summaries: nodes.map(
              ({ failureSummary, any, all, none }) =>
                failureSummary?.trim() ||
                [...any, ...all, ...none]
                  .map(({ message }) => message)
                  .filter(Boolean)
                  .join("\n") ||
                "Axe did not provide a failure explanation.",
            ),
          })),
          incomplete: results.incomplete.map(({ id, nodes, error, help }) => ({
            id,
            help,
            error: error?.message,
            nodes: nodes.map(
              ({ target, failureSummary, any, all, none, element }) => {
                let control;
                // Use component state from the node itself. Unknown and nested controls keep their selector paths.
                if (
                  element?.matches(
                    ".item-requirement--met > span[aria-hidden='true']",
                  )
                ) {
                  control = "Equipment requirement mark (met)";
                } else if (
                  element?.matches(
                    ".item-requirement--unmet > span[aria-hidden='true']",
                  )
                ) {
                  control = "Equipment requirement mark (unmet)";
                } else if (
                  element?.matches(
                    ".item-category-nav__form select[name='category']",
                  )
                ) {
                  const state = element.matches(":disabled")
                    ? "disabled"
                    : element.matches(":focus")
                      ? "focused"
                      : "enabled";
                  control = `Item category select (${state})`;
                }
                return {
                  target,
                  failureSummary,
                  messages: [...any, ...all, ...none].map(
                    ({ message }) => message,
                  ),
                  control,
                };
              },
            ),
          })),
          forcedColors: matchMedia("(forced-colors: active)").matches,
          width: document.documentElement.scrollWidth,
        };
      },
    );
    const viewport = page.viewportSize();
    scans.push({ name, viewport, forcedColors, incomplete });
    if (result.violations.length) violations.push({ name, ...result });
    assert.ok(result.width <= viewport.width, `${name} overflows the page`);
    if (htmlDirectory) {
      writeFileSync(
        path.join(htmlDirectory, `${name}.html`),
        await documentResponse.text(),
      );
    }
  }

  async function assertRuinsIcon(scope, name) {
    const icon = scope.locator(`img[src="/images/${name}.webp"]`).first();
    await icon.waitFor();
    assert.equal(await icon.getAttribute("alt"), "", name);
    assert.equal(
      await icon.evaluate((image) =>
        image.decode().then(() => image.naturalWidth),
      ),
      256,
      name,
    );
  }

  const ruinsScreenshotDir = process.env.DREVAN_RUINS_SCREENSHOTS;
  if (ruinsScreenshotDir) mkdirSync(ruinsScreenshotDir, { recursive: true });
  async function captureRuins(name) {
    if (ruinsScreenshotDir) {
      await page.screenshot({
        path: path.join(ruinsScreenshotDir, `${name}.png`),
        fullPage: true,
      });
    }
  }

  async function captureRuinsLayouts(name, widths = [320, 640, 1280]) {
    if (!ruinsScreenshotDir) return;
    const originalViewport = page.viewportSize();
    for (const width of widths) {
      await page.setViewportSize({ width, height: 768 });
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      if (
        width === 1280 &&
        ["mining", "boss", "stairs", "mining-four-potions"].includes(name)
      ) {
        await page.screenshot({
          path: path.join(ruinsScreenshotDir, `${name}-1280x768.png`),
        });
      }
      if (name === "boss" || name === "stairs") continue;
      await page.screenshot({
        path: path.join(ruinsScreenshotDir, `${name}-${width}.png`),
        fullPage: true,
      });
    }
    await page.setViewportSize(originalViewport);
  }

  async function assertDesktopRuinsAction(name) {
    const originalViewport = page.viewportSize();
    await page.setViewportSize({ width: 1280, height: 768 });
    await page.evaluate(() => window.scrollTo(0, 0));
    const action = page.getByRole("button", { name, exact: true });
    const bounds = await action.boundingBox();
    assert.ok(await action.isEnabled());
    assert.ok(
      bounds.y >= 0 && bounds.y + bounds.height <= 768,
      `${name} should be visible from the top of the desktop fixture`,
    );
    if (ruinsScreenshotDir) {
      console.log(`${name} at 1280 × 768: y=${Math.round(bounds.y)}`);
    }
    await page.setViewportSize(originalViewport);
  }

  async function chooseCategory(scope, label) {
    const selector = scope.getByRole("combobox", { name: "Category" });
    if (await selector.isVisible()) {
      assert.equal(await scope.getByRole("link").count(), 0);
      await selector.selectOption({ label });
      const apply = scope.getByRole("button", { name: "Apply category" });
      await apply.press("Enter");
      assert.equal(await selector.locator("option:checked").innerText(), label);
    } else {
      const link = scope.getByRole("link", { name: label, exact: true });
      await link.press("Enter");
      assert.equal(await link.getAttribute("aria-current"), "page");
    }
  }

  await scan("login", "/");
  await page
    .getByText("The old world is gone. The unknown awaits.", { exact: true })
    .waitFor();
  await page.keyboard.press("Tab");
  assert.equal(
    await page.locator(":focus").innerText(),
    "Skip to main content",
  );
  await page.keyboard.press("Enter");
  assert.equal(await page.locator(":focus").getAttribute("id"), "main-content");

  await scan("guest-not-found", "/missing-page", 404);
  assert.equal(
    await page.locator(":focus").innerText(),
    "404 · Page not found",
  );
  assert.equal(
    await page
      .getByRole("link", { name: "Return to the homepage" })
      .getAttribute("href"),
    "/",
  );

  await scan("signup", "/?view=register");
  const female = page.getByRole("radio", { name: "Female" });
  await page.getByRole("radio", { name: "Male", exact: true }).focus();
  await page.keyboard.press("ArrowRight");
  assert.equal(await female.isChecked(), true);

  const form = {
    name: "Audit player",
    email: "audit@example.test",
    password: "disposable test password",
    passwordConfirmation: "disposable test password",
    avatarModel: "female",
  };
  const guest = await context.newPage();
  await guest.goto(base + "/?view=register");
  await guest.getByLabel("Player name").fill(form.name);
  await guest.getByLabel("Email").fill(form.email);
  await guest.getByLabel("Password", { exact: true }).fill(form.password);
  const confirmation = guest.getByLabel("Confirm password");
  await confirmation.fill("mismatch");
  await guest.getByRole("button", { name: "Create account" }).click();
  assert.equal(await confirmation.getAttribute("aria-invalid"), "true");
  assert.equal(
    await guest.locator(":focus").getAttribute("id"),
    "signup-passwordConfirmation",
  );
  await guest.close();

  await page.getByLabel("Player name").fill(form.name);
  await page.getByLabel("Email").fill(form.email);
  await page.getByLabel("Password", { exact: true }).fill(form.password);
  await page.getByLabel("Confirm password").fill(form.password);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("**/game");
  await page.getByRole("button", { name: "Log out" }).click();
  await page.waitForURL(base + "/");
  await page.getByLabel("Email").fill(form.email);
  await page.getByLabel("Password", { exact: true }).fill("wrong password");
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL("**/login");
  await scan("login-error", undefined, 401);
  assert.equal(
    await page.locator(":focus").innerText(),
    "Error. Invalid email or password.",
  );
  assert.equal(await page.getByLabel("Email").inputValue(), form.email);
  await page.getByLabel("Password", { exact: true }).fill(form.password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL("**/game");
  const signup = await context.request.post(base + "/signup", {
    headers: { origin: base },
    form: { ...form, email: "duplicate@example.test" },
  });
  assert.equal(signup.status(), 409);
  for (const [name, route] of Object.entries({
    quarters: "/game",
    inventory: "/game?category=consumables",
    nexaris: "/game/nexaris",
    dominion: "/game/arena",
    sanctum: "/game/hospital",
    emporium: "/game/store",
    reliquary: "/game/reliquary",
    registry: "/game/users",
    profile: "/game/users/1",
    driftwater: "/game/fishing",
    ruins: "/game/ruins",
  })) {
    await scan(name, route);
  }
  await page.goto(base + "/game/nexaris");
  const siteNavigation = page.getByRole("navigation", {
    name: "Main navigation",
  });
  const destinations = page.getByRole("navigation", {
    name: "Nexaris destinations",
  });
  assert.equal(await page.locator(".site-tagline").count(), 0);
  assert.equal(
    await siteNavigation
      .getByRole("link", { name: "Nexaris" })
      .getAttribute("aria-current"),
    "page",
  );
  assert.deepEqual(
    await destinations.getByRole("heading", { level: 2 }).allTextContents(),
    ["Adventure & training", "Character & supplies", "World & community"],
  );
  assert.equal(await destinations.getByRole("list").count(), 3);
  assert.equal(await destinations.getByRole("link").count(), 9);
  await destinations.getByRole("link", { name: "Dominion" }).focus();
  await page.keyboard.press("Enter");
  await page.waitForURL("**/game/arena");
  await page.goBack();
  assert.equal(await destinations.getByRole("link").count(), 9);

  const nativeQuarters = await browser.newContext({
    storageState: await context.storageState(),
    javaScriptEnabled: false,
    viewport: { width: 320, height: 568 },
  });
  try {
    const nativePage = await nativeQuarters.newPage();
    await nativePage.goto(base + "/game#equipped");
    await nativePage.getByRole("link", { name: "Manage equipment" }).click();
    const sections = nativePage.getByRole("navigation", {
      name: "Quarters sections",
    });
    assert.equal(
      await sections
        .getByRole("link", { name: "Equipment" })
        .getAttribute("aria-current"),
      "page",
    );
    await sections.getByRole("link", { name: "Inventory" }).click();
    await nativePage.waitForURL("**/game?view=inventory");
    await nativePage.goBack();
    await nativePage.waitForURL("**/game?view=equipment");
    await nativePage.goForward();
    await nativePage.waitForURL("**/game?view=inventory");
    await nativePage.getByRole("button", { name: "Use Lesser Potion" }).click();
    await nativePage.waitForURL(/view=inventory.*#inventory-result/);
    assert.equal(
      await sections
        .getByRole("link", { name: "Inventory" })
        .getAttribute("aria-current"),
      "page",
    );
  } finally {
    await nativeQuarters.close();
  }
  await page.goto(base + "/game/reliquary");
  const chapters = page.getByRole("navigation", { name: "Reliquary sections" });
  await chapters
    .getByRole("link", { name: "Locations", exact: true })
    .press("Enter");
  await page.waitForURL("**/game/reliquary#locations-heading");
  assert.equal(
    await page.locator(":focus").getAttribute("id"),
    "locations-heading",
  );
  const locations = page.getByRole("article", { name: "Locations" });
  const illustrations = locations.getByRole("img");
  assert.equal(await illustrations.count(), 3);
  for (const image of await illustrations.all()) {
    await image.scrollIntoViewIfNeeded();
    assert.ok(
      await image.evaluate(async (img) => {
        await img.decode();
        return (
          img.loading === "lazy" &&
          img.naturalWidth === Number(img.getAttribute("width")) &&
          img.naturalHeight === Number(img.getAttribute("height")) &&
          img.getBoundingClientRect().right <= innerWidth
        );
      }),
    );
  }
  await locations
    .getByRole("link", { name: "Back to The Reliquary" })
    .press("Enter");
  await page.waitForURL("**/game/reliquary#reliquary-heading");
  assert.equal(
    await page.locator(":focus").getAttribute("id"),
    "reliquary-heading",
  );
  const absolute = chapters.getByRole("link", { name: "The Absolute" });
  await absolute.press("Enter");
  await page.waitForURL("**/game/reliquary#absolute-heading");
  assert.equal(
    await page.locator(":focus").getAttribute("id"),
    "absolute-heading",
  );
  await page.goto(base + "/game?view=aptitudes#aptitudes");
  const aptitudes = page.getByRole("region", { name: "Aptitudes" });
  await aptitudes.getByText(/Aptitudes unlock at level 2/).waitFor();
  assert.equal(await aptitudes.getByRole("spinbutton").count(), 0);

  applicationDatabase.exec("UPDATE users SET exp = 60 WHERE id = 1");
  await scan(
    "aptitudes-unlocked",
    "/game?view=aptitudes&fixture=aptitudes#aptitudes",
  );
  const reviewAllocation = aptitudes.getByRole("button", {
    name: "Review allocation",
  });
  await reviewAllocation.focus();
  await page.keyboard.press("Enter");
  await page.waitForURL(/aptitude=empty/);
  assert.equal(
    await page.locator(":focus").innerText(),
    "Warning. Add at least one point to review an allocation.",
  );

  const luckPoints = aptitudes.getByRole("spinbutton", {
    name: "Points to add to Luck",
  });
  await luckPoints.focus();
  assert.equal(
    await luckPoints.getAttribute("aria-describedby"),
    "aptitude-luck-effect aptitude-luck-total",
  );
  assert.match(
    await aptitudes.locator("#aptitude-luck-effect").innerText(),
    /more weight/,
  );
  assert.match(
    await aptitudes.locator("#aptitude-luck-total").innerText(),
    /0% Rare Find/,
  );
  await page.keyboard.press("ArrowUp");
  assert.equal(await luckPoints.inputValue(), "1");
  await reviewAllocation.focus();
  await page.keyboard.press("Enter");
  await page.waitForURL("**/game/aptitudes/review");
  assert.equal(
    await page.locator(":focus").innerText(),
    "Review aptitude allocation",
  );
  await aptitudes
    .getByText(
      /New total after confirmation · Invested rank 1 · 12\.5% Rare Find/,
    )
    .waitFor();
  await scan("aptitudes-allocation-review");
  await aptitudes.getByRole("button", { name: "Confirm allocation" }).focus();
  await page.keyboard.press("Enter");
  await page.waitForURL(/aptitude=allocated/);
  assert.equal(
    await page.locator(":focus").innerText(),
    "Success. Aptitude Points invested.",
  );

  await scan("aptitudes-invested");
  await page.emulateMedia({ forcedColors: "active" });
  // As in the equipment test, check system colors directly in this mode.
  const forcedText = await aptitudes
    .getByText(/Invested rank 1 of 40/)
    .evaluate((rank) => {
      const reference = document.createElement("span");
      reference.style.color = "CanvasText";
      document.body.append(reference);
      const matches =
        getComputedStyle(rank).color === getComputedStyle(reference).color;
      reference.remove();
      return matches;
    });
  assert.equal(forcedText, true);
  await aptitudes.getByRole("button", { name: "Review free reset" }).focus();
  await page.keyboard.press("Enter");
  await page.waitForURL("**/game/aptitudes/review");
  assert.equal(
    await page.locator(":focus").innerText(),
    "Review aptitude reset",
  );
  await page.emulateMedia({ forcedColors: "none" });
  await scan("aptitudes-reset-review");
  await aptitudes.getByRole("button", { name: "Confirm reset" }).focus();
  await page.keyboard.press("Enter");
  await page.waitForURL(/aptitude=reset/);
  assert.equal(
    await page.locator(":focus").innerText(),
    "Success. Aptitudes reset. Your points are available again.",
  );
  await page.emulateMedia({ forcedColors: "none" });
  applicationDatabase.exec("UPDATE users SET exp = 0 WHERE id = 1");

  await scan("profile-missing", "/game/users/999", 404);
  assert.equal(
    await page.locator(":focus").innerText(),
    "404 · Player not found",
  );
  assert.equal(
    await page
      .getByRole("link", { name: "Back to The Registry" })
      .getAttribute("href"),
    "/game/users",
  );
  await scan("quarters-not-found", "/missing-page", 404);
  assert.equal(
    await page
      .getByRole("link", { name: "Return to The Quarters" })
      .getAttribute("href"),
    "/game",
  );
  await scan("nexaris-feedback", "/game/nexaris?message=Expedition+feedback");
  assert.equal(
    await page.locator(":focus").innerText(),
    "Information. Expedition feedback",
  );
  await page.setViewportSize({ width: 1280, height: 800 });
  await scan("nexaris-desktop", "/game/nexaris");
  await scan("driftwater-desktop", "/game/fishing");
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
  await page.goto(base + "/game/store?view=sell");
  const sell = page.getByRole("button", { name: "Review sale", exact: true });
  const saleEntry = page
    .getByRole("list", { name: "Sell items" })
    .getByRole("listitem")
    .filter({
      has: page.getByText("Sword +1", { exact: true }),
    })
    .filter({ has: page.getByRole("spinbutton") });
  await saleEntry.getByText("10 gold", { exact: true }).waitFor();
  await saleEntry
    .getByText("Owned: 1 · Available: 1", { exact: true })
    .waitFor();
  const sellQuantity = saleEntry.getByRole("spinbutton", {
    name: "Quantity of Sword +1 to sell",
  });
  await sellQuantity.fill("2");
  assert.equal(
    await page.locator("#sell-form button[type=submit]").isDisabled(),
    true,
  );
  await sellQuantity.clear();
  assert.equal(
    await page.locator("#sell-form button[type=submit]").isDisabled(),
    true,
  );
  await sellQuantity.fill("1");
  assert.equal(await sell.isEnabled(), true);
  await sellQuantity.clear();
  assert.equal(
    await page.locator("#sell-form button[type=submit]").isDisabled(),
    true,
  );
  await sellQuantity.fill("1");
  await sell.focus();
  await page.keyboard.press("Enter");
  await page.setViewportSize({ width: 320, height: 768 });
  async function manualScan(stage, title) {
    await page.getByRole("heading", { name: title, exact: true }).waitFor();
    assert.equal(await page.locator(":focus").innerText(), title);
    for (const enlarged of [false, true]) {
      const style = enlarged
        ? await page.addStyleTag({ content: "html{font-size:200%}" })
        : null;
      await scan("manual-sale-" + stage + (enlarged ? "-enlarged" : ""));
      for (const target of await page
        .locator(".bulk-sale :is(button,a,input[type=number])")
        .all()) {
        const box = await target.boundingBox();
        assert.ok(box.width >= 24 && box.height >= 24, JSON.stringify(box));
      }
      await style?.evaluate((element) => element.remove());
    }
  }
  await manualScan("review", "Review sale");
  for (const label of ["Confirm sale", "Edit selection", "Cancel sale"]) {
    await page.keyboard.press("Tab");
    assert.equal(await page.locator(":focus").innerText(), label);
  }
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Enter");
  await manualScan("edit", "Edit selection");
  await page.keyboard.press("Tab");
  assert.equal(await page.locator(":focus").inputValue(), "1");
  await page.keyboard.press("Tab");
  assert.equal(await page.locator(":focus").innerText(), "Review sale");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Confirm sale" }).waitFor();
  const goldBefore = applicationDatabase
    .prepare("SELECT gold FROM users WHERE id=1")
    .pluck()
    .get();
  const setBalance = applicationDatabase.prepare(
    "UPDATE users SET gold=? WHERE id=1",
  );
  setBalance.run(Number.MAX_SAFE_INTEGER);
  await page.getByRole("button", { name: "Confirm sale" }).press("Enter");
  await manualScan("refusal", "Manual sale");
  await page.getByText(/supported gold limit/).waitFor();
  setBalance.run(goldBefore);
  await page.keyboard.press("Tab");
  assert.equal(await page.locator(":focus").innerText(), "Edit selection");
  await page.keyboard.press("Enter");
  await sell.press("Enter");
  await page.getByRole("button", { name: "Confirm sale" }).press("Enter");
  await manualScan("receipt", "Manual sale receipt");
  await page.keyboard.press("Tab");
  assert.equal(
    await page.locator(":focus").innerText(),
    "Return to Sell items",
  );
  await page.getByText("Sale complete.", { exact: true }).waitFor();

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

  const { db: gameDatabase } = require("../src/db/index.ts");
  const {
    loadProductionFishingCatalog,
  } = require("../src/services/fishing/catalog.ts");
  const {
    getFishingCastProbabilities,
  } = require("../src/services/fishing/ecology.ts");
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

  // These stats guarantee a training win in one attack regardless of initiative.
  applicationDatabase.exec(
    "UPDATE users SET exp = 4996530, hp = 319 WHERE id = 1",
  );
  await page.goto(base + "/game/arena");
  await page.getByRole("button", { name: "Fight training dummy" }).click();
  await page.waitForURL("**/game/training");
  await scan("training-result");
  const enemyPortrait = page.locator(".battle-encounter img");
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
  const battleDisclosure = page.locator(".battle-details > summary");
  await battleDisclosure.focus();
  await page.keyboard.press("Space");
  const battleLedger = page.getByRole("table", { name: "Combat actions" });
  assert.deepEqual(
    await battleLedger.getByRole("columnheader").allTextContents(),
    ["#Action number", "Attacker", "Target", "Damage", "Modifiers"],
  );
  // Force local overflow even when this short battle fits at 320 CSS pixels.
  const ledgerWrapper = page.locator('[data-scroll-label="Combat actions"]');
  await ledgerWrapper.evaluate((wrapper) => {
    wrapper.style.inlineSize = "160px";
  });
  const scrollableLedger = page.getByRole("region", { name: "Combat actions" });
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

  const enhancedCapacity = "12 HP capacity (10 base + 2 bonus)";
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

  applicationDatabase.exec("UPDATE users SET exp = 209 WHERE id = 1");
  await scan("conclave-locked", "/game/conclave");
  await page.getByText(/Class selection opens at level 3/).waitFor();
  assert.equal(await page.getByRole("radio").count(), 0);
  applicationDatabase.exec("UPDATE users SET exp = 210 WHERE id = 1");
  await page.goto(base + "/game");
  await page
    .getByRole("link", { name: "Choose a class at The Conclave" })
    .click();
  await scan("conclave");
  const ranger = page.getByRole("radio", { name: "Ranger", exact: true });
  await ranger.focus();
  const rangerDescription = await ranger.getAttribute("aria-describedby");
  assert.match(rangerDescription, /ranger-passive/);
  assert.match(
    await page.locator("#ranger-passive").innerText(),
    /Ignores 25% of the target/,
  );
  await page.keyboard.press("Space");
  assert.ok(await ranger.isChecked());
  await page.getByRole("button", { name: "Choose class" }).focus();
  await page.keyboard.press("Enter");
  await page.waitForURL("**/game/conclave?update=true");
  await scan("conclave-selected");
  await scan("profile-with-passive", "/game/users/1");
  await page.getByText(/Piercing Shot/).waitFor();

  await scan("ranger-weapon-stock", "/game/store?category=weapon&eligible=1");
  const patrolBow = page.getByRole("listitem").filter({
    has: page.getByText("Patrol Longbow", { exact: true }),
  });
  await patrolBow.getByText("Uncommon", { exact: true }).waitFor();
  await patrolBow.getByText("55 gold", { exact: true }).waitFor();
  assert.equal(
    await patrolBow.locator("img").getAttribute("src"),
    "/images/rusted-sword.webp",
  );
  await patrolBow.locator("summary").click();
  await scan("expanded-weapon-comparison");
  assert.match(await patrolBow.ariaSnapshot(), /Ranger — requirement met/);
  assert.equal(
    await page.getByText("Bulwark Hammer", { exact: true }).count(),
    0,
  );

  const nativeContext = await browser.newContext({
    storageState: await context.storageState(),
    javaScriptEnabled: false,
  });
  const nativePage = await nativeContext.newPage();
  await nativePage.goto(base + "/?view=register");
  await nativePage.getByLabel("Player name").fill(form.name);
  await nativePage.getByLabel("Email").fill(form.email);
  await nativePage.getByLabel("Password", { exact: true }).fill(form.password);
  await nativePage.getByLabel("Confirm password").fill("mismatch");
  const [nativeSignup] = await Promise.all([
    nativePage.waitForResponse(
      (response) =>
        response.url() === base + "/signup" &&
        response.request().method() === "POST",
    ),
    nativePage.getByRole("button", { name: "Create account" }).click(),
  ]);
  assert.equal(nativeSignup.status(), 400);
  assert.equal(await nativePage.getByLabel("Email").inputValue(), form.email);
  assert.equal(
    await nativePage.getByLabel("Password", { exact: true }).inputValue(),
    "",
  );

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
  applicationDatabase.exec("UPDATE users SET gold = 100 WHERE id = 1");
  await scan("fishing-gear-stock", "/game/store?category=fishing-gear");
  for (const [type, count] of [
    ["rod", 5],
    ["hook", 4],
  ]) {
    const icons = page.locator(`img[src="/images/fishing-${type}.webp"]`);
    assert.equal(await icons.count(), count);
    await icons.evaluateAll((images) =>
      Promise.all(images.map((image) => image.decode())),
    );
  }
  await scan("fish-stock", "/game/store?category=fish");
  for (const fish of ["Murkfin", "Glassscale", "Bog Shrimp", "Frost Goby"]) {
    await page.getByLabel(`Quantity of ${fish}`).waitFor();
  }
  assert.equal(await page.getByLabel("Quantity of Astral Koi").count(), 0);
  assert.equal(await page.locator(".item-rarity--common").count(), 3);
  assert.equal(
    await page.locator(".item-rarity--uncommon").innerText(),
    "Uncommon",
  );
  await scan("fishing-bait-stock", "/game/store?category=fishing-bait");
  assert.equal(await page.getByLabel("Quantity of Murkfin").count(), 0);
  await nativePage.goto(base + "/game/store?category=fishing-gear");
  assert.equal(
    await nativePage.getByLabel("Quantity of Simple Fishing Rod").count(),
    0,
  );
  await nativePage.getByLabel("Quantity of Barbed Hook").fill("1");
  await nativePage
    .getByRole("button", { name: "Review purchase", exact: true })
    .click();
  await nativePage.getByRole("button", { name: "Confirm purchase" }).click();
  await nativePage.getByText("Purchase complete.", { exact: true }).waitFor();
  await nativePage.goto(fishingUrl);
  await nativePage.locator("#fishing-setup > summary").click();
  await nativePage
    .getByLabel("Rod", { exact: true })
    .selectOption({ label: "Simple Fishing Rod" });
  await nativePage
    .getByLabel("Hook", { exact: true })
    .selectOption({ label: "Barbed Hook" });
  await nativePage.getByRole("button", { name: "Save setup" }).click();
  await nativePage.getByText("Fishing setup saved.", { exact: true }).waitFor();
  await nativePage.goto(base + "/game/store?category=fishing-bait");
  await nativePage.getByLabel("Quantity of Hunter's Scent").fill("1");
  await nativePage
    .getByRole("button", { name: "Review purchase", exact: true })
    .click();
  await nativePage.getByRole("button", { name: "Confirm purchase" }).click();
  await nativePage.getByText("Purchase complete.", { exact: true }).waitFor();
  await nativePage.goto(fishingUrl);
  await nativePage.locator("#fishing-setup > summary").click();
  await nativePage.getByText("Compare bait options", { exact: true }).click();
  assert.match(
    await nativePage.locator("#driftwater-bait-effects").innerText(),
    /Increases hostile attraction and raises the creature’s Attack Power/,
  );
  await scan(
    "fishing-setup-owned",
    "/game/fishing?feedback=selected#driftwater-feedback",
  );
  assert.equal(
    await page.locator(":focus").getAttribute("id"),
    "driftwater-feedback",
  );
  await scan(
    "reserved-fishing-gear",
    "/game/store?view=sell&category=fishing-gear",
  );
  await page
    .getByText(
      /No items match these filters|You have nothing available to sell here/,
    )
    .waitFor();
  assert.equal(
    await page.getByRole("button", { name: /^Review sale of all/ }).count(),
    0,
  );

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
  await nativeContext.close();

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
  const { getRuinsEncounter } = require("../src/services/ruins/encounters.ts");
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
  await page.setViewportSize({ width: 1280, height: 800 });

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

  applicationDatabase.exec(
    "DELETE FROM fishing_catch_observations; DELETE FROM fishing_observations;",
  );
  const journalPath = "/game/fishing-journal";
  await scan("journal-empty-mobile", journalPath);
  await page.getByText("Waterside rumors", { exact: true }).click();
  await page.getByText(/a handful of stars scatter/).waitFor();

  const habitatRegions = page.locator(".fishing-journal__habitats > section");
  assert.equal(
    await habitatRegions.locator(":scope > details[open]").count(),
    0,
  );
  const spring = page.getByRole("region", { name: "Nexaris Spring" });
  await spring.locator(":scope > details > summary").focus();
  await page.keyboard.press("Enter");
  await spring.getByText(/Show rarity hints/).click();
  assert.ok(
    await spring
      .locator(".fishing-journal__hints-list .item-rarity")
      .first()
      .isVisible(),
  );
  assert.doesNotMatch(
    await documentResponse.text(),
    /aether-whale|Aether Whale|enemy-placeholder\.webp/,
  );
  await scan("journal-undiscovered-entry", journalPath + "/aether-whale", 404);

  const journalXp = applicationDatabase
    .prepare("SELECT exp FROM users WHERE id = 1")
    .pluck();
  const beforeJournal = journalXp.get();
  const catchRecord = applicationDatabase.prepare(
    "INSERT INTO fishing_catch_observations VALUES (1, ?, ?, 'simple-fishing-rod', 'iron-hook', '', ?, '2026-12-15T17:00:00Z')",
  );
  catchRecord.run("murkfin", "nexaris-spring", 5);
  catchRecord.run("emerald-catfish", "nexaris-spring", 2);
  await page.setViewportSize({ width: 1280, height: 800 });
  await scan("journal-partial-desktop", journalPath);
  assert.match(
    await page
      .getByRole("region", { name: "Nexaris Spring" })
      .locator(".fishing-journal__hints-list .item-rarity")
      .allTextContents()
      .then((rarities) => rarities.join(", ")),
    /^Common, Uncommon, Rare/,
  );

  const spectralSection = page.getByRole("region", {
    name: "Spectral Sea",
    exact: true,
  });
  assert.doesNotMatch(
    await spectralSection.innerHTML(),
    /emerald-catfish|Emerald Catfish/,
  );
  if (htmlDirectory)
    await page.screenshot({
      path: path.join(htmlDirectory, "journal-desktop.png"),
      fullPage: true,
    });

  await page.setViewportSize({ width: 320, height: 768 });
  await scan("journal-partial-mobile");
  await page
    .locator("summary")
    .filter({ hasText: /^Filter species$/ })
    .click();
  await page
    .getByLabel("Classification", { exact: true })
    .selectOption("ordinary");
  await page.getByRole("button", { name: "Apply filters" }).focus();
  await page.keyboard.press("Enter");
  await page.waitForURL(/classification=ordinary/);
  await scan("journal-classification-filter");
  assert.equal(await page.locator(".fishing-journal__hints").count(), 0);
  await page.getByText("Filters: Ordinary.", { exact: false }).waitFor();
  assert.equal(
    await spring.locator(":scope > details").getAttribute("open"),
    "",
  );
  await page.getByRole("link", { name: "Clear filters" }).waitFor();
  await page.getByRole("link", { name: "Murkfin", exact: true }).focus();
  await page.keyboard.press("Enter");
  await page.waitForURL("**/fishing-journal/murkfin");
  await scan("journal-entry-mobile");
  await page.getByRole("heading", { name: "Targeting clues" }).waitFor();
  if (htmlDirectory)
    await page.screenshot({
      path: path.join(htmlDirectory, "journal-mobile.png"),
      fullPage: true,
    });
  assert.equal(journalXp.get(), beforeJournal);

  // Seed the remaining entries to exercise a full collection and all links.
  const {
    fishingHabitats,
    fishingCreatures,
  } = require("../src/db/fishing-content.ts");
  const byCreature = new Map(
    fishingCreatures.map((creature) => [creature.id, creature]),
  );
  const encounterRecord = applicationDatabase.prepare(
    "INSERT INTO fishing_observations (user_id, revision, creature_id, habitat_id, status, created_at, resolved_at, setup, encounter, reward) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
  );
  let fixtureRevision = 100;
  for (const habitat of fishingHabitats) {
    for (const { creatureId } of habitat.population) {
      if (
        habitat.id === "nexaris-spring" &&
        ["murkfin", "emerald-catfish"].includes(creatureId)
      )
        continue;
      const kind = byCreature.get(creatureId).kind;
      if (kind === "ordinary") {
        catchRecord.run(creatureId, habitat.id, 1);
        continue;
      }
      const timestamp = "2026-12-15T17:00:00Z";
      const setup = {
        habitatId: habitat.id,
        rodId: "simple-fishing-rod",
        hookId: "iron-hook",
        baitId: null,
      };
      encounterRecord.run(
        ++fixtureRevision,
        creatureId,
        habitat.id,
        kind === "peaceful" ? "sighted" : "released",
        timestamp,
        timestamp,
        JSON.stringify(setup),
        kind === "hostile" ? "{}" : null,
        JSON.stringify({ xp: 0, firstBonusXp: 0, gold: 0 }),
      );
    }
  }
  await scan("journal-empty-filter", journalPath + "?discovery=undiscovered");
  await page
    .getByText("No species match Undiscovered.", { exact: false })
    .waitFor();
  await page.getByRole("link", { name: "Clear filters" }).click();
  await scan("journal-full-mobile", journalPath);
  assert.equal(
    await page.locator("#journal-overall-value").innerText(),
    "24 of 24 (100%)",
  );
  assert.equal(await page.locator(".fishing-journal__hints").count(), 0);

  if (process.env.DREVAN_F28A_BROWSER_OUTPUT) {
    const { runFishingBaselineJourney } =
      await import("./playtests/fishing-browser.mjs");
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

  // Prepare a level-5 Ranger with a numbered sword, then trade through the real forms.
  const {
    getLevelStartXp,
  } = require("../src/services/character/progression.ts");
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

  await checkPurchaseCorrections(base, form);
  await checkBulkSales(base, form);
  await checkManualSales(base, form);
  await checkGearPreviews(base, form);
  journeysComplete = true;
  try {
    publishReport(true);
  } finally {
    assert.deepEqual(violations, []);
  }
  console.log(
    `${scans.length} accessibility scans and browser interaction checks passed.`,
  );
} catch (error) {
  if (!journeysComplete) {
    try {
      publishReport(false);
    } catch (reportError) {
      console.error(
        "Could not publish the partial accessibility report",
        reportError,
      );
    }
  }
  throw error;
} finally {
  await browser?.close();
  if (server?.listening) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
  applicationDatabase?.close();
  process.chdir(root);
  rmSync(directory, { recursive: true, force: true });
}

// Exercise the same Back path with and without the browser's draft.
async function checkPurchaseCorrections(base, form) {
  const account = await browser.newContext();
  const email = "editor@example.test";
  await account.request.post(base + "/signup", {
    headers: { origin: base },
    form: { ...form, name: "Editor", email },
  });
  const storageState = await account.storageState();
  await account.close();
  const id = applicationDatabase
    .prepare("SELECT id FROM users WHERE email=?")
    .pluck()
    .get(email);
  assert.ok(id);
  const itemId = (name) =>
    applicationDatabase
      .prepare("SELECT id FROM items WHERE name=?")
      .pluck()
      .get(name);
  const potion = itemId("Lesser Potion"),
    sword = itemId("Sword +1");
  const setGold = (value) =>
    applicationDatabase
      .prepare("UPDATE users SET gold=? WHERE id=?")
      .run(value, id);
  const state = () =>
    applicationDatabase
      .prepare(
        "SELECT gold,quantity,(SELECT count(*) FROM commerce_orders WHERE user_id=? AND status='completed') AS completed FROM users JOIN inventory ON users.id=user_id WHERE user_id=? AND item_id=?",
      )
      .get(id, id, potion);
  const store = base + "/game/store",
    potions = store + "?category=consumables";
  const quantity = (p) =>
    p.getByLabel("Quantity of Lesser Potion", { exact: true });
  async function click(p, name) {
    await p.getByRole("button", { name, exact: true }).click();
    await p.waitForLoadState();
  }
  function checkOrder(page, expected, total) {
    const order = new URL(page.url()).searchParams.get("order");
    const saved = applicationDatabase
      .prepare(
        "SELECT snapshot FROM commerce_orders WHERE user_id=? AND id=? AND status='pending'",
      )
      .pluck()
      .get(id, order);
    const data = JSON.parse(saved);
    assert.equal(data.total, total);
    assert.deepEqual(
      data.lines.map((line) => [line.itemId, line.quantity]),
      expected.sort(([a], [b]) => a - b),
    );
  }

  async function checkStaleActions(ctx, mode) {
    const orders = () =>
      applicationDatabase
        .prepare("SELECT id,status FROM commerce_orders WHERE user_id=?")
        .all(id);
    const initial = orders().length;
    setGold(125);
    applicationDatabase
      .prepare("UPDATE inventory SET quantity=3 WHERE user_id=? AND item_id=?")
      .run(id, potion);
    const before = state();
    const active = await ctx.newPage();
    await active.goto(potions);
    await quantity(active).fill("2");
    await click(active, "Review purchase");
    checkOrder(active, [[potion, 2]], 10);
    const original = active.url();
    const actions = ["Confirm purchase", "Cancel purchase", "Edit selection"];
    // Each submission needs a copy rendered before the edit cancels the order.
    const copies = await Promise.all(
      [...actions, ...actions].map(async (action) => {
        const page = await ctx.newPage();
        if (mode === "enhanced") {
          await page.goto(potions);
          await quantity(page).fill("4");
        }
        await page.goto(original);
        return { page, action };
      }),
    );
    await click(active, "Edit selection");
    assert.equal(await quantity(active).inputValue(), "2");
    await quantity(active).fill("3");
    await click(active, "Review purchase");
    checkOrder(active, [[potion, 3]], 15);
    const replacement = active.url();
    const retry = await ctx.newPage();
    await retry.goto(replacement);

    for (const phase of ["pending", "completed"]) {
      if (phase === "completed") {
        for (const page of [active, retry]) {
          await click(page, "Confirm purchase");
          assert.equal(page.url(), replacement);
          assert.match(
            await page.locator("#purchase-result").innerText(),
            /Purchase complete/,
          );
          assert.match(
            await page.locator('[aria-label="Purchase details"]').innerText(),
            /Paid: 15 gold/,
          );
        }
      }
      for (const { page, action } of copies.splice(0, actions.length)) {
        await click(page, action);
        for (const refresh of [false, true]) {
          if (refresh) await page.reload();
          assert.equal(page.url(), original);
          const result = page.locator("#purchase-result");
          assert.ok(await result.isVisible());
          assert.match(await result.innerText(), /This order is unavailable/);
          assert.doesNotMatch(
            await page.locator("body").innerText(),
            /Purchase complete|Confirm purchase/,
          );
          assert.equal(
            await page
              .locator(
                '[aria-label="Purchase details"], [data-purchase-editor], form[action^="/game/store/confirm"]',
              )
              .count(),
            0,
          );
          if (mode !== "native")
            assert.equal(
              await page.locator(":focus").getAttribute("id"),
              "purchase-result",
            );
          if (mode === "enhanced")
            assert.equal(await quantity(page).inputValue(), "4");
          const saved = orders();
          assert.equal(saved.length, initial + 2);
          const status = (url) =>
            saved.find(
              (row) => row.id === new URL(url).searchParams.get("order"),
            )?.status;
          assert.equal(status(original), "cancelled");
          assert.equal(status(replacement), phase);
          assert.deepEqual(
            state(),
            phase === "pending"
              ? before
              : { gold: 110, quantity: 6, completed: before.completed + 1 },
          );
        }
        await page.close();
      }
    }
    await retry.close();
    await active.close();
  }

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
              throw new Error("No storage");
            },
          }),
        );
      await checkStaleActions(ctx, mode);
      const a = await ctx.newPage(),
        b = await ctx.newPage();
      setGold(125);
      await a.goto(potions);
      await quantity(a).fill("3");
      setGold(0);
      const before = state();
      await click(a, "Review purchase");
      assert.match(
        await a.locator("#purchase-result").innerText(),
        /not have enough gold/,
      );
      if (mode !== "native")
        assert.equal(
          await a.locator(":focus").getAttribute("id"),
          "purchase-result",
        );
      assert.equal(await quantity(a).inputValue(), "3");
      assert.deepEqual(state(), before);
      setGold(125);
      await quantity(a).fill("1");
      await click(a, "Review purchase");
      checkOrder(a, [[potion, 1]], 5);
      assert.equal(state().gold, 125);
      await click(a, "Confirm purchase");
      assert.deepEqual(state(), {
        gold: 120,
        quantity: before.quantity + 1,
        completed: before.completed + 1,
      });

      for (const independent of [false, true]) {
        setGold(125);
        await a.goto(potions);
        await quantity(a).fill("2");
        await click(a, "Review purchase");
        const original = a.url();
        await b.goto(original);
        await a.goBack();
        await quantity(a).fill("3");
        assert.equal(
          await a
            .getByRole("button", { name: "Review separate purchase" })
            .count(),
          1,
        );
        if (independent) await click(a, "Review separate purchase");
        else {
          await a.getByRole("link", { name: /Review Lesser Potion/ }).click();
          await click(a, "Edit selection");
          assert.equal(await quantity(a).inputValue(), "2");
          await quantity(a).fill("3");
          await click(a, "Review purchase");
        }
        assert.equal(state().gold, 125);
        checkOrder(a, [[potion, 3]], 15);
        await click(a, "Confirm purchase");
        assert.equal(state().gold, 110);
        await click(b, "Confirm purchase");
        assert.equal(state().gold, independent ? 100 : 110);
        await b.reload();
        assert.equal(state().gold, independent ? 100 : 110);
      }

      if (mode !== "enhanced") continue;
      for (const unrelated of [false, true]) {
        const source = await ctx.newPage(),
          editor = await ctx.newPage();
        setGold(125);
        await source.goto(potions);
        await quantity(source).fill("2");
        if (unrelated) {
          await editor.goto(potions);
          await quantity(editor).fill("3");
        } else {
          await source.goto(store + "?category=weapon");
          await source
            .getByLabel("Quantity of Sword +1", { exact: true })
            .fill("1");
        }
        await click(source, "Review purchase");
        await editor.goto(source.url());
        await click(editor, "Edit selection");
        const editUrl = editor.url();
        assert.equal(await quantity(editor).inputValue(), "2");
        await click(editor, "Review purchase");
        checkOrder(
          editor,
          unrelated
            ? [[potion, 2]]
            : [
                [potion, 2],
                [sword, 1],
              ],
          unrelated ? 10 : 30,
        );
        await click(source, "Confirm purchase");
        assert.equal(state().gold, 125);
        if (!unrelated) {
          await click(editor, "Edit selection");
          await quantity(editor).fill("0");
          await editor.reload();
          assert.equal(await quantity(editor).inputValue(), "0");
          await click(editor, "Review purchase");
          checkOrder(editor, [[sword, 1]], 20);
        }
        await click(editor, "Confirm purchase");
        assert.equal(state().gold, unrelated ? 115 : 105);
        await editor.goto(editUrl);
        assert.equal(await editor.locator("[data-purchase-editor]").count(), 0);
        await editor.goto(potions);
        assert.equal(
          await quantity(editor).inputValue(),
          unrelated ? "3" : "0",
        );
        await source.close();
        await editor.close();
      }
    } finally {
      await ctx.close();
    }
  }
}

async function checkBulkSales(base, form) {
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

async function checkManualSales(base, form) {
  const user = await browser.newContext();
  const email = "manual@example.test";
  await user.request.post(base + "/signup", {
    headers: { origin: base },
    form: { ...form, email, name: "Manual" },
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

      const murk = page.getByLabel("Quantity of Murkfin to sell");
      const start = async (p) =>
        p.getByRole("button", { name: /^Review (separate )?sale$/ }).click();
      const submit = async (p, label) => button(p, label).click();
      if (mode === "enhanced") {
        await page.goto(shop + "?category=consumables");
        await potion.fill("2");
        await page.goto(weapons);
        await weapon.fill("1");
      }
      await page.goto(fish);
      await murk.fill("2");
      const stock = db.prepare(
        "UPDATE inventory SET quantity=? WHERE user_id=? AND item_id=(SELECT id FROM items WHERE name='Murkfin')",
      );
      stock.run(1, id);
      await start(page);
      const editor = page.locator("[data-manual-editor]");
      assert.equal(await editor.getByLabel(/Murkfin/).inputValue(), "2");
      await editor.getByLabel(/Murkfin/).fill("1");
      await start(page);
      const original = page.url();
      await submit(page, "Cancel sale");
      await page.getByText(/Sale cancelled/).waitFor();
      await page.getByRole("link", { name: "Edit selection" }).click();
      assert.equal(await editor.getByLabel(/Murkfin/).inputValue(), "1");
      await start(page);
      assert.notEqual(page.url(), original);
      const review = page.url();
      if (mode === "enhanced") {
        await page.goBack();
        await page.goto(fish);
        await button(page, "Review separate sale").waitFor();
        await page.locator(".pending-sale").first().click();
        assert.ok(
          page.url().includes(new URL(review).searchParams.get("order")),
        );
        const other = await ctx.newPage();
        await other.goto(weapons);
        const separate = other.getByLabel("Quantity of Sword +1 to sell");
        await separate.fill("2");
        await other.goto(review);
        await submit(other, "Edit selection");
        const edit = other.locator("[data-manual-editor]");
        assert.equal(await edit.getByLabel(/Sword/).inputValue(), "1");
        assert.equal(await edit.getByLabel(/Murkfin/).inputValue(), "1");
        await start(other);
        const replacement = other.url();
        assert.notEqual(replacement, review);
        for (const phase of ["pending", "completed"]) {
          if (phase === "completed") await submit(other, "Confirm sale");
          for (const action of ["confirm", "edit", "cancel"]) {
            const response = await ctx.request.post(
              shop + "/manual/" + action,
              {
                headers: { origin: base },
                form: { order: new URL(review).searchParams.get("order") },
              },
            );
            assert.equal(
              new URL(response.url()).searchParams.get("order"),
              new URL(review).searchParams.get("order"),
            );
            assert.doesNotMatch(
              await response.text(),
              /Confirm sale|Sale complete/,
            );
          }
        }
        await other.goto(weapons);
        assert.equal(await separate.inputValue(), "2");
        assert.ok(await button(other, "Review sale").isDisabled());
        await page.goto(weapons);
        await weapon.fill("1");
        await weapon.dispatchEvent("input");
        await page.goto(replacement);
        await page.reload();
        await page.goto(weapons);
        assert.equal(await weapon.inputValue(), "1");
        await page.goto(shop + "?category=consumables");
        assert.equal(await potion.inputValue(), "2");
        await other.close();
        // Complete a fresh order in this tab. Only that draft should disappear.
        await page.goto(weapons);

        await button(page, "Review items").click();
        await button(page, "Remove Murkfin").click();
        await page.goto(weapons);
        await start(page);
        await submit(page, "Confirm sale");
        const completed = page.url();
        await page.getByText(/Sale complete/).waitFor();
        db.prepare(
          "INSERT INTO inventory(user_id,item_id,quantity) SELECT ?,id,2 FROM items WHERE name='Sword +1'",
        ).run(id);
        await page.goto(weapons);
        assert.equal(await weapon.inputValue(), "0");
        await weapon.fill("1");
        await page.goto(completed);
        await page.reload();
        await page.goBack();
        await page.goto(weapons);
        assert.equal(await weapon.inputValue(), "1");
      } else {
        await submit(page, "Confirm sale");
        await page.getByText(/Sale complete/).waitFor();
      }
      assert.equal(
        db
          .prepare(
            "SELECT quantity FROM inventory WHERE user_id=? AND item_id=(SELECT id FROM items WHERE name='Murkfin')",
          )
          .get(id),
        undefined,
      );
    } finally {
      await ctx.close();
    }
  }
  await checkManualDrafts(storageState, db, id, shop);
}

async function checkManualDrafts(storageState, db, id, shop) {
  const fish = shop + "?view=sell&category=fish",
    weapons = shop + "?view=sell&category=weapon";
  const item = (name) =>
    db.prepare("SELECT id FROM items WHERE name=?").pluck().get(name);
  const murk = item("Murkfin"),
    sword = item("Sword +1");
  const quantity = (p) => p.getByLabel("Quantity of Murkfin to sell");
  const gear = (p) => p.getByLabel("Quantity of Sword +1 to sell");
  const editor = (p) => p.locator("[data-manual-editor]");
  const fishField = (p) => editor(p).getByLabel(/Murkfin/);
  const swordField = (p) => editor(p).getByLabel(/Sword/);
  const click = (p, name) =>
    p.getByRole("button", { name, exact: true }).click();
  const start = (p) => click(p, "Review sale");
  const orders = () =>
    db
      .prepare(
        "SELECT status FROM commerce_orders WHERE user_id=? ORDER BY rowid",
      )
      .pluck()
      .all(id);
  const state = () => [
    db.prepare("SELECT gold FROM users WHERE id=?").pluck().get(id),
    db
      .prepare(
        "SELECT item_id,quantity,protected FROM inventory WHERE user_id=? ORDER BY item_id",
      )
      .all(id),
  ];
  const stock = (n, protectedFlag = 0) =>
    db
      .prepare(
        "INSERT INTO inventory(user_id,item_id,quantity,protected) VALUES(?,?,?,?) ON CONFLICT(user_id,item_id) DO UPDATE SET quantity=excluded.quantity,protected=excluded.protected",
      )
      .run(id, murk, n, protectedFlag);
  async function setup(mixed, run) {
    db.prepare("DELETE FROM commerce_orders WHERE user_id=?").run(id);
    db.prepare("UPDATE users SET gold=125 WHERE id=?").run(id);
    stock(10);
    db.prepare(
      "INSERT INTO inventory(user_id,item_id,quantity) VALUES(?,?,3) ON CONFLICT(user_id,item_id) DO UPDATE SET quantity=3",
    ).run(id, sword);
    const ctx = await browser.newContext({
      storageState,
      viewport: { width: 320, height: 768 },
    });
    try {
      await ctx.route("https://fonts.googleapis.com/**", (r) => r.abort());
      const a = await ctx.newPage();
      await a.goto(shop + "?category=consumables");
      await a
        .getByLabel("Quantity of Lesser Potion", { exact: true })
        .fill("2");
      if (mixed) {
        await a.goto(weapons);
        await gear(a).fill("1");
      }
      await a.goto(fish);
      await quantity(a).fill("2");
      await start(a);
      assert.deepEqual(orders(), ["pending"]);
      await run(a, ctx);
      await a.goto(shop + "?category=consumables");
      assert.equal(
        await a
          .getByLabel("Quantity of Lesser Potion", { exact: true })
          .inputValue(),
        "2",
      );
    } finally {
      await ctx.close();
    }
  }
  for (const condition of ["short", "protected", "missing", "valid"]) {
    for (const action of ["Edit selection", "Cancel sale", "Confirm sale"]) {
      if (condition === "valid" && action !== "Edit selection") continue;
      await setup(true, async (a) => {
        if (condition === "short") stock(1);
        if (condition === "protected") stock(10, 1);
        if (condition === "missing")
          db.prepare("DELETE FROM inventory WHERE user_id=? AND item_id=?").run(
            id,
            murk,
          );
        const before = state();
        await click(a, action);
        if (action !== "Edit selection")
          await a.getByRole("link", { name: "Edit selection" }).click();
        assert.equal(await fishField(a).inputValue(), "2");
        assert.equal(await swordField(a).inputValue(), "1");
        await swordField(a).fill("2");
        await a.reload();
        const closed = action === "Confirm sale" ? "rejected" : "cancelled";
        const verifyEditor = async () => {
          assert.equal(
            await fishField(a).inputValue(),
            "2",
            condition + " " + action,
          );
          assert.equal(await swordField(a).inputValue(), "2");
        };
        await verifyEditor();
        await a.goto(shop);
        await a.goBack();
        await verifyEditor();
        if (condition !== "valid") {
          const url = a.url();
          assert.equal(
            await fishField(a).evaluate(
              (field) => field.validity.rangeOverflow,
            ),
            true,
          );
          await start(a);
          assert.equal(a.url(), url);
          await verifyEditor();
          assert.deepEqual(orders(), [closed]);
          assert.deepEqual(state(), before);
          // Exercise each recovery path without implicitly dropping any line.
          if (action === "Edit selection") {
            stock(10);
            await a.reload();
            await verifyEditor();
          } else {
            const corrected =
              action === "Cancel sale" || condition !== "short" ? "0" : "1";
            await fishField(a).fill(corrected);
            await a.reload();
            assert.equal(await fishField(a).inputValue(), corrected);
          }
        }
        const expected = await fishField(a).inputValue();
        const ready = state();
        await start(a);
        const details = await a
          .getByRole("region", { name: "Sale details" })
          .innerText();
        assert.match(details, /Sword \+1 × 2/);
        if (expected === "0") assert.doesNotMatch(details, /Murkfin/);
        else assert.ok(details.includes("Murkfin × " + expected));
        assert.deepEqual(orders(), [closed, "pending"]);
        assert.deepEqual(state(), ready);
      });
    }
  }

  // The catalog orders Sword before Murkfin. Add fish first so the
  // submitted draft and the receipt hold the same lines in reverse order.
  await setup(false, async (a) => {
    await click(a, "Cancel sale");
    await a.goto(weapons);
    await gear(a).fill("1");
    await start(a);
    await click(a, "Confirm sale");
    await a.locator("[data-manual-receipt]").waitFor();
    assert.deepEqual(orders(), ["cancelled", "completed"]);
    assert.equal(state()[0], 137);
    await a.goto(weapons);
    assert.equal(await gear(a).inputValue(), "0");
    await a.goto(fish);
    assert.equal(await quantity(a).inputValue(), "0");
  });

  // The replacement token is shared, but each tab has its own draft.
  for (const timing of ["pending", "completed", "matching", "different item"]) {
    const differentItem = timing === "different item";
    const matching = timing === "matching";
    await setup(differentItem, async (a, ctx) => {
      await click(a, "Edit selection");
      const b = await ctx.newPage();
      await b.goto(a.url());
      const amount = matching ? "3" : differentItem ? "0" : "4";
      await fishField(a).fill(amount);
      await fishField(b).fill("3");
      if (differentItem) {
        await swordField(a).fill("3");
        await swordField(b).fill("0");
      }
      await start(b);
      const replacement = new URL(b.url()).searchParams.get("order");
      assert.ok(replacement);
      if (timing !== "pending") await click(b, "Confirm sale");
      const [response] = await Promise.all([
        a.waitForResponse((r) => r.url().includes("/manual/review")),
        start(a),
      ]);
      assert.equal(response.status(), matching ? 303 : 400);
      if (matching) {
        await a.locator("[data-manual-receipt]").waitFor();
        assert.equal(new URL(a.url()).searchParams.get("order"), replacement);
      }
      if (timing === "pending") await click(b, "Confirm sale");
      await b.locator("[data-manual-receipt]").waitFor();
      const paid = state();
      assert.equal(paid[0], 128);
      assert.equal(paid[1].find((line) => line.item_id === murk).quantity, 7);
      assert.equal(paid[1].find((line) => line.item_id === sword).quantity, 3);
      const checkDraft = async () => {
        await a.goto(differentItem ? weapons : fish);
        assert.equal(
          await (differentItem ? gear(a) : quantity(a)).inputValue(),
          matching ? "0" : differentItem ? "3" : "4",
        );
        const saved = await a.evaluate((order) => {
          const key = Object.keys(sessionStorage).find((name) =>
            name.endsWith(":edit:" + order),
          );
          return key
            ? JSON.parse(sessionStorage.getItem(key)).lines.map((line) => [
                line.id,
                line.quantity,
              ])
            : [];
        }, replacement);
        assert.deepEqual(
          saved,
          matching
            ? []
            : [[String(differentItem ? sword : murk), differentItem ? 3 : 4]],
        );
      };
      await checkDraft();
      await a.getByRole("link", { name: "Recent transactions" }).click();
      await a.getByRole("link", { name: "Manual sale receipt 1" }).click();
      const receipt = a.url();
      assert.equal(new URL(receipt).searchParams.get("order"), replacement);
      await a.reload();
      await a.getByRole("link", { name: "Return to Sell items" }).click();
      await a.goBack();
      await checkDraft();
      assert.deepEqual(orders(), ["cancelled", "completed"]);
      assert.deepEqual(state(), paid);
      if (matching) {
        // Identical quantities alone cannot identify an unsubmitted or newer sale.
        await quantity(a).fill("3");
        await a.goto(receipt);
        await a.goto(fish);
        assert.equal(await quantity(a).inputValue(), "3");
        await start(a);
        assert.notEqual(
          new URL(a.url()).searchParams.get("order"),
          replacement,
        );
        await a.goto(receipt);
        await a.goto(fish);
        assert.equal(await quantity(a).inputValue(), "3");
        assert.deepEqual(orders(), ["cancelled", "completed", "pending"]);
        assert.deepEqual(state(), paid);
      }
    });
  }
}

async function checkGearPreviews(base, form) {
  const db = applicationDatabase;
  const signup = await browser.newContext();
  const email = "compare@example.test";
  await signup.request.post(base + "/signup", {
    headers: { origin: base },
    form: { ...form, email, name: "Rowan" },
  });
  const storageState = await signup.storageState();
  await signup.close();
  const id = db
    .prepare("SELECT id FROM users WHERE email=?")
    .pluck()
    .get(email);
  assert.ok(id);
  db.prepare(
    "UPDATE users SET exp=900,character_class='ranged',hp=42,gold=9999,equipped_weapon_id=(SELECT id FROM items WHERE name='Patrol Longbow'),equipped_accessory_id=(SELECT id FROM items WHERE name='Wayfarer Band') WHERE id=?",
  ).run(id);
  db.prepare(
    "INSERT INTO inventory(user_id,item_id,quantity,protected) SELECT ?,id,2,1 FROM items WHERE name IN ('Patrol Longbow','Breach Bow','Salvager Charm','Wayfarer Band','Field Medic Loop')",
  ).run(id);
  const saved = () =>
    db
      .prepare(
        "SELECT hp, gold, equipped_accessory_id AS slot FROM users WHERE id=?",
      )
      .get(id);
  const before = saved();
  for (const enhanced of [false, true]) {
    db.prepare(
      "UPDATE users SET hp=42,exp=900,aptitude_endurance=0 WHERE id=?",
    ).run(id);
    const ctx = await browser.newContext({
      storageState,
      javaScriptEnabled: enhanced,
    });
    try {
      const page = await ctx.newPage();
      await page.route("https://**", (route) => route.abort());
      for (const width of [320, 390, 768, 1280]) {
        await page.setViewportSize({ width, height: 850 });
        for (const buy of [true, false]) {
          const url =
            base +
            (buy
              ? "/game/store?category=weapon&eligible=1"
              : "/game?view=inventory&category=accessory");
          await page.goto(url);
          const name = buy ? "Breach Bow" : "Salvager Charm";
          const row = page
            .locator(".item-list__entry")
            .filter({ has: page.getByText(name, { exact: true }) });
          const summary = row.locator("summary");
          assert.equal(
            await page.locator(".gear-preview details[open]").count(),
            0,
          );
          const qty = page.getByLabel("Quantity of Breach Bow", {
            exact: true,
          });
          if (buy) {
            await qty.fill("2");
            await page
              .getByLabel("Quantity of Patrol Longbow", { exact: true })
              .fill("1");
            await page.locator(".gear-preview summary").first().click();
            if (enhanced) await page.locator("[data-cart-summary]").waitFor();
          } else {
            assert.match(
              await row.innerText(),
              /Equipping this would lower HP from 42 to 37/,
            );
            assert.ok(
              await row
                .getByRole("button", { name: "Unprotect Salvager Charm" })
                .isVisible(),
            );
          }
          await summary.focus();
          await page.keyboard.press("Enter");
          assert.ok(
            await row
              .getByRole("table", { name: "Stat changes for " + name })
              .isVisible(),
          );
          assert.ok(
            await summary.evaluate((el) => el === document.activeElement),
          );
          if (buy) {
            assert.equal(
              await page.locator(".gear-preview details[open]").count(),
              2,
            );
            assert.equal(await qty.inputValue(), "2");
            assert.equal(
              await page
                .getByLabel("Quantity of Patrol Longbow", { exact: true })
                .inputValue(),
              "1",
            );
            assert.match(
              await row.innerText(),
              /8 percentage points of Armor Penetration/,
            );
            await page.keyboard.press("Tab");
            assert.ok(
              await qty.evaluate(
                (el) =>
                  el === document.activeElement &&
                  (!document.documentElement.classList.contains(
                    "cart-summary-fixed",
                  ) ||
                    el.getBoundingClientRect().bottom <=
                      document
                        .querySelector("[data-cart-summary]")
                        .getBoundingClientRect().top),
              ),
            );
          }
          assert.equal(page.url(), url);
          if (width === 320) {
            // addStyleTag waits for a load event that never fires with scripts off.
            await page.evaluate(() =>
              document.documentElement.style.setProperty(
                "font-size",
                "200%",
                "important",
              ),
            );
            await row
              .locator(".gear-preview strong")
              .first()
              .evaluate((el) => (el.textContent = "Long".repeat(30)));
          }
          assert.ok(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
            name + " overflow at " + width,
          );
        }
      }
      assert.deepEqual(saved(), before);
      // Both stacks are protected from sales. Equipping is still immediate.
      for (const [piece, max] of [
        ["Salvager Charm", 37],
        ["Wayfarer Band", 42],
      ]) {
        await page
          .getByRole("button", { name: "Equip " + piece, exact: true })
          .click();
        await page.getByText("Item equipped.", { exact: true }).waitFor();
        assert.equal(
          await page.locator("#quarters-hp").getAttribute("max"),
          String(max),
        );
        assert.equal(saved().hp, 37);
        assert.equal(
          saved().slot,
          db.prepare("SELECT id FROM items WHERE name=?").pluck().get(piece),
        );
      }
      const {
        getLevelStartXp,
      } = require("../src/services/character/progression.ts");
      db.prepare("UPDATE users SET exp=?,aptitude_endurance=4 WHERE id=?").run(
        getLevelStartXp(20),
        id,
      );
      await checkEnlargedGearTotals(page, base);
    } finally {
      await ctx.close();
    }
  }
}

async function checkEnlargedGearTotals(page, base) {
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 850 });
    for (const path of [
      "/game/store?category=accessory",
      "/game?view=inventory&category=accessory",
    ]) {
      await page.goto(base + path);
      await page.evaluate(
        () => (document.documentElement.style.fontSize = "200%"),
      );
      const summary = page.getByText("View stat changes for Field Medic Loop", {
        exact: true,
      });
      await summary.focus();
      await page.keyboard.press("Space");
      const table = page.getByRole("table", {
        name: "Stat changes for Field Medic Loop",
      });
      assert.equal(await table.getByRole("columnheader").count(), 3);
      for (const [stat, current, next] of [
        ["Potion Healing", "12%", "21.143%"],
        ["Lesser Potion", "12 HP", "13 HP"],
      ]) {
        const row = table.getByRole("row").filter({
          has: page.getByRole("rowheader", { name: stat, exact: true }),
        });
        for (const [label, value] of [
          ["Current", current],
          ["If equipped", next],
        ]) {
          const cell = row.getByRole("cell", { name: value, exact: true });
          assert.ok(await cell.getByText(label, { exact: true }).isVisible());
          // The page can fit while a decimal or its unit breaks inside a cell.
          assert.ok(
            await cell.evaluate((el) => {
              const range = document.createRange();
              range.selectNodeContents(el.lastChild);
              const [line, extra] = range.getClientRects();
              const bounds = el.getBoundingClientRect();
              return (
                line &&
                !extra &&
                line.left >= bounds.left &&
                line.right <= bounds.right &&
                line.top >= bounds.top &&
                line.bottom <= bounds.bottom &&
                bounds.left >= 0 &&
                bounds.right <= innerWidth
              );
            }),
            value + " split or clipped at " + width + " on " + path,
          );
        }
      }
      assert.ok(await summary.evaluate((el) => el === document.activeElement));
      await page.keyboard.press("Enter");
      assert.equal(await table.isVisible(), false);
    }
  }
}
