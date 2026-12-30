import assert from "node:assert/strict";

export async function checkAccountAndNavigation({
  page,
  base,
  browser,
  context,
  scan,
}) {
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
  await scan("artificer", "/game/crafting");
  await page
    .getByRole("button", { name: "Track recipe for Gatelatch" })
    .press("Enter");
  const clearTracking = page.getByRole("button", {
    name: "Clear tracking for Gatelatch",
  });
  await clearTracking.waitFor();
  assert.match(await page.locator(":focus").innerText(), /Tracking Gatelatch/);
  await scan("artificer-tracked");
  await page.emulateMedia({ forcedColors: "active", colorScheme: "light" });
  // The result and the recipe label must follow the same system text color.
  const systemText = await page
    .locator(".crafting")
    .evaluate((section) => getComputedStyle(section).color);
  for (const selector of [".notification span", ".recipe-tracked"]) {
    assert.equal(
      await page.locator(selector).evaluate((el) => getComputedStyle(el).color),
      systemText,
    );
  }
  await page.emulateMedia({ forcedColors: "none", colorScheme: null });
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
  assert.equal(await destinations.getByRole("link").count(), 10);
  await destinations
    .getByRole("link", { name: "The Artificer" })
    .press("Enter");
  await page.waitForURL("**/game/crafting");
  // The recipe tracked before sign-out still belongs to this character.
  await clearTracking.waitFor();
  await clearTracking.press("Space");
  await page
    .getByRole("button", { name: "Track recipe for Gatelatch" })
    .waitFor();
  assert.match(
    await page.locator(":focus").innerText(),
    /No recipe is tracked/,
  );
  await page.getByRole("link", { name: "Return to Nexaris" }).press("Enter");
  await page.waitForURL("**/game/nexaris");
  await destinations.getByRole("link", { name: "Dominion" }).focus();
  await page.keyboard.press("Enter");
  await page.waitForURL("**/game/arena");
  await page.goBack();
  assert.equal(await destinations.getByRole("link").count(), 10);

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
  return form;
}

export async function checkNavigationAndLayout({ page, scan }) {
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
}

export async function checkNativeSignup({ base }, nativePage, form) {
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
}
