import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { Worker } from "node:worker_threads";

async function startShop(cleanup: AsyncDisposableStack) {
  const directory = mkdtempSync(path.join(tmpdir(), "drevan-purchases-"));
  cleanup.defer(() => rmSync(directory, { recursive: true, force: true }));
  const originalDirectory = process.cwd();
  process.chdir(directory);
  cleanup.defer(() => process.chdir(originalDirectory));

  // Isolate dotenv, the game database and the in-memory session before app imports.
  const originalEnv = process.env;
  const databasePath = path.join(directory, "game.sqlite");
  process.env = {
    ...originalEnv,
    NODE_ENV: "test",
    HOST: "127.0.0.1",
    PORT: "3000",
    SESSION_SECRET: "disposable-commerce-test",
    SESSION_DB_PATH: "",
    DATABASE_URL: databasePath,
  };
  cleanup.defer(() => {
    process.env = originalEnv;
  });

  const sqlite = new Database(databasePath);
  cleanup.defer(() => {
    sqlite.close();
  });
  sqlite.pragma("foreign_keys = ON");
  migrate(drizzle(sqlite), {
    migrationsFolder: path.resolve(__dirname, "../drizzle"),
  });
  sqlite.exec(`
    INSERT INTO items (name, description, type, effect, effect_value, level)
    VALUES ('Lesser Potion', 'Starter', 'consumable', 'heal', 10, NULL),
           ('Revival Potion', 'Starter', 'consumable', 'revive', 1, NULL),
           ('Shovel', 'Tool', 'gathering-tool', NULL, NULL, NULL);
    UPDATE items SET price = CASE id WHEN 1 THEN 5 WHEN 2 THEN 25 ELSE 30 END;
  `);
  const { db } = await import("../src/db/index.js");
  cleanup.defer(() => {
    db.$client.close();
  });

  const { app } = await import("../src/app.js");
  const server = cleanup.use(app.listen(0, "127.0.0.1"));
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const origin = `http://127.0.0.1:${address.port}`;

  let cookie = "";
  async function post(route: string, fields: Record<string, string>) {
    const response = await fetch(origin + route, {
      method: "POST",
      redirect: "manual",
      headers: { origin, cookie },
      body: new URLSearchParams(fields),
    });
    return Object.assign(response, { html: await response.text() });
  }

  const signup = await post("/signup", {
    name: "Mira",
    email: "mira@example.test",
    avatarModel: "female",
    password: "test password",
    passwordConfirmation: "test password",
  });
  assert.equal(signup.headers.get("location"), "/game");
  const session = signup.headers.get("set-cookie");
  assert.ok(session);
  cookie = session.split(";")[0];

  sqlite.exec(
    "UPDATE users SET gold=125; UPDATE inventory SET protected=1 WHERE item_id=1",
  );
  async function get(route: string) {
    const response = await fetch(origin + route, {
      headers: { cookie },
      redirect: "manual",
    });
    assert.equal(response.status, 200);
    return response.text();
  }
  async function token() {
    const review = /name="review" value="([^"]+)"/.exec(
      await get("/game/store"),
    )?.[1];
    assert.ok(review);
    return review;
  }
  const one = { "items[item-1]": "1" };
  async function review(fields: Record<string, string> = one) {
    const request = await token();
    const response = await post("/game/store/review", {
      review: request,
      ...fields,
    });
    const order = request.split(".")[0];
    assert.equal(
      response.headers.get("location"),
      "/game/store?order=" + order,
    );
    return order;
  }
  function confirm(order: string) {
    return post("/game/store/confirm", { order });
  }
  function state() {
    return sqlite
      .prepare(
        "SELECT gold,quantity,protected FROM users JOIN inventory ON users.id=user_id WHERE user_id=1 AND item_id=1",
      )
      .get();
  }
  function count() {
    return sqlite
      .prepare("SELECT count(*) FROM commerce_orders")
      .pluck()
      .get() as number;
  }
  function status(id: string) {
    return sqlite
      .prepare("SELECT status FROM commerce_orders WHERE id=?")
      .pluck()
      .get(id);
  }
  return {
    sqlite,
    databasePath,
    post,
    get,
    token,
    review,
    confirm,
    state,
    status,
    count,
    one,
    setCookie(response: Response) {
      const value = response.headers.get("set-cookie");
      assert.ok(value);
      cookie = value.split(";")[0];
    },
  };
}

test("a funded retry, a deliberate repeat and recovery after later play", async (t) => {
  await using cleanup = new AsyncDisposableStack();
  const {
    post,
    get,
    token,
    review,
    confirm,
    state,
    status,
    count,
    sqlite,
    one,
    setCookie,
    databasePath,
  } = await startShop(cleanup);

  await t.test("native duplicate review and confirmation", async () => {
    const request = await token();
    const order = request.split(".")[0];
    const url = "/game/store?order=" + order;
    const submit = () =>
      post("/game/store/review", {
        review: request,
        ...one,
        "items[item-2]": "",
      });
    await post("/game/store", one);
    const malformed: Record<string, string>[] = [
      { review: request + "x", ...one },
      { review: request, "items[item-1]": "9007199254740992" },
      { review: request, "items[item-01]": "1" },
      { review: request, "items[item-1]": "0" },
    ];
    for (const fields of malformed) {
      assert.match(
        (await post("/game/store/review", fields)).headers.get("location")!,
        /err=/,
      );
    }
    assert.equal(
      (await post("/game/store/confirm", { order: "not-an-order" })).status,
      400,
    );
    assert.doesNotMatch(
      await get("/game/store?purchased=1"),
      /Purchase complete/,
    );
    assert.equal(count(), 0);
    for (const result of await Promise.all([submit(), submit()]))
      assert.equal(result.headers.get("location"), url);
    assert.equal(count(), 1);
    assert.match(await get(url), /Confirm purchase/);
    assert.equal(
      (await post("/game/store/confirm", { order, ...one })).status,
      400,
    );
    assert.match(
      (
        await post("/game/store/review", {
          review: request,
          "items[item-1]": "2",
        })
      ).headers.get("location")!,
      /err=invalid/,
    );
    assert.deepEqual(state(), { gold: 125, quantity: 3, protected: 1 });
    await confirm(order); // Discard the redirect.
    for (const retry of await Promise.all([confirm(order), confirm(order)]))
      assert.equal(retry.headers.get("location"), url);
    assert.equal(status(order), "completed");
    assert.deepEqual(state(), { gold: 120, quantity: 4, protected: 1 });
    const next = await review();
    assert.notEqual(next, order);
    await Promise.all([confirm(next), confirm(next)]);
    assert.equal(count(), 2);
    assert.deepEqual(state(), { gold: 115, quantity: 5, protected: 1 });
    assert.match(await get("/game/store/recent"), /Lesser Potion/);
  });

  await t.test("terminal refusals, edits and cancellation", async () => {
    const before = state();
    for (const [change, restore] of [
      [
        "UPDATE items SET price=4 WHERE id=1",
        "UPDATE items SET price=5 WHERE id=1",
      ],
      [
        "UPDATE items SET price=6 WHERE id=1",
        "UPDATE items SET price=5 WHERE id=1",
      ],
      [
        "UPDATE items SET price=NULL WHERE id=1",
        "UPDATE items SET price=5 WHERE id=1",
      ],
      ["UPDATE users SET gold=0", "UPDATE users SET gold=115"],
      [
        "UPDATE inventory SET quantity=9007199254740991 WHERE item_id=1",
        "UPDATE inventory SET quantity=5 WHERE item_id=1",
      ],
    ]) {
      const order = await review();
      sqlite.exec(change);
      await confirm(order);
      assert.equal(status(order), "rejected");
      sqlite.exec(restore);
      await confirm(order);
      assert.deepEqual(state(), before);
    }
    for (const action of ["cancel", "edit"]) {
      const order = await review();
      const response = await post("/game/store/" + action, { order });
      if (action === "edit")
        assert.match(
          await get(response.headers.get("location")!),
          /id="item-1"[^>]*value="1"/,
        );
      await confirm(order);
      assert.equal(status(order), "cancelled");
      assert.deepEqual(state(), before);
    }
  });

  await t.test(
    "corrections use live prices and keep only available lines",
    async () => {
      const original = await review({
        "items[item-1]": "3",
        "items[item-2]": "1",
      });
      const before = state();
      sqlite.exec("UPDATE users SET gold=0");
      const refusal = await confirm(original);
      assert.equal(status(original), "rejected");
      const url = refusal.headers.get("location")!;
      assert.match(await get(url), /id="item-1"[^>]*value="3"/);
      sqlite.exec(
        "UPDATE users SET gold=115; UPDATE items SET price=7 WHERE id=1; UPDATE items SET price=NULL WHERE id=2",
      );
      const html = await get(url);
      assert.match(html, /data-price="7"/);
      assert.match(html, /Revival Potion<\/strong>.*Unavailable/);
      assert.doesNotMatch(html, /name="items\[item-2\]"/);
      const reviewToken = /name="review" value="([^"]+)"/.exec(html)![1];
      const edited = await post("/game/store/review", {
        review: reviewToken,
        editing: original,
        ...one,
      });
      assert.match(
        await get(edited.headers.get("location")!),
        /Lesser Potion × 1.*7 gold/,
      );
      assert.deepEqual(state(), before);
      sqlite.exec(
        "UPDATE items SET price=5 WHERE id=1; UPDATE items SET price=25 WHERE id=2",
      );
    },
  );

  await t.test(
    "a first invalid quote still opens the correction editor",
    async () => {
      const order = await review({ ...one, "items[item-2]": "1" });
      sqlite.exec("UPDATE items SET price=NULL WHERE id=2");
      const page = await get((await confirm(order)).headers.get("location")!);
      assert.equal(status(order), "rejected");
      assert.match(page, /This purchase could not be completed/);
      assert.match(page, /id="item-1"[^>]*value="1"/);
      assert.match(page, /Revival Potion<\/strong>.*Unavailable/);
      sqlite.exec("UPDATE items SET price=25 WHERE id=2");
    },
  );

  await t.test(
    "stale actions stay on the cancelled order through refresh",
    async () => {
      sqlite.exec(
        "UPDATE users SET gold=125; UPDATE inventory SET quantity=3 WHERE item_id=1",
      );
      const initial = count();
      const original = await review({ "items[item-1]": "2" });
      const edit = await post("/game/store/edit", { order: original });
      const editor = await get(edit.headers.get("location")!);
      const request = /name="review" value="([^"]+)"/.exec(editor)![1];
      const replacement = request.split(".")[0];
      const reviewed = await post("/game/store/review", {
        review: request,
        editing: original,
        "items[item-1]": "3",
      });
      const url = "/game/store?order=" + replacement;
      assert.equal(reviewed.headers.get("location"), url);
      assert.match(await get(url), /Lesser Potion × 3.*15 gold/);

      for (const phase of ["pending", "completed"]) {
        if (phase === "completed") {
          for (let attempt = 0; attempt < 2; attempt++) {
            assert.equal(
              (await confirm(replacement)).headers.get("location"),
              url,
            );
            assert.match(
              await get(url),
              /Purchase complete\..*Lesser Potion × 3.*15 gold/,
            );
          }
        }
        for (const action of ["confirm", "cancel", "edit"]) {
          const response = await post("/game/store/" + action, {
            order: original,
          });
          const location = response.headers.get("location")!;
          assert.equal(location, "/game/store?order=" + original);
          for (let visit = 0; visit < 2; visit++) {
            const html = await get(location);
            assert.match(
              html,
              /id="purchase-result".*This order is unavailable/,
            );
            assert.doesNotMatch(
              html,
              /Confirm purchase|Purchase complete|Purchase details|data-purchase-editor/,
            );
            assert.equal(status(original), "cancelled");
            assert.equal(status(replacement), phase);
            assert.equal(count(), initial + 2);
            assert.deepEqual(
              state(),
              phase === "pending"
                ? { gold: 125, quantity: 3, protected: 1 }
                : { gold: 110, quantity: 6, protected: 1 },
            );
          }
        }
      }
      sqlite.exec(
        "UPDATE users SET gold=115; UPDATE inventory SET quantity=5 WHERE item_id=1",
      );
    },
  );

  await t.test(
    "an expired initiation preserves safe input without extending the pending deadline",
    async (t) => {
      let now = Date.now();
      t.mock.method(Date, "now", () => now);
      const stale = await token();
      const receipts = () =>
        sqlite
          .prepare(
            "SELECT id FROM commerce_orders WHERE status='completed' ORDER BY id",
          )
          .all();
      const saved = state();
      const before = receipts();
      now += 30 * 60000;
      const retry = await post(
        "/game/store/review?category=consumables&eligible=1",
        { review: stale, "items[item-1]": "3", price: "1" },
      );
      assert.match(retry.html, /This form has expired/);
      assert.match(retry.html, /id="item-1"[^>]*data-price="5"[^>]*value="3"/);
      assert.match(retry.html, /review\?category=consumables&amp;eligible=1/);
      assert.equal(status(stale.split(".")[0]), undefined);
      assert.deepEqual(receipts(), before);
      assert.deepEqual(state(), saved);
      const fresh = /name="review" value="([^"]+)"/.exec(retry.html)![1];
      assert.notEqual(fresh.split(".")[0], stale.split(".")[0]);
      now += 60000;
      const response = await post("/game/store/review", {
        review: fresh,
        ...one,
      });
      const id = fresh.split(".")[0];
      assert.equal(response.headers.get("location"), "/game/store?order=" + id);
      assert.equal(
        sqlite
          .prepare("SELECT expires_at FROM commerce_orders WHERE id=?")
          .pluck()
          .get(id),
        now + 30 * 60000,
      );
      await post("/game/store/cancel", { order: id });
    },
  );

  await t.test("aborted and skipped writes roll back all lines", async (t) => {
    t.mock.method(console, "error", () => {});
    for (const target of [
      "INSERT ON inventory WHEN NEW.item_id=2",
      "UPDATE ON commerce_orders WHEN NEW.status='completed'",
    ]) {
      for (const failure of ["IGNORE", "ABORT,'injected'"]) {
        const request = await token();
        const fields = { "items[item-2]": "1", ...one };
        const order = request.split(".")[0];
        for (const items of [fields, { ...one, "items[item-2]": "1" }]) {
          const result = await post("/game/store/review", {
            review: request,
            ...items,
          });
          assert.equal(
            result.headers.get("location"),
            "/game/store?order=" + order,
          );
        }
        const saved = () =>
          sqlite
            .prepare(
              "SELECT gold,item_id,quantity FROM users JOIN inventory ON users.id=user_id WHERE user_id=1",
            )
            .all();
        const before = saved();
        sqlite.exec(
          `CREATE TRIGGER fail_write BEFORE ${target} BEGIN SELECT RAISE(${failure}); END`,
        );
        try {
          assert.equal((await confirm(order)).status, 500);
          assert.equal(status(order), "pending");
          assert.deepEqual(saved(), before);
        } finally {
          sqlite.exec("DROP TRIGGER fail_write");
        }
        sqlite.exec("UPDATE users SET gold=125");
        await confirm(order);
        assert.equal(status(order), "completed");
        const after = saved();
        await confirm(order);
        assert.deepEqual(saved(), after);
      }
    }
  });

  await t.test(
    "independent SQLite connections serialize duplicate and competing actions",
    async () => {
      const { purchaseBuyer, purchaseForm } =
        await import("../src/services/purchases.js");
      const buyer = purchaseBuyer(1, "worker");
      type Action =
        { review: string } | { order: string; action: "confirm" | "edit" };
      async function race(...actions: Action[]) {
        const gate = new Int32Array(new SharedArrayBuffer(4));
        const workers = actions.map(
          (action) =>
            new Worker(
              `
        require(require("node:worker_threads").workerData.loader);
        const {parentPort,workerData:w}=require("node:worker_threads");
        const shop=require(w.root+"/src/services/purchases.ts");
        const {db}=require(w.root+"/src/db/index.ts");
        parentPort.postMessage("ready");
        if(Atomics.wait(w.gate,0,0,10000)==="timed-out")throw Error("race timeout");
        const a=w.action;
        const result=a.review?shop.reviewPurchase(w.buyer,a.review,[{itemId:1,quantity:1}]):shop.finishPurchase(w.buyer,a.order,a.action);
        db.$client.close();
        parentPort.postMessage(typeof result==="string"?result:result.id);
      `,
              {
                eval: true,
                env: process.env,
                workerData: {
                  loader: require.resolve("tsx/cjs"),
                  action,
                  gate,
                  buyer,
                  root: path.resolve(__dirname, ".."),
                },
              },
            ),
        );
        try {
          await Promise.all(workers.map((w) => once(w, "message")));
          const results = workers.map((w) => once(w, "message"));
          Atomics.store(gate, 0, 1);
          Atomics.notify(gate, 0);
          return (await Promise.all(results)).map(([value]) => value as string);
        } finally {
          await Promise.all(workers.map((w) => w.terminate()));
        }
      }
      assert.equal(process.env.DATABASE_URL, databasePath);
      const before = count();
      const request = purchaseForm(buyer);
      const [order, duplicate] = await race(
        { review: request },
        { review: request },
      );
      assert.equal(order, duplicate);
      assert.equal(count(), before + 1);
      const submit = (order: string) => ({ order, action: "confirm" as const });
      const gold = () =>
        sqlite
          .prepare("SELECT gold FROM users WHERE id=1")
          .pluck()
          .get() as number;
      const qty = () =>
        sqlite
          .prepare(
            "SELECT quantity FROM inventory WHERE user_id=1 AND item_id=1",
          )
          .pluck()
          .get() as number;
      const initial = qty();
      assert.deepEqual(await race(submit(order), submit(order)), [
        "success",
        "success",
      ]);
      assert.equal(qty(), initial + 1);
      for (const available of [10, 5]) {
        sqlite.exec("UPDATE users SET gold=10");
        const [a, b] = await race(
          { review: purchaseForm(buyer) },
          { review: purchaseForm(buyer) },
        );
        assert.notEqual(a, b);
        sqlite.prepare("UPDATE users SET gold=?").run(available);
        const start = qty();
        assert.deepEqual(
          (await race(submit(a), submit(b))).sort(),
          available === 10 ? ["success", "success"] : ["gold", "success"],
        );
        assert.equal(gold(), 0);
        assert.equal(qty(), start + available / 5);
      }
      sqlite.exec("UPDATE users SET gold=30");
      const [pending] = await race({ review: purchaseForm(buyer) });
      const start = qty();
      const results = await race(submit(pending), {
        order: pending,
        action: "edit",
      });
      const won = status(pending) === "completed";
      assert.deepEqual(
        results,
        won ? ["success", "success"] : ["unavailable", "edit"],
      );
      assert.equal(gold(), won ? 25 : 30);
      assert.equal(qty(), start + Number(won));
    },
  );

  await t.test(
    "receipt survives exhausted funds, permanent ownership and a replacement sign-in",
    async () => {
      sqlite.exec("UPDATE users SET gold=35");
      const pending = await review();
      const tool = await review({ "items[item-3]": "1" });
      await confirm(tool);
      assert.match(
        (
          await post("/game/store/review", {
            review: await token(),
            "items[item-3]": "1",
          })
        ).headers.get("location")!,
        /err=owned/,
      );
      await confirm(await review());
      assert.equal(
        sqlite.prepare("SELECT gold FROM users WHERE id=1").pluck().get(),
        0,
      );
      sqlite.exec("UPDATE items SET price=NULL,name='Changed tool' WHERE id=3");
      const before = state();
      const url = "/game/store?order=" + tool;
      assert.equal((await confirm(tool)).headers.get("location"), url);
      assert.match(await get(url), /Shovel/);
      assert.deepEqual(state(), before);
      assert.equal(
        sqlite
          .prepare("SELECT quantity FROM inventory WHERE item_id=3")
          .pluck()
          .get(),
        1,
      );
      const broken = await token();
      const brokenId = broken.split(".")[0];
      sqlite.exec("UPDATE users SET gold=5 WHERE id=1");
      await post("/game/store/review", { review: broken, ...one });
      await confirm(brokenId);
      sqlite
        .prepare(
          "UPDATE commerce_orders SET snapshot=json_set(snapshot,'$.total',99) WHERE id=?",
        )
        .run(brokenId);
      const history = await get("/game/store/recent");
      assert.match(history, /receipt is unavailable/);
      assert.match(history, /Shovel/);
      assert.match(
        await get((await confirm(brokenId)).headers.get("location")!),
        /This order is unavailable/,
      );
      assert.equal((await get("/game")).includes("The Quarters"), true);
      const beforeLogout = state();
      const oldForm = await token();
      await post("/logout", {});
      assert.equal((await confirm(pending)).headers.get("location"), "/");
      setCookie(
        await post("/signup", {
          name: "Nora",
          email: "nora@example.test",
          avatarModel: "female",
          password: "test password",
          passwordConfirmation: "test password",
        }),
      );
      const foreign = await post("/game/store/review", {
        review: oldForm,
        "items[item-1]": "77",
      });
      assert.match(foreign.headers.get("location")!, /err=invalid/);
      assert.doesNotMatch(foreign.html, /value="77"/);
      assert.doesNotMatch(await get(url), /Purchase complete|Shovel/);
      assert.doesNotMatch(await get("/game/store/recent"), /Shovel/);
      await confirm(pending);
      setCookie(
        await post("/login", {
          email: "mira@example.test",
          password: "test password",
        }),
      );
      sqlite.exec("UPDATE users SET gold=5 WHERE id=1");
      await confirm(pending);
      assert.equal(status(pending), "pending");
      assert.match(await get(url), /Shovel/);
      sqlite.exec("UPDATE users SET gold=0 WHERE id=1");
      assert.deepEqual(state(), beforeLogout);
    },
  );

  await t.test(
    "deadlines, bounded cleanup and isolated damaged receipts",
    async (t) => {
      const shop = await import("../src/services/purchases.js");
      const buyer = shop.purchaseBuyer(1, "clock");
      let now = Date.now() + 8 * 86400000;
      t.mock.method(Date, "now", () => now);
      sqlite.exec("UPDATE users SET gold=1000 WHERE id=1");
      const create = () => {
        const review = shop.purchaseForm(buyer);
        const order = shop.reviewPurchase(buyer, review, [
          { itemId: 1, quantity: 1 },
        ]);
        assert.ok(typeof order !== "string");
        return { id: order.id, review };
      };
      const finish = (id: string) => shop.finishPurchase(buyer, id, "confirm");
      const receipt = create();
      const expired = create();
      const damaged = [
        "{",
        '{"version":2}',
        '{"version":1,"lines":[],"total":0}',
      ].map((snapshot) => {
        const { id } = create();
        assert.equal(finish(id), "success");
        sqlite
          .prepare("UPDATE commerce_orders SET snapshot=? WHERE id=?")
          .run(snapshot, id);
        assert.equal(finish(id), "unavailable");
        return id;
      });
      for (let i = 0; i < 20; i++) create();
      now += 30 * 60000 - 1;
      assert.equal(finish(receipt.id), "success");
      assert.ok(shop.getPurchase(buyer, expired.id));
      now++;
      assert.equal(finish(expired.id), "unavailable");
      const before = count();
      create();
      assert.equal(count(), before - 16 + 1);
      assert.equal(
        shop.reviewPurchase(buyer, expired.review, [
          { itemId: 1, quantity: 1 },
        ]),
        "expired",
      );
      assert.equal(status(expired.id), undefined);
      assert.equal(finish(expired.id), "unavailable");
      assert.equal(shop.recentPurchases(1, 1).filter(Boolean).length, 1);
      now += 7 * 86400000 - 2;
      assert.equal(finish(receipt.id), "success");
      now++;
      assert.equal(finish(receipt.id), "unavailable");
      create();
      assert.equal(status(receipt.id), undefined);
      for (const id of damaged) assert.equal(status(id), "completed");
      assert.deepEqual(sqlite.pragma("integrity_check"), [
        { integrity_check: "ok" },
      ]);
      assert.deepEqual(sqlite.pragma("foreign_key_check"), []);
    },
  );
});
