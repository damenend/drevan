import assert from "node:assert/strict";

export async function checkFishingStock(
  { page, base, applicationDatabase, scan },
  nativePage,
  fishingUrl,
) {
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
}
