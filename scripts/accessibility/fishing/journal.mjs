import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);

export async function checkFishingJournal(
  { page, applicationDatabase, scan },
  htmlDirectory,
) {
  applicationDatabase.exec(
    "DELETE FROM fishing_catch_observations; DELETE FROM fishing_observations;",
  );
  const journalPath = "/game/fishing-journal";
  const documentResponse = await scan("journal-empty-mobile", journalPath);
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
  } = require("../../../src/db/fishing-content.ts");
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
}
