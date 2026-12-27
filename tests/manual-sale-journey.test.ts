import assert from "node:assert/strict";
import { test } from "node:test";
import { startShop, raceOrders } from "./commerce-fixture";

test("reviewed manual sales", async (t) => {
  await using cleanup = new AsyncDisposableStack();
  const {
    sqlite,
    post,
    get,
    token,
    review,
    confirm,
    status,
    count,
    setCookie,
  } = await startShop(cleanup);
  const manual = await import("../src/services/commerce/manual-sales.js");
  const bulk = await import("../src/services/commerce/bulk-sales.js");
  const { purchaseBuyer } = await import("../src/services/commerce/orders.js");
  const buyer = purchaseBuyer(1, "manual test");
  const exec = (sql: string) => sqlite.exec(sql);
  exec(`INSERT INTO items(id,name,type,sell_price,description,effect,effect_value,level) VALUES
(4,'Murkfin','fish',2,'Catch','heal',1,1),(5,'Sword','weapon',10,'Starter','attack',1,1)`);
  function reset() {
    exec(`UPDATE users SET gold=125,equipped_weapon_id=NULL WHERE id=1;
DELETE FROM inventory WHERE item_id>=4;
UPDATE items SET name='Murkfin',sell_price=2 WHERE id=4;
UPDATE items SET sell_price=10 WHERE id=5;
INSERT INTO inventory(user_id,item_id,quantity) VALUES(1,4,10),(1,5,1)`);
  }
  const gold = () =>
    sqlite.prepare("SELECT gold FROM users WHERE id=1").pluck().get();
  const fish = () =>
    sqlite
      .prepare<[], { id: number; quantity: number }>(
        "SELECT id,quantity FROM inventory WHERE user_id=1 AND item_id=4",
      )
      .get();
  const state = () => [
    gold(),
    sqlite.prepare("SELECT * FROM inventory WHERE user_id=1 ORDER BY id").all(),
  ];
  const store = "/game/store",
    path = store + "/manual",
    sell = store + "?view=sell&category=fish";
  const location = (response: Response) => {
    assert.equal(response.status, 303);
    return response.headers.get("location")!;
  };
  const form = (html: string) => /name="review" value="([^"]+)"/.exec(html)![1];
  const two = { "items[item-4]": "2" };
  const both = { ...two, "items[item-5]": "1" };
  const send = (review: string, fields: Record<string, string> = two) =>
    post(path + "/review", { review, ...fields });
  async function open(fields: Record<string, string> = two) {
    const html = await get(sell);
    assert.match(
      html,
      /manual\/review.*Review (separate )?sale.*items\[item-4\]/,
    );
    const request = form(html);
    const order = request.split(".")[0];
    const url = location(await send(request, fields));
    assert.equal(url, path + "?order=" + order);
    assert.equal(status(order), "pending");
    return { order, url, request };
  }
  const act = (order: string, action = "confirm") =>
    post(path + "/" + action, { order });
  const lines = [{ itemId: 4, quantity: 2 }];
  function pending(items = lines, request = manual.manualSaleForm(buyer)) {
    const result = manual.reviewManualSale(buyer, request, items);
    if (typeof result === "string") throw Error(result);
    return result;
  }
  const finish = (id: string) => manual.finishManualSale(buyer, id, "confirm");

  await t.test(
    "native form, lost response, immutable receipt and deliberate repeat",
    async () => {
      reset();
      const before = count(),
        id = fish()!.id;
      const { order, url, request } = await open({
        ...two,
        "items[item-5]": "",
        "items[item-3]": "0",
        price: "500",
        stackId: "88",
        total: "1",
      });
      assert.deepEqual(
        [count(), gold(), fish()],
        [before + 1, 125, { id, quantity: 10 }],
      );
      const saved = sqlite
        .prepare(
          "SELECT snapshot FROM commerce_orders WHERE id=? AND operation='manual-sale'",
        )
        .pluck()
        .get(order) as string;
      assert.deepEqual(JSON.parse(saved), {
        version: 1,
        lines: [
          { itemId: 4, stackId: id, name: "Murkfin", quantity: 2, price: 2 },
        ],
        total: 4,
      });
      assert.match(
        await get(url + "&sold=1&category=weapon"),
        /Murkfin × 2.*2 gold.*4 gold.*manual\/confirm.*Confirm sale.*Edit selection.*Cancel sale/,
      );
      assert.match(
        await get(sell),
        /Pending manual sales.*Review separate sale/,
      );
      assert.equal((await send(request, { "items[item-4]": "3" })).status, 400);
      await act(order);
      for (const response of [
        await act(order),
        await act(order, "edit"),
        await act(order, "cancel"),
        await send(request),
      ]) {
        assert.equal(location(response), url);
        assert.equal(status(order), "completed");
        assert.deepEqual(
          [count(), gold(), fish()],
          [before + 1, 129, { id, quantity: 8 }],
        );
      }
      const next = await open();
      assert.notEqual(next.order, order);
      await act(next.order);
      assert.deepEqual(
        [count(), gold(), fish()],
        [before + 2, 133, { id, quantity: 6 }],
      );
      exec(
        "UPDATE items SET name='Other',sell_price=9 WHERE id=4;DELETE FROM inventory WHERE item_id=4;UPDATE users SET gold=9007199254740991",
      );
      const after = state();
      assert.equal(location(await send(request)), url);
      assert.equal(location(await act(order)), url);
      assert.match(
        await get(url),
        /Manual sale receipt.*Sale complete.*Sold <time.*Murkfin × 2.*2 gold.*4 gold/,
      );
      assert.deepEqual(state(), after);
    },
  );
  await t.test(
    "invalid fields, forged feedback, retired forms and operation boundaries",
    async () => {
      reset();
      const before = state(),
        n = count(),
        html = await get(sell),
        request = form(html);
      for (const value of ["", "0", "-1", "2.5", "1e1", "9007199254740992"]) {
        assert.equal(
          (await send(request, { "items[item-4]": value })).status,
          400,
        );
      }
      for (const bad of [
        request + "0",
        await token(),
        /name="bulk" value="([^"]+)"/.exec(html)![1],
      ])
        assert.equal((await send(bad)).status, 400);
      assert.equal(
        (
          await post(path + "/review", {
            review: request,
            ...two,
            "items[item-05]": "1",
          })
        ).status,
        400,
      );
      assert.equal(
        (
          await post(
            path + "/review",
            new URLSearchParams([
              ["review", request],
              ["items[item-4]", "1"],
              ["items[item-4]", "1"],
            ]),
          )
        ).status,
        400,
      );
      assert.equal(
        (
          await post(path + "/confirm", {
            order: request.split(".")[0],
            price: "1",
          })
        ).status,
        400,
      );
      for (const endpoint of ["/sell", "/sell-all"]) {
        const url = location(await post(store + endpoint, two));
        assert.match(await get(url), /Nothing sold. Review your current/);
      }
      assert.doesNotMatch(
        await get(
          sell + "&sold=1&receipt=" + request.split(".")[0] + "&proof=x",
        ),
        /Sale complete/,
      );
      assert.equal(count(), n);
      assert.deepEqual(state(), before);
    },
  );
  await t.test(
    "edits, reordered duplicates and stale actions resolve only their own review",
    async () => {
      reset();
      const a = await open(both);
      exec("UPDATE inventory SET protected=1 WHERE item_id=5");
      assert.equal(
        location(await send(a.request, { "items[item-5]": "1", ...two })),
        a.url,
      );
      const edit = location(await act(a.order, "edit"));
      const html = await get(edit);
      assert.match(html, /Murkfin.*value="2".*Sword.*protected.*value="1"/);
      const request = form(html);
      assert.equal(status(a.order), "cancelled");
      const failed = await send(request, both);
      assert.equal(failed.status, 409);
      assert.match(failed.html, /Murkfin.*Sword/);
      const url = location(await send(request));
      const b = request.split(".")[0];
      assert.notEqual(b, a.order);
      for (const phase of ["pending", "completed"]) {
        if (phase === "completed") await act(b);
        assert.equal(location(await send(request)), url);
        assert.equal(status(b), phase);
        for (const action of ["edit", "cancel", "confirm"]) {
          assert.equal(location(await act(a.order, action)), a.url);
          assert.doesNotMatch(await get(a.url), /Confirm sale|Sale complete/);
          assert.doesNotMatch(
            await get(edit),
            /Confirm sale|Sale complete|name="review"/,
          );
        }
      }
      assert.equal(gold(), 129);
    },
  );
  await t.test(
    "specific refusals survive refresh, missing reasons stay neutral and closed",
    async () => {
      for (const [sql, reason] of [
        ["UPDATE users SET gold=9007199254740991", /gold limit/],
        ["UPDATE inventory SET protected=1 WHERE item_id=5", /protected item/],
        ["UPDATE users SET equipped_weapon_id=5", /equipped copy/],
        ["UPDATE items SET sell_price=9 WHERE id=5", /prices changed/],
        ["UPDATE items SET sell_price=11 WHERE id=5", /prices changed/],
        ["UPDATE items SET sell_price=NULL WHERE id=5", /do not own/],
        ["UPDATE inventory SET quantity=1 WHERE item_id=4", /do not own/],
        ["DELETE FROM inventory WHERE item_id=5", /do not own/],
        [
          "DELETE FROM inventory WHERE item_id=5;INSERT INTO inventory(user_id,item_id,quantity) VALUES(1,5,1)",
          /prices changed/,
        ],
      ] as const) {
        reset();
        const { order, url } = await open(both);
        const original = state();
        exec(sql);
        const before = state();
        const result = location(await act(order));
        assert.ok(result.startsWith(url + "&err="));
        for (const [route, message] of [
          [result, reason],
          [result, reason],
          [url, /This review is closed/],
          [url + "&err=other&sold=1", /This review is closed/],
        ] as const) {
          const page = await get(route);
          assert.match(page, message);
          assert.doesNotMatch(page, /Sale complete|Confirm sale/);
          assert.equal(status(order), "rejected");
          assert.deepEqual(state(), before);
        }
        exec(
          "UPDATE users SET gold=125,equipped_weapon_id=NULL;UPDATE items SET sell_price=10 WHERE id=5;UPDATE inventory SET quantity=10 WHERE item_id=4;UPDATE inventory SET protected=0 WHERE item_id=5;INSERT OR IGNORE INTO inventory(user_id,item_id,quantity) VALUES(1,5,1)",
        );
        const restored = state();
        if (!sql.includes("DELETE")) assert.deepEqual(restored, original);
        await act(order);
        assert.deepEqual(state(), restored);
        assert.equal(status(order), "rejected");
        assert.notEqual((await open(both)).order, order);
      }
    },
  );
  await t.test(
    "only requested copies matter, including equipped spares",
    () => {
      reset();
      const restored = pending();
      exec(
        "UPDATE inventory SET protected=1 WHERE item_id=4;UPDATE items SET sell_price=3 WHERE id=4;UPDATE inventory SET protected=0 WHERE item_id=4;UPDATE items SET sell_price=2 WHERE id=4",
      );
      assert.equal(finish(restored.id), "success");
      assert.equal(fish()?.quantity, 8);
      for (const quantity of [8, 10, 12]) {
        reset();
        const order = pending();
        exec(
          `UPDATE inventory SET quantity=${quantity} WHERE item_id=4;UPDATE items SET name='Renamed' WHERE id=4;DELETE FROM inventory WHERE item_id=5`,
        );
        assert.equal(finish(order.id), "success");
        assert.equal(fish()?.quantity, quantity - 2);
        assert.equal(gold(), 129);
      }
      reset();
      exec("UPDATE inventory SET quantity=2 WHERE item_id=5");
      const sword = pending([{ itemId: 5, quantity: 1 }]);
      exec("UPDATE users SET equipped_weapon_id=5");
      assert.equal(finish(sword.id), "success");
      assert.equal(
        sqlite
          .prepare("SELECT quantity FROM inventory WHERE item_id=5")
          .pluck()
          .get(),
        1,
      );
    },
  );
  await t.test(
    "failed or ignored writes roll back both stacks, credit and completion",
    async () => {
      for (const write of [
        "UPDATE OF quantity ON inventory",
        "DELETE ON inventory",
        "UPDATE OF gold ON users",
        "UPDATE OF status ON commerce_orders",
      ]) {
        for (const failure of ["IGNORE", "ABORT,'injected'"]) {
          reset();
          const { order, url } = await open(both);
          const before = state();
          exec(
            `CREATE TRIGGER fail BEFORE ${write} BEGIN SELECT RAISE(${failure}); END`,
          );
          try {
            const failed = await act(order);
            assert.equal(failed.status, 500);
            assert.ok(failed.html.includes(url));
            assert.equal(status(order), "pending");
            assert.deepEqual(state(), before);
          } finally {
            exec("DROP TRIGGER fail");
          }
          assert.equal(location(await act(order)), url);
          await act(order);
          assert.equal(gold(), 139);
          assert.equal(fish()?.quantity, 8);
          assert.equal(status(order), "completed");
        }
      }
    },
  );

  await t.test(
    "independent connections serialize review, confirmation, edit and cancellation",
    async () => {
      reset();
      const request = manual.manualSaleForm(buyer),
        id = request.split(".")[0],
        n = count();
      const start = { manual: true, review: request, items: lines };
      const action = (order: string, action = "confirm") => ({
        manual: true,
        order,
        action,
      });
      assert.deepEqual(await raceOrders(buyer, start, start), [id, id]);
      assert.equal(count(), n + 1);
      assert.deepEqual(await raceOrders(buyer, action(id), action(id)), [
        "success",
        "success",
      ]);
      assert.deepEqual([gold(), fish()?.quantity], [129, 8]);
      for (const verb of ["edit", "cancel"]) {
        reset();
        const order = pending().id;
        const result = await raceOrders(
          buyer,
          action(order),
          action(order, verb),
        );
        assert.deepEqual(
          [status(order), gold(), fish()?.quantity, result],
          status(order) === "completed"
            ? ["completed", 129, 8, ["success", "success"]]
            : ["cancelled", 125, 10, ["invalid", verb]],
        );
      }
      for (const stock of [3, 10]) {
        reset();
        exec("UPDATE inventory SET quantity=" + stock + " WHERE item_id=4");
        const a = pending(),
          b = pending();
        await raceOrders(buyer, action(a.id), action(b.id));
        assert.deepEqual(
          [status(a.id), status(b.id)].sort(),
          stock === 3 ? ["completed", "rejected"] : ["completed", "completed"],
        );
        assert.deepEqual(
          [gold(), fish()?.quantity],
          stock === 3 ? [129, 1] : [133, 6],
        );
      }
      function category(category: "fish" | "weapon") {
        const result = bulk.reviewBulkSale(
          buyer,
          category,
          bulk.bulkSaleForm(buyer, category),
        );
        if (typeof result === "string") throw Error(result);
        return { order: result.id, category, action: "confirm" };
      }
      for (const first of ["manual", "bulk", "race", "disjoint"]) {
        reset();
        const m = pending().id,
          b = category(first === "disjoint" ? "weapon" : "fish");
        if (first === "manual")
          assert.deepEqual(await raceOrders(buyer, action(m)), ["success"]);
        if (first === "bulk")
          assert.deepEqual(await raceOrders(buyer, b), ["success"]);
        await raceOrders(buyer, action(m), b);
        const manualWins =
          first === "manual" || (first === "race" && status(m) === "completed");
        assert.deepEqual(
          [status(m), status(b.order), gold(), fish()?.quantity],
          first === "disjoint"
            ? ["completed", "completed", 139, 8]
            : manualWins
              ? ["completed", "rejected", 129, 8]
              : ["rejected", "completed", 145, undefined],
        );
      }
    },
  );
  await t.test("safe totals and exact line and UTF-8 limits", async () => {
    reset();
    const n = count();
    exec("UPDATE items SET sell_price=9007199254740991 WHERE id=4");
    assert.equal(
      manual.reviewManualSale(buyer, manual.manualSaleForm(buyer), lines),
      "overflow",
    );
    reset();
    exec(`WITH RECURSIVE n(i) AS (VALUES(1) UNION ALL SELECT i+1 FROM n WHERE i<257)
 INSERT INTO items(name,type,sell_price,description) SELECT 'Test '||i,'weapon',1,'Test' FROM n;
 INSERT INTO inventory(user_id,item_id,quantity) SELECT 1,id,1 FROM items WHERE id>5;`);
    const fields: Record<string, string> = {};
    for (let id = 6; id <= 262; id++) fields["items[item-" + id + "]"] = "1";
    const sendAll = async () => send(form(await get(sell)), fields);
    assert.equal((await sendAll()).status, 400);
    assert.equal(count(), n);
    delete fields["items[item-262]"];
    const read = (response: Response) =>
      sqlite
        .prepare("SELECT snapshot FROM commerce_orders WHERE id=?")
        .pluck()
        .get(
          new URL(location(response), "http://localhost").searchParams.get(
            "order",
          ),
        ) as string;
    const sample = read(await sendAll());
    assert.equal(JSON.parse(sample).lines.length, 256);
    let padding = 65536 - Buffer.byteLength(sample);
    for (const { name, itemId } of JSON.parse(sample).lines) {
      const extra = Math.min(padding, 200);
      sqlite
        .prepare("UPDATE items SET name=? WHERE id=?")
        .run(
          name + "é".repeat(Math.floor(extra / 2)) + "x".repeat(extra % 2),
          itemId,
        );
      padding -= extra;
    }
    const full = await sendAll();
    assert.equal(Buffer.byteLength(read(full)), 65536);
    exec("UPDATE items SET name=name||'x' WHERE id=6");
    assert.equal((await sendAll()).status, 400);
    assert.equal(count(), n + 2);
    await act(
      new URL(location(full), "http://localhost").searchParams.get("order")!,
    );
    assert.equal(gold(), 381);
  });
  await t.test(
    "history, damaged neighbors, owner and sign-in boundaries",
    async () => {
      reset();
      const login = { email: "mira@example.test", password: "test password" };
      const a = await open();
      await act(a.order);
      const damaged = await open();
      await act(damaged.order);
      const b = await open();
      const purchase = await review();
      await confirm(purchase);
      assert.match(location(await act(purchase)), /err=invalid/);
      const html = await get(store + "?view=sell&category=weapon");
      const action = /name="bulk" value="([^"]+)"/.exec(html)![1];
      await post(store + "/bulk/review?category=weapon", { bulk: action });
      await post(store + "/bulk/confirm?category=weapon", {
        order: action.split(".")[0],
      });
      const recent = store + "/recent";
      const before = state();
      const history = await get(recent);
      assert.equal(await get(recent), history);
      for (const label of [
        "Manual sale receipt",
        "Bulk sale receipt",
        "Purchase receipt",
        "Older transactions",
      ])
        assert.ok(history.includes(label));
      assert.match(await get(recent + "?page=2"), /Newer transactions/);
      const sample = sqlite
        .prepare("SELECT snapshot FROM commerce_orders WHERE id=?")
        .pluck()
        .get(damaged.order) as string;
      for (const snapshot of [
        "{",
        sample.replace('"version":1', '"version":2'),
        sample.replace('"price":2', '"price":0'),
        sample.replace(/"stackId":\d+/, '"stackId":0'),
        sample.replace('"total":4', '"total":8'),
      ]) {
        assert.notEqual(snapshot, sample);
        sqlite
          .prepare("UPDATE commerce_orders SET snapshot=? WHERE id=?")
          .run(snapshot, damaged.order);
        assert.match(location(await act(damaged.order)), /err=invalid/);
        const page = await get(recent);
        assert.match(page, /receipt is unavailable/);
        assert.ok(page.includes(a.order));
      }
      await post("/logout", {});
      assert.equal((await act(b.order)).headers.get("location"), "/");

      setCookie(
        await post("/signup", {
          ...login,
          name: "Nora",
          email: "nora@example.test",
          passwordConfirmation: login.password,
          avatarModel: "female",
        }),
      );
      for (const item of [a, b]) {
        assert.match(location(await act(item.order)), /err=invalid/);
        assert.equal((await send(item.request)).status, 400);
      }
      assert.doesNotMatch(await get(recent), /Murkfin|receipt 1/);
      await post("/logout", {});
      setCookie(await post("/login", login));
      assert.match(location(await act(b.order)), /err=invalid/);
      assert.equal(status(b.order), "pending");
      assert.equal(location(await act(a.order)), a.url);
      assert.match(await get(a.url), /Sale complete/);
      assert.deepEqual(state(), before);
    },
  );
  await t.test(
    "separate clocks, bounded cleanup, isolation and purged identities",
    (t) => {
      reset();
      let now = Date.now() + 8 * 86400000;
      t.mock.method(Date, "now", () => now);
      const token = manual.manualSaleForm(buyer);
      now += 1800000 - 1;
      const late = pending(lines, token);
      now++;
      assert.equal(finish(late.id), "success");
      const completed = now;
      const unused = manual.manualSaleForm(buyer);
      const first = pending();
      const damaged = pending();
      sqlite
        .prepare("UPDATE commerce_orders SET snapshot='{' WHERE id=?")
        .run(damaged.id);
      for (let i = 0; i < 22; i++) pending();
      now += 1800000;
      const before = state();
      assert.equal(finish(first.id), "invalid");
      const prior = count();
      assert.equal(manual.reviewManualSale(buyer, unused, lines), "expired");
      assert.ok(prior - count() <= 16);
      for (let i = 0; i < 4; i++) pending();
      assert.equal(status(first.id), undefined);
      assert.equal(
        sqlite
          .prepare("SELECT isolated FROM commerce_orders WHERE id=?")
          .pluck()
          .get(damaged.id),
        1,
      );
      now = completed + 7 * 86400000 - 1;
      assert.equal(finish(late.id), "success");
      now++;
      assert.equal(finish(late.id), "invalid");
      pending();
      assert.equal(status(late.id), undefined);
      assert.equal(manual.reviewManualSale(buyer, token, lines), "expired");
      assert.deepEqual(state(), before);
    },
  );
});
