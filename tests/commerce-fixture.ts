import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { Worker } from "node:worker_threads";

export async function startShop(cleanup: AsyncDisposableStack) {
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
  async function post(
    route: string,
    fields: Record<string, string> | URLSearchParams,
  ) {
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

export async function raceOrders(
  buyer: import("../src/services/commerce/orders").Buyer,
  ...actions: object[]
) {
  const gate = new Int32Array(new SharedArrayBuffer(4));
  const workers = actions.map(
    (action) =>
      new Worker(
        `
        require(require("node:worker_threads").workerData.loader);
        const {parentPort,workerData:w}=require("node:worker_threads");
        const shop=require(w.root+"/src/services/commerce/purchases.ts");
        const {db}=require(w.root+"/src/db/index.ts");
        const manual=require(w.root+"/src/services/commerce/manual-sales.ts");
        const bulk=require(w.root+"/src/services/commerce/bulk-sales.ts");
        parentPort.postMessage("ready");
        if(Atomics.wait(w.gate,0,0,10000)==="timed-out")throw Error("race timeout");
        const a=w.action;
        let result;
if(a.manual){
 result=a.review?manual.reviewManualSale(w.buyer,a.review,a.items):manual.finishManualSale(w.buyer,a.order,a.action);
}else if(a.stock){
          result=db.$client.prepare("UPDATE inventory SET quantity=quantity+1 WHERE user_id=1 AND item_id=4").run().changes.toString();
        }else if(a.category){
          result=a.review
            ? bulk.reviewBulkSale(w.buyer,a.category,a.review)
            : bulk.finishBulkSale(w.buyer,a.order,a.category,a.action);
        }else{
          result=a.review
            ? shop.reviewPurchase(w.buyer,a.review,[{itemId:1,quantity:1}])
            : shop.finishPurchase(w.buyer,a.order,a.action);
        }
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
