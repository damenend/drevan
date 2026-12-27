import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

export async function checkGearPreviews({
  browser,
  base,
  applicationDatabase,
  form,
}) {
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
      } = require("../../src/services/character/progression.ts");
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
