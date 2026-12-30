import assert from "node:assert/strict";
import axe from "axe-core";
import { createScan } from "./scan.mjs";

export async function checkCrafting({
  browser,
  base,
  applicationDatabase: db,
  form,
  scans,
  violations,
  htmlDirectory,
}) {
  const account = await browser.newContext();
  const email = "artificer@example.test";
  await account.request.post(base + "/signup", {
    headers: { origin: base },
    form: { ...form, name: "Copper smith", email },
  });
  const storageState = await account.storageState();
  await account.close();
  const id = db
    .prepare("SELECT id FROM users WHERE email=?")
    .pluck()
    .get(email);
  assert.ok(id);
  db.prepare("UPDATE users SET gold=40 WHERE id=?").run(id);
  db.prepare(
    "INSERT INTO inventory(user_id,item_id,quantity) SELECT ?,id,4 FROM items WHERE name IN ('Copper Ore','Ferrite Ore')",
  ).run(id);
  for (const enabled of [true, false]) {
    const context = await browser.newContext({
      storageState,
      javaScriptEnabled: enabled,
      viewport: { width: 320, height: 760 },
    });
    try {
      await context.route("https://**", (route) => route.abort());
      if (enabled) await context.addInitScript({ content: axe.source });
      const page = await context.newPage();
      const scan = createScan({ page, base, scans, violations, htmlDirectory });
      const press = async (name) => {
        const button = page.getByRole("button", { name, exact: true });
        await Promise.all([
          page.waitForEvent("domcontentloaded"),
          button.press("Enter"),
        ]);
      };
      await page.goto(base + "/game/crafting");
      if (enabled) await scan("craft-ready");
      await press("Review craft for Gatelatch");
      assert.match(await page.locator("h1").innerText(), /Review craft/);
      if (enabled) {
        assert.equal(
          await page.locator(":focus").getAttribute("id"),
          "craft-result",
        );
        await scan("craft-review");
      }
      await press("Cancel");
      await page.getByText(/Review cancelled/).waitFor();
      await press("Review craft for Gatelatch");
      const reviewUrl = page.url();
      const other = await context.newPage();
      await other.goto(reviewUrl);
      await press("Confirm craft");
      assert.match(await page.locator("h1").innerText(), /You made Gatelatch/);
      if (enabled) {
        assert.equal(
          await page.locator(":focus").getAttribute("id"),
          "craft-result",
        );
        await scan("craft-receipt");
      }
      await other.getByRole("button", { name: "Confirm craft" }).click();
      await other
        .getByRole("heading", { name: "You made Gatelatch." })
        .waitFor();
      await page.reload();
      const output = db
        .prepare(
          "SELECT quantity FROM inventory JOIN items ON item_id=items.id WHERE user_id=? AND name='Gatelatch'",
        )
        .pluck()
        .get(id);
      assert.equal(output, enabled ? 1 : 2);
      await page.getByRole("link", { name: "View Inventory" }).click();
      await page.getByText("Gatelatch", { exact: true }).first().waitFor();
      await page.goto(base + "/game/crafting");
      await page.getByRole("link", { name: "Latest crafting receipt" }).click();
      await page
        .getByRole("heading", { name: "You made Gatelatch." })
        .waitFor();
    } finally {
      await context.close();
    }
  }
}
