import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import path from "node:path";

export async function assertRuinsIcon(scope, name) {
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

export function createRuinsLayout(page) {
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
  return { captureRuins, captureRuinsLayouts, assertDesktopRuinsAction };
}
