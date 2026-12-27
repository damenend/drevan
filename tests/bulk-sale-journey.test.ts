import assert from "node:assert/strict";
import { test } from "node:test";
import { startShop, raceOrders } from "./commerce-fixture";
import type { SaleCategory } from "../src/services/inventory/item-rules";

test("reviewed bulk sales", async (t) => {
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
  const bulk = await import("../src/services/commerce/bulk-sales.js");
  const shop = await import("../src/services/commerce/orders.js");
  const buyer = shop.purchaseBuyer(1, "bulk test");
  const exec = (sql: string) => sqlite.exec(sql);
  exec(`INSERT INTO items(id,name,type,sell_price,description,effect,effect_value,level) VALUES
 (4,'Sword','weapon',10,'Starter','attack',1,1),
 (5,'Blade','weapon',10,'Starter','attack',1,1),
 (6,'Fish','fish',2,'Catch','heal',1,1);
 UPDATE items SET sell_price=10 WHERE id=3`);
  function reset() {
    exec(`UPDATE users SET equipped_weapon_id=NULL,gold=125 WHERE id=1;
 DELETE FROM inventory WHERE item_id>=4;
 UPDATE items SET name='Sword',sell_price=10 WHERE id=4;
 INSERT INTO inventory(user_id,item_id,quantity) VALUES(1,4,1)`);
  }
  const gold = () =>
    sqlite.prepare("SELECT gold FROM users WHERE id=1").pluck().get();
  const rows = () =>
    sqlite
      .prepare(
        "SELECT id,item_id,quantity,protected FROM inventory WHERE user_id=1 ORDER BY item_id",
      )
      .all();
  const sword = () =>
    sqlite
      .prepare("SELECT id FROM inventory WHERE user_id=1 AND item_id=4")
      .pluck()
      .get();
  const state = () => [
    gold(),
    rows(),
    sqlite
      .prepare("SELECT equipped_weapon_id FROM users WHERE id=1")
      .pluck()
      .get(),
  ];
  const form = (category: SaleCategory = "weapon") =>
    bulk.bulkSaleForm(buyer, category);
  const open = (category: SaleCategory = "weapon", request = form(category)) =>
    bulk.reviewBulkSale(buyer, category, request);
  function pending(category: SaleCategory = "weapon") {
    const order = open(category);
    if (typeof order === "string") throw Error(order);
    assert.equal(status(order.id), "pending");
    return order;
  }
  const finish = (order: ReturnType<typeof pending>) =>
    bulk.finishBulkSale(buyer, order.id, order.category, "confirm");
  const store = "/game/store";
  const route = store + "/bulk/";
  const weapons = "?category=weapon";
  const location = (response: Response) => {
    assert.equal(response.status, 303);
    return response.headers.get("location")!;
  };
  async function reviewWeapon() {
    const html = await get(store + "?view=sell&category=weapon");
    const bulk = /name="bulk" value="([^"]+)"/.exec(html)![1];
    const order = bulk.split(".")[0];
    const url = location(await post(route + "review" + weapons, { bulk }));
    assert.equal(url, store + "/bulk?order=" + order + "&category=weapon");
    assert.match(
      await get(url),
      /Review bulk sale.*Weapons.*Sword × 1.*10 gold.*Confirm sale.*Cancel sale/,
    );
    return { bulk, order, url };
  }
  const act = (order: string, action = "confirm") =>
    post(route + action + weapons, { order });
  await t.test(
    "lost HTTP response, duplicate initiation, reacquisition and deliberate repeat",
    async () => {
      reset();
      const first = sword(),
        start = count();
      const { order, url, bulk } = await reviewWeapon();
      assert.equal(gold(), 125);
      assert.equal(sword(), first);
      assert.equal(
        location(await post(route + "review" + weapons, { bulk })),
        url,
      );
      assert.equal(count(), start + 1);
      assert.equal(status(order), "pending");
      await act(order);
      assert.equal(status(order), "completed");
      assert.equal(gold(), 135);
      assert.equal(sword(), undefined);
      exec("INSERT INTO inventory(user_id,item_id,quantity) VALUES(1,4,1)");
      assert.notEqual(sword(), first);
      const after = state();
      for (const response of [
        await act(order),
        await act(order, "cancel"),
        await post(route + "review" + weapons, { bulk }),
      ]) {
        assert.equal(location(response), url);
        assert.match(
          await get(url),
          /Bulk sale receipt.*Sale complete.*Sword × 1.*Received: .*10 gold/,
        );
        assert.deepEqual(state(), after);
        assert.equal(count(), start + 1);
      }
      const next = await reviewWeapon();
      assert.notEqual(next.order, order);
      await act(next.order);
      assert.equal(gold(), 145);
      assert.equal(sword(), undefined);
    },
  );
  await t.test(
    "refresh keeps refusals and write failures tied to the submitted order",
    async () => {
      for (const [sql, reason] of [
        ["UPDATE users SET gold=9007199254740991", /gold limit/],
        [
          "UPDATE inventory SET protected=1 WHERE item_id=4",
          /no eligible copies/,
        ],
        ["UPDATE items SET sell_price=11 WHERE id=4", /prices changed/],
      ] as const) {
        reset();
        const { order, url: original } = await reviewWeapon();
        exec(sql);
        const before = state();
        const url = location(await act(order));
        assert.equal(
          new URL(url, "http://localhost").searchParams.get("order"),
          order,
        );
        for (let n = 0; n < 2; n++) {
          const page = await get(url);
          assert.match(page, reason);
          assert.match(page, /Nothing sold/);
          assert.doesNotMatch(page, /Confirm sale|Sale complete/);
          assert.deepEqual(state(), before);
          assert.equal(status(order), "rejected");
        }
        for (const reopened of [original, original + "&err=unknown&sold=1"]) {
          const page = await get(reopened);
          assert.match(page, /Nothing sold. This review is closed/);
          assert.doesNotMatch(
            page,
            /Confirm sale|Sale complete|prices changed|gold limit|no eligible copies/,
          );
          assert.deepEqual(state(), before);
        }
        exec(
          "UPDATE users SET gold=125;UPDATE inventory SET protected=0 WHERE item_id=4;UPDATE items SET sell_price=10 WHERE id=4",
        );
        const restored = state();
        await act(order);
        assert.equal(status(order), "rejected");
        assert.deepEqual(state(), restored);
        assert.equal(status((await reviewWeapon()).order), "pending");
      }
      reset();
      const { order, url } = await reviewWeapon();
      const before = state();
      exec(
        "CREATE TRIGGER skip_credit BEFORE UPDATE OF gold ON users BEGIN SELECT RAISE(IGNORE); END",
      );
      try {
        const failed = await act(order);
        assert.equal(failed.status, 500);
        assert.ok(failed.html.includes(store + "/bulk?order=" + order));
        assert.equal(status(order), "pending");
        assert.deepEqual(state(), before);
      } finally {
        exec("DROP TRIGGER skip_credit");
      }
      assert.equal(location(await act(order)), url);
      assert.equal(gold(), 135);
    },
  );

  await t.test(
    "a narrower form cannot broaden or cross operations",
    async () => {
      reset();
      const { order, bulk } = await reviewWeapon();
      const before = state(),
        start = count();
      for (const query of [
        "",
        "?category=all",
        "?category[]=weapon",
        "?category=fish",
        "?category=",
        "?category=weapon&category=weapon",
        "?category=favorites",
      ]) {
        for (const response of [
          await post(route + "review" + query, { bulk }),
          await post(route + "confirm" + query, { order }),
        ]) {
          if (response.status !== 400)
            assert.match(await get(location(response)), /unavailable/);
        }
      }
      assert.equal(
        (await post(route + "confirm" + weapons, { order, quantity: "1" }))
          .status,
        400,
      );
      assert.match(
        await get(location(await post(store + "/sell-all" + weapons, {}))),
        /Nothing sold/,
      );
      assert.doesNotMatch(
        await get(store + "?sold=1&view=sell"),
        /Sale complete/,
      );
      assert.match(
        await get(location(await confirm(order))),
        /order is unavailable/,
      );
      assert.match(
        location(
          await post(route + "review" + weapons, { bulk: await token() }),
        ),
        /err=invalid/,
      );
      assert.match(
        location(
          await post(store + "/review", { review: bulk, "items[item-1]": "1" }),
        ),
        /err=invalid/,
      );
      assert.equal(count(), start);
      const purchase = await review();
      assert.match(location(await act(purchase)), /err=invalid/);
      assert.equal(status(purchase), "pending");
      assert.equal(status(order), "pending");
      assert.deepEqual(state(), before);
      const cancel = location(await act(order, "cancel"));
      assert.match(await get(cancel), /Sale cancelled/);
      const fresh = await reviewWeapon();
      for (const action of ["confirm", "cancel"]) {
        const stale = await get(location(await act(order, action)));
        assert.match(stale, /review is unavailable/);
        assert.doesNotMatch(stale, /Confirm sale|Sale complete/);
        assert.equal(status(order), "cancelled");
        assert.equal(status(fresh.order), "pending");
        assert.deepEqual(state(), before);
      }
    },
  );
  for (const [name, change, prepare] of [
    ["added spare", "UPDATE inventory SET quantity=3 WHERE item_id=4"],
    ["removed spare", "UPDATE inventory SET quantity=1 WHERE item_id=4"],
    [
      "equal value substitution",
      "UPDATE inventory SET item_id=5 WHERE item_id=4",
    ],
    ["higher price", "UPDATE items SET sell_price=11 WHERE id=4"],
    ["lower price", "UPDATE items SET sell_price=9 WHERE id=4"],
    ["protection", "UPDATE inventory SET protected=1 WHERE item_id=4"],
    [
      "unprotection",
      "UPDATE inventory SET protected=0 WHERE item_id=5",
      "INSERT INTO inventory(user_id,item_id,quantity,protected) VALUES(1,5,1,1)",
    ],
    ["equip", "UPDATE users SET equipped_weapon_id=4"],
    [
      "unequip",
      "UPDATE users SET equipped_weapon_id=NULL",
      "UPDATE users SET equipped_weapon_id=4",
    ],
    ["lost eligibility", "UPDATE items SET sell_price=NULL WHERE id=4"],
    [
      "new identical stack",
      "DELETE FROM inventory WHERE item_id=4; INSERT INTO inventory(user_id,item_id,quantity) VALUES(1,4,2)",
    ],
    ["overflow", "UPDATE users SET gold=9007199254740991"],
  ]) {
    await t.test("refuse " + name, () => {
      reset();
      exec("UPDATE inventory SET quantity=2 WHERE item_id=4");
      if (prepare) exec(prepare);
      const order = pending();
      exec(change);
      const changed = state();
      assert.equal(
        finish(order),
        name === "overflow"
          ? "overflow"
          : ["protection", "lost eligibility"].includes(name)
            ? "empty"
            : "changed",
      );
      assert.equal(status(order.id), "rejected");
      assert.deepEqual(state(), changed);
      if (name === "added spare")
        exec("UPDATE inventory SET quantity=2 WHERE item_id=4");
      assert.equal(finish(order), "invalid");
      assert.equal(status(order.id), "rejected");
    });
  }
  await t.test(
    "exact restoration before refusal, display changes and independent categories",
    () => {
      reset();
      exec("INSERT INTO inventory(user_id,item_id,quantity) VALUES(1,5,1)");
      const weapons = pending(),
        gear = pending("equipment");
      exec(
        "UPDATE inventory SET quantity=2 WHERE item_id=4; UPDATE inventory SET quantity=1 WHERE item_id=4; UPDATE items SET name='A Sword' WHERE id=4; INSERT INTO inventory(user_id,item_id,quantity) VALUES(1,6,2)",
      );
      const fish = pending("fish");
      assert.equal(finish(weapons), "success");
      assert.equal(finish(gear), "empty");
      assert.equal(finish(fish), "success");
      assert.equal(gold(), 149);
      assert.equal(bulk.getBulkSale(buyer, weapons.id)?.lines[0].name, "Sword");
    },
  );
  await t.test(
    "atomic update, delete, credit and completion under aborted and skipped writes",
    () => {
      for (const target of [
        "UPDATE OF quantity ON inventory",
        "DELETE ON inventory",
        "UPDATE OF gold ON users",
        "UPDATE OF status ON commerce_orders",
      ]) {
        for (const failure of ["ABORT,'injected'", "IGNORE"]) {
          reset();
          exec(
            "UPDATE users SET equipped_weapon_id=4; UPDATE inventory SET quantity=2 WHERE item_id=4; INSERT INTO inventory(user_id,item_id,quantity) VALUES(1,5,1)",
          );
          const order = pending(),
            before = state();
          exec(
            `CREATE TRIGGER refuse BEFORE ${target} BEGIN SELECT RAISE(${failure}); END`,
          );
          try {
            assert.throws(() => finish(order));
          } finally {
            exec("DROP TRIGGER refuse");
          }
          assert.deepEqual(state(), before);
          assert.equal(status(order.id), "pending");
          assert.equal(finish(order), "success");
          assert.equal(gold(), 145);
          assert.equal(sword(), order.lines[0].stackId);
          assert.equal(finish(order), "success");
          assert.equal(gold(), 145);
        }
      }
    },
  );
  await t.test(
    "independent SQLite connections serialize duplicate submissions, cancellation and stock changes",
    async () => {
      reset();
      const start = count();
      const review = { review: form(), category: "weapon" };
      const [id, duplicate] = await raceOrders(buyer, review, review);
      assert.equal(id, duplicate);
      assert.equal(count(), start + 1);
      const action = (order: string) => ({
        order,
        action: "confirm",
        category: "weapon",
      });
      assert.deepEqual(await raceOrders(buyer, action(id), action(id)), [
        "success",
        "success",
      ]);
      assert.equal(gold(), 135);
      assert.equal(sword(), undefined);
      reset();
      const second = pending();
      const results = await raceOrders(buyer, action(second.id), {
        ...action(second.id),
        action: "cancel",
      });
      const won = status(second.id) === "completed";
      assert.deepEqual(
        results,
        won ? ["success", "success"] : ["invalid", "cancelled"],
      );
      assert.equal(gold(), won ? 135 : 125);
      reset();
      const third = pending();
      const [outcome, updated] = await raceOrders(buyer, action(third.id), {
        stock: true,
      });
      assert.deepEqual(
        [outcome, updated, gold()],
        status(third.id) === "completed"
          ? ["success", "0", 135]
          : ["changed", "1", 125],
      );
    },
  );

  await t.test("empty, unsafe, 256 lines and exact UTF-8 byte boundary", () => {
    reset();
    const start = count();
    assert.equal(open("fish"), "empty");
    exec("UPDATE inventory SET quantity=9007199254740992 WHERE item_id=4");
    assert.equal(open(), "invalid");
    exec("UPDATE inventory SET quantity=9007199254740991 WHERE item_id=4");
    assert.equal(open(), "overflow");
    exec(
      "UPDATE inventory SET quantity=1 WHERE item_id=4; UPDATE items SET sell_price=9007199254740992 WHERE id=4",
    );
    assert.equal(open(), "invalid");
    reset();
    exec(`WITH RECURSIVE n(i) AS (VALUES(1) UNION ALL SELECT i+1 FROM n WHERE i<256)
 INSERT INTO items(name,type,sell_price,description) SELECT 'Test '||i,'weapon',1,'Test' FROM n;
 INSERT INTO inventory(user_id,item_id,quantity) SELECT 1,id,1 FROM items WHERE id>6;`);
    assert.equal(open(), "large");
    assert.equal(count(), start);
    exec("DELETE FROM inventory WHERE item_id=7");
    const order = pending();
    assert.equal(order.lines.length, 256);
    const length = sqlite
      .prepare(
        "SELECT length(CAST(snapshot AS BLOB)) FROM commerce_orders WHERE id=?",
      )
      .pluck();
    let padding = 65536 - Number(length.get(order.id));
    const rename = sqlite.prepare("UPDATE items SET name=? WHERE id=?");
    for (const line of order.lines) {
      const extra = Math.min(padding, 200);
      rename.run(
        line.name + "é".repeat(Math.floor(extra / 2)) + "x".repeat(extra % 2),
        line.itemId,
      );
      padding -= extra;
    }
    assert.equal(padding, 0);
    const full = pending();
    assert.equal(length.get(full.id), 65536);
    exec("UPDATE items SET name=name||'x' WHERE id=4");
    assert.equal(open(), "large");
    assert.equal(count(), start + 2);
    assert.equal(gold(), 125);
    assert.equal(finish(full), "success");
    assert.equal(gold(), 390);
  });
  await t.test(
    "mixed history, owner recovery, replacement sign-in and damaged neighbors",
    async () => {
      reset();
      const login = { email: "mira@example.test", password: "test password" };
      const first = await reviewWeapon();
      await act(first.order);
      reset();
      const other = await reviewWeapon();
      const purchase = await review();
      await confirm(purchase);
      const history = await get(store + "/recent");
      assert.match(history, /Purchase receipt/);
      assert.match(history, /Bulk sale receipt/);
      assert.match(history, /Older transactions/);
      assert.match(await get(store + "/recent?page=2"), /Newer transactions/);
      const before = state();
      await post("/logout", {});
      assert.equal((await act(other.order)).headers.get("location"), "/");
      setCookie(
        await post("/signup", {
          ...login,
          name: "Nora",
          email: "nora@example.test",
          passwordConfirmation: login.password,
          avatarModel: "female",
        }),
      );
      assert.match(location(await act(first.order)), /err=invalid/);
      assert.match(location(await act(other.order)), /err=invalid/);
      assert.doesNotMatch(await get(store + "/recent"), /Sword|receipt 1/);
      await post("/logout", {});
      setCookie(await post("/login", login));
      assert.match(location(await act(other.order)), /err=invalid/);
      assert.equal(status(other.order), "pending");
      assert.equal(location(await act(first.order)), first.url);
      assert.match(await get(first.url), /Sale complete/);
      assert.deepEqual(state(), before);
      for (const snapshot of [
        "{",
        '{"version":2}',
        JSON.stringify({
          version: 1,
          category: "weapon",
          total: 10,
          lines: [{ itemId: 4, quantity: 1, price: 10, name: "Sword" }],
        }),
      ]) {
        sqlite
          .prepare("UPDATE commerce_orders SET snapshot=? WHERE id=?")
          .run(snapshot, first.order);
        assert.match(location(await act(first.order)), /err=invalid/);
        const page = await get(store + "/recent");
        assert.match(page, /receipt is unavailable/);
        assert.match(page, /Purchase receipt/);
        assert.deepEqual(state(), before);
      }
      await post("/logout", {});
    },
  );
  await t.test(
    "initiation, pending and receipt deadlines, bounded cleanup and purged requests",
    (t) => {
      reset();
      const minute = 60000;
      let now = Date.now() + 8 * 86400000;
      t.mock.method(Date, "now", () => now);
      const token = form();
      now += 30 * minute - 1;
      const late = open("weapon", token);
      if (typeof late === "string") throw Error(late);
      now++;
      assert.equal(status(late.id), "pending");
      assert.equal(finish(late), "success");
      const completed = now;
      reset();
      const expired = form();
      const reviews = Array.from({ length: 21 }, () => pending());
      const stale = reviews[0];
      const damaged = reviews[1];
      sqlite
        .prepare(
          "UPDATE commerce_orders SET snapshot=json_set(snapshot,'$.version',2) WHERE id=?",
        )
        .run(damaged.id);
      now += 30 * minute;
      assert.equal(finish(stale), "invalid");
      const prior = count();
      assert.equal(open("weapon", expired), "expired");
      assert.ok(prior - count() <= 16);
      for (let i = 0; i < 3; i++) pending();
      assert.equal(status(stale.id), undefined);
      assert.equal(
        sqlite
          .prepare("SELECT isolated FROM commerce_orders WHERE id=?")
          .pluck()
          .get(damaged.id),
        1,
      );
      const preserved = state();
      now = completed + 7 * 86400000 - 1;
      assert.equal(finish(late), "success");
      now++;
      assert.equal(finish(late), "invalid");
      pending();
      assert.equal(status(late.id), undefined);
      assert.equal(open("weapon", token), "expired");
      assert.deepEqual(state(), preserved);
    },
  );
});
