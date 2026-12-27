import assert from "node:assert/strict";

// Exercise the same Back path with and without the browser's draft.
export async function checkPurchaseCorrections({
  browser,
  base,
  applicationDatabase,
  form,
}) {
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
