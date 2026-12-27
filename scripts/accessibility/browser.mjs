import assert from "node:assert/strict";
import axe from "axe-core";
import { chromium } from "playwright-core";

export async function startBrowser(cleanup) {
  const browser = await chromium.launch({
    executablePath: process.env.DREVAN_CHROMIUM,
  });
  cleanup.defer(() => browser.close());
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
  return { browser, context, page };
}

export async function chooseCategory(scope, label) {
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
