import assert from "node:assert/strict";

export async function checkSaleScreens({
  page,
  base,
  applicationDatabase,
  scan,
}) {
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
}

export async function checkManualSales({
  browser,
  base,
  applicationDatabase,
  form,
}) {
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
  await checkManualDrafts(browser, storageState, db, id, shop);
}

async function checkManualDrafts(browser, storageState, db, id, shop) {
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
