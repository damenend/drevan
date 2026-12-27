import assert from "node:assert/strict";

export async function checkAptitudes({
  page,
  base,
  applicationDatabase,
  scan,
}) {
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
}

export async function checkConclave({ page, base, applicationDatabase, scan }) {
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
}
