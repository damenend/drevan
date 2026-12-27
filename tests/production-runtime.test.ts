import assert from "node:assert/strict";
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { request as httpRequest } from "node:http";
import { createServer } from "node:net";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import argon2 from "argon2";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { mineralDeposits, shovel } from "../src/db/ruins-mining-catalog";
import { getGameDate } from "../src/utils/game-date";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

const root = path.resolve(__dirname, "..");
const tsx = pathToFileURL(require.resolve("tsx")).href;
const player = {
  name: "Alpha Adventurer",
  email: "alpha@example.test",
  password: "disposable test password",
  passwordConfirmation: "disposable test password",
};

async function findLoopbackPort() {
  const reservation = createServer().listen(0, "127.0.0.1");
  await once(reservation, "listening");
  const { port } = reservation.address() as AddressInfo;
  await new Promise<void>((resolve, reject) => {
    reservation.close((error) => (error ? reject(error) : resolve()));
  });
  return port;
}

function startApplication(appArgs: string[], env: NodeJS.ProcessEnv) {
  return spawn(process.execPath, appArgs, {
    cwd: env.DOTENV_CONFIG_PATH && path.dirname(env.DOTENV_CONFIG_PATH),
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });
}

async function waitForListening(child: ChildProcess, address: string) {
  let output = "";
  return new Promise<string>((resolve, reject) => {
    const timeout = setTimeout(() => fail("Startup timed out"), 5000);
    function fail(message: string) {
      clearTimeout(timeout);
      reject(new Error(`${message}\n${output}`));
    }
    child.once("error", reject);
    child.once("exit", (code) => fail(`App exited with ${code}`));
    child.stderr?.on("data", (chunk) => {
      output += chunk;
    });
    child.stdout?.on("data", (chunk) => {
      output += chunk;
      if (output.includes(`Server running at ${address}`)) {
        clearTimeout(timeout);
        resolve(output);
      }
    });
  });
}

async function stopApplication(child?: ChildProcess) {
  if (!child?.pid || child.exitCode !== null || child.signalCode !== null)
    return;
  const exit = once(child, "exit");
  child.kill("SIGTERM");
  await exit;
}

function getCookie(response: { headers: Headers }) {
  const header = response.headers.get("set-cookie");
  assert.ok(header);
  assert.match(header, /; Secure(?:;|$)/);
  assert.match(header, /; HttpOnly(?:;|$)/);
  assert.match(header, /; SameSite=Lax(?:;|$)/);
  assert.match(header, /; Expires=/);
  return header.split(";")[0];
}

test("production binds to loopback and preserves an isolated character and session across process restarts", async (t) => {
  const directory = mkdtempSync(path.join(tmpdir(), "drevan-production-"));
  let child: ChildProcess | undefined;
  let game: Database.Database | undefined;
  let sessions: Database.Database | undefined;
  t.after(async () => {
    await stopApplication(child);
    game?.close();
    sessions?.close();
    rmSync(directory, { recursive: true, force: true });
  });

  let appArgs = ["--import", tsx, path.join(root, "src/app.ts")];
  if (process.env.DREVAN_TEST_COMPILED === "1") {
    // Exercise deployment output in a directory without source modules.
    cpSync(path.join(root, "dist"), path.join(directory, "dist"), {
      recursive: true,
    });
    for (const folder of ["public", "node_modules"]) {
      symlinkSync(path.join(root, folder), path.join(directory, folder), "dir");
    }
    appArgs = [path.join(directory, "dist/app.js")];
  }

  const port = await findLoopbackPort();
  const env = {
    ...process.env,
    NODE_ENV: "production",
    HOST: "127.0.0.1",
    PORT: String(port),
    DATABASE_URL: path.join(directory, "persistent-game.sqlite"),
    SESSION_DB_PATH: path.join(directory, "private-sessions.sqlite"),
    SESSION_SECRET: "disposable-production-session-secret",
    ENABLE_DEV_ADMIN: "true",
    DOTENV_CONFIG_PATH: path.join(directory, ".env"),
    // The source-mode child starts outside the repository.
    TSX_TSCONFIG_PATH: path.join(root, "tsconfig.json"),
  };
  const base = `http://127.0.0.1:${port}`;
  const publicOrigin = "https://drevan.example.test";
  game = new Database(env.DATABASE_URL);
  game.pragma("foreign_keys = ON");
  migrate(drizzle(game), { migrationsFolder: path.join(root, "drizzle") });
  function refreshCatalog(databasePath = env.DATABASE_URL) {
    const seed = spawnSync(
      process.execPath,
      ["--import", tsx, path.join(root, "src/db/seed.ts")],
      {
        cwd: directory,
        env: { ...env, DATABASE_URL: databasePath },
        encoding: "utf8",
        timeout: 5000,
      },
    );
    assert.equal(seed.status, 0, seed.stderr);
  }
  refreshCatalog();
  assert.equal(game.prepare("PRAGMA foreign_key_check").all().length, 0);

  const unmigrated = path.join(directory, "unmigrated.sqlite");
  new Database(unmigrated).close();
  const unseeded = path.join(directory, "unseeded.sqlite");
  const emptyCatalog = new Database(unseeded);
  try {
    migrate(drizzle(emptyCatalog), {
      migrationsFolder: path.join(root, "drizzle"),
    });
    emptyCatalog
      .prepare("INSERT INTO items (name, description, type) VALUES (?, ?, ?)")
      .run("Murkfin", "Fixture with the wrong item type", "material");
  } finally {
    emptyCatalog.close();
  }
  for (const [overrides, message] of [
    [{ SESSION_SECRET: " " }, /Set SESSION_SECRET/],
    [{ NODE_ENV: "prod" }, /NODE_ENV must be/],
    [{ SESSION_DB_PATH: "" }, /Set SESSION_DB_PATH to an absolute path/],
    [{ DATABASE_URL: unmigrated }, /Run yarn db:migrate against DATABASE_URL/],
    [
      { DATABASE_URL: unseeded },
      /missing or invalid \(.*Murkfin.*\).*Run yarn db:seed against DATABASE_URL/,
    ],
    [{ HOST: "0.0.0.0" }, /HOST must be a loopback address/],
    [{ PORT: "0" }, /PORT must be a whole number/],
    [
      { DATABASE_URL: "relative.sqlite" },
      /Set DATABASE_URL to the absolute path/,
    ],
    [
      { DATABASE_URL: path.join(directory, "missing.sqlite") },
      /Could not open DATABASE_URL/,
    ],
    [{ SESSION_DB_PATH: env.DATABASE_URL }, /must be a different file/],
    [
      {
        SESSION_DB_PATH: path.join(
          directory,
          "missing-parent",
          "sessions.sqlite",
        ),
      },
      /Could not initialize SESSION_DB_PATH/,
    ],
  ] as const) {
    const result = spawnSync(process.execPath, appArgs, {
      cwd: directory,
      env: { ...env, ...overrides },
      encoding: "utf8",
      timeout: 5000,
    });
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stderr, message);
  }

  game
    .prepare(
      "UPDATE items SET rarity = 'common' WHERE fishing_key = 'thermal-ray'",
    )
    .run();
  const invalidFishing = spawnSync(process.execPath, appArgs, {
    cwd: directory,
    env,
    encoding: "utf8",
    timeout: 5000,
  });
  assert.equal(invalidFishing.status, 1, invalidFishing.stderr);
  assert.match(invalidFishing.stderr, /Fishing content catalog is unavailable/);
  assert.match(
    invalidFishing.stderr,
    /Invalid fishing item metadata for thermal-ray/,
  );
  refreshCatalog();

  game
    .prepare(
      "UPDATE items SET equipment_modifiers = '[]' WHERE name = 'Phasewalker Mantle'",
    )
    .run();
  const invalidGear = spawnSync(process.execPath, appArgs, {
    cwd: directory,
    env,
    encoding: "utf8",
    timeout: 5000,
  });
  assert.equal(invalidGear.status, 1, invalidGear.stderr);
  assert.match(invalidGear.stderr, /missing or invalid \(Phasewalker Mantle\)/);
  refreshCatalog();

  async function request(
    route: string,
    {
      cookie,
      body,
      origin = publicOrigin,
      https = true,
      forwardedFor,
    }: {
      cookie?: string;
      body?: object;
      origin?: string;
      https?: boolean;
      forwardedFor?: string;
    } = {},
  ) {
    const headers: Record<string, string> = {};
    if (https) {
      // Model the Host and scheme supplied by the adjacent TLS terminator.
      headers["x-forwarded-proto"] = "https";
      headers.host = new URL(publicOrigin).host;
    }
    if (forwardedFor) headers["x-forwarded-for"] = forwardedFor;
    if (cookie) headers.cookie = cookie;
    const payload = body ? JSON.stringify(body) : undefined;
    if (payload) {
      if (origin) headers.origin = origin;
      headers["content-type"] = "application/json";
      headers["content-length"] = String(Buffer.byteLength(payload));
    }
    return new Promise<{
      status: number | undefined;
      headers: Headers;
      html: string;
    }>((resolve, reject) => {
      const req = httpRequest(
        base + route,
        {
          method: body ? "POST" : "GET",
          headers,
          signal: AbortSignal.timeout(5000),
        },
        async (res) => {
          try {
            res.setEncoding("utf8");
            let html = "";
            for await (const chunk of res) html += chunk;
            const headers = new Headers();
            for (const [key, value] of Object.entries(res.headers)) {
              if (value !== undefined) headers.set(key, String(value));
            }
            resolve({ status: res.statusCode, headers, html });
          } catch (error) {
            reject(error);
          }
        },
      );
      req.on("error", reject);
      req.end(payload);
    });
  }

  const miningItemNames = [
    shovel.name,
    ...Object.values(mineralDeposits).map(({ material }) => material.name),
  ];
  // R2.5 uses the same schema and catalog apart from these new items.
  const deleteItem = game.prepare("DELETE FROM items WHERE name = ?");
  for (const name of miningItemNames) {
    assert.equal(deleteItem.run(name).changes, 1);
  }
  const staleMiningCatalog = spawnSync(process.execPath, appArgs, {
    cwd: directory,
    env,
    encoding: "utf8",
    timeout: 5000,
  });
  assert.equal(staleMiningCatalog.status, 1, staleMiningCatalog.stderr);
  assert.ok(
    staleMiningCatalog.stderr.includes(
      `Required game catalog items are missing or invalid (${miningItemNames.join(", ")}). Run yarn db:seed against DATABASE_URL.`,
    ),
    staleMiningCatalog.stderr,
  );
  refreshCatalog();

  child = startApplication(appArgs, env);
  const startup = await waitForListening(child, base);
  if (process.env.DREVAN_TEST_COMPILED === "1") {
    const identity = JSON.parse(
      readFileSync(path.join(directory, "dist/build-identity.json"), "utf8"),
    );
    const { version } = JSON.parse(
      readFileSync(path.join(root, "package.json"), "utf8"),
    );
    assert.equal(identity.version, version);
    const expectedCommit = identity.commit
      ? `commit ${identity.commit}`
      : "commit unavailable";
    assert.ok(
      startup.split("\n").includes(`Drevan ${version} (${expectedCommit})`),
    );
  } else {
    assert.ok(startup.includes("Drevan (source mode)"));
  }
  const home = await request("/", { https: false });
  assert.equal(home.status, 200);
  assert.match(home.html, /<title>Log in \| Drevan<\/title>/);
  assert.match(home.html, /<form action="\/login" method="POST">/);
  if (process.env.DREVAN_TEST_COMPILED === "1") {
    for (const name of [
      "driftwater",
      "page-accessibility",
      "ruins-map",
      "signup",
      "store",
    ]) {
      const asset = await request(`/js/${name}.js`);
      assert.equal(asset.status, 200, name);
      assert.match(
        asset.headers.get("content-type") ?? "",
        /^(?:text|application)\/javascript\b/,
      );
    }
  }
  const denied = await request("/signup", {
    body: player,
    https: false,
    origin: base,
  });
  assert.equal(denied.status, 403, denied.html);
  assert.equal(denied.headers.get("set-cookie"), null);
  assert.match(denied.html, /<title>Access denied \| Drevan<\/title>/);
  assert.match(denied.html, /<a href="\/">Return to the homepage<\/a>/);
  assert.doesNotMatch(denied.html, /Log out/);
  assert.deepEqual(game.prepare("SELECT count(*) AS count FROM users").get(), {
    count: 0,
  });

  const signup = await request("/signup", { body: player });
  assert.equal(signup.status, 302, signup.html);
  assert.equal(signup.headers.get("location"), "/game");
  const firstCookie = getCookie(signup);
  const row = game
    .prepare<[string], { id: number; password_hash: string }>(
      "SELECT id, password_hash FROM users WHERE email = ?",
    )
    .get(player.email);
  assert.ok(row);
  assert.match(row.password_hash, /^\$argon2id\$/);
  assert.ok(await argon2.verify(row.password_hash, player.password));
  const cookie = getCookie(
    await request("/login", { body: player, cookie: firstCookie }),
  );
  assert.notEqual(cookie, firstCookie);
  assert.equal(
    (await request("/game", { cookie: firstCookie })).headers.get("location"),
    "/",
  );

  const secondPlayer = {
    ...player,
    name: "Second Adventurer",
    email: "second@example.test",
  };
  const other = getCookie(await request("/signup", { body: secondPlayer }));
  const readPlayer = game.prepare(
    "SELECT id, gold, hp, exp, character_class, equipped_weapon_id, aptitude_luck, aptitude_revision, ruins_tile, ruins_revision, ruins_stats, ruins_state, ruins_summary FROM users WHERE email = ?",
  );
  const initial = readPlayer.get(player.email);
  const otherBefore = readPlayer.get(secondPlayer.email);
  const quarters = await request("/game", { cookie });
  assert.equal(quarters.status, 200);
  assert.equal(quarters.headers.get("cache-control"), "no-store");
  assert.doesNotMatch(quarters.html, /\/game\/admin/);
  for (const [route, title] of [
    ["/game/nexaris", "Nexaris"],
    ["/game/fishing", "The Driftwater"],
  ]) {
    const page = await request(route, { cookie });
    assert.equal(page.status, 200, route);
    assert.match(page.headers.get("cache-control") ?? "", /\bno-store\b/);
    assert.match(page.headers.get("content-type") ?? "", /^text\/html\b/);
    assert.ok(page.html.includes(`<title>${title} | Drevan</title>`));
    assert.doesNotMatch(page.html, /\/game\/admin/);
  }
  assert.equal((await request("/game/admin", { cookie })).status, 404);
  assert.equal(
    (await request("/game/admin", { cookie, body: { stats: { gold: 0 } } }))
      .status,
    404,
  );
  assert.equal(
    (
      await request("/game/training", {
        cookie,
        body: { level: 1 },
        origin: "",
      })
    ).status,
    403,
  );
  assert.deepEqual(readPlayer.get(player.email), initial);

  const sword = game
    .prepare<[], { id: number }>("SELECT id FROM items WHERE name = 'Sword +1'")
    .get()!;
  async function purchase(itemId: number) {
    const shop = await request("/game/store", { cookie });
    const review = /name="review" value="([^"]+)"/.exec(shop.html)?.[1];
    assert.ok(review);
    const result = await request("/game/store/review", {
      cookie,
      body: { review, items: { [`item-${itemId}`]: 1 } },
    });
    const url = result.headers.get("location")!;
    const order = new URL(url, base).searchParams.get("order");
    assert.ok(order);
    assert.match((await request(url, { cookie })).html, /Confirm purchase/);
    const receipt = await request("/game/store/confirm", {
      cookie,
      body: { order },
    });
    assert.equal(receipt.headers.get("location"), url);
    return { order, url };
  }
  const swordOrder = await purchase(sword.id);
  // Discard the manual confirmation response with spare copies still available.
  const fish = game
    .prepare<[], { id: number; sell_price: number }>(
      "SELECT id,sell_price FROM items WHERE name='Murkfin'",
    )
    .get()!;
  game.prepare("UPDATE items SET sell_price=2 WHERE id=?").run(fish.id);
  game.prepare("UPDATE users SET gold=125 WHERE id=?").run(row.id);
  const stackId = game
    .prepare("INSERT INTO inventory(user_id,item_id,quantity) VALUES (?,?,10)")
    .run(row.id, fish.id).lastInsertRowid;
  const manualState = () =>
    game
      .prepare(
        "SELECT gold,inventory.id,quantity FROM users JOIN inventory ON users.id=user_id WHERE user_id=? AND item_id=?",
      )
      .get(row.id, fish.id);
  const manualReview = async () => {
    const sell = await request("/game/store?view=sell&category=fish", {
      cookie,
    });
    const review = /name="review" value="([^"]+)"/.exec(sell.html)![1];
    const order = review.split(".")[0];
    const result = await request("/game/store/manual/review", {
      cookie,
      body: { review, items: { [`item-${fish.id}`]: 2 } },
    });
    const url = result.headers.get("location")!;
    assert.equal(url, "/game/store/manual?order=" + order);
    assert.match(
      (await request(url, { cookie })).html,
      /Murkfin × 2.*Confirm sale/,
    );
    return {
      url,
      confirm: () =>
        request("/game/store/manual/confirm", { cookie, body: { order } }),
    };
  };
  const firstManual = await manualReview();
  assert.deepEqual(manualState(), { gold: 125, id: stackId, quantity: 10 });
  await firstManual.confirm();
  // Restore the seeded catalog for production startup validation.
  game
    .prepare("UPDATE items SET sell_price=? WHERE id=?")
    .run(fish.sell_price, fish.id);
  const once = { gold: 129, id: stackId, quantity: 8 };
  assert.deepEqual(manualState(), once);
  await stopApplication(child);
  child = startApplication(appArgs, env);
  await waitForListening(child, base);
  assert.equal(
    (await firstManual.confirm()).headers.get("location"),
    firstManual.url,
  );
  assert.deepEqual(manualState(), once);
  game.prepare("UPDATE items SET sell_price=2 WHERE id=?").run(fish.id);
  const secondManual = await manualReview();
  assert.notEqual(secondManual.url, firstManual.url);
  await secondManual.confirm();
  const twice = { gold: 133, id: stackId, quantity: 6 };
  assert.deepEqual(manualState(), twice);
  game.prepare("UPDATE items SET sell_price=9 WHERE id=?").run(fish.id);
  assert.equal(
    (await firstManual.confirm()).headers.get("location"),
    firstManual.url,
  );
  assert.match(
    (await request(firstManual.url, { cookie })).html,
    /Manual sale receipt.*Murkfin × 2.*2 gold.*4 gold/,
  );
  assert.deepEqual(manualState(), twice);
  game
    .prepare("UPDATE items SET sell_price=? WHERE id=?")
    .run(fish.sell_price, fish.id);
  game.prepare("DELETE FROM inventory WHERE id=?").run(stackId);
  // Lose the response, replace the stack, then retry after a real restart.
  game.prepare("UPDATE users SET gold=125 WHERE id=?").run(row.id);
  const stack = () =>
    game
      .prepare(
        "SELECT id,quantity FROM inventory WHERE user_id=? AND item_id=?",
      )
      .get(row.id, sword.id);
  const originalStack = stack();
  const sell = await request("/game/store?view=sell&category=weapon", {
    cookie,
  });
  const bulk = /name="bulk" value="([^"]+)"/.exec(sell.html)![1];
  const saleUrl = (
    await request("/game/store/bulk/review?category=weapon", {
      cookie,
      body: { bulk },
    })
  ).headers.get("location")!;
  assert.match((await request(saleUrl, { cookie })).html, /Confirm sale/);
  const confirmSale = () =>
    request("/game/store/bulk/confirm?category=weapon", {
      cookie,
      body: { order: bulk.split(".")[0] },
    });
  await confirmSale();
  assert.equal(stack(), undefined);
  game
    .prepare("INSERT INTO inventory(user_id,item_id,quantity) VALUES (?,?,1)")
    .run(row.id, sword.id);
  const replacementStack = stack();
  assert.notDeepEqual(replacementStack, originalStack);
  const afterPurchase = readPlayer.get(player.email);
  await stopApplication(child);
  child = startApplication(appArgs, env);
  await waitForListening(child, base);
  assert.equal((await confirmSale()).headers.get("location"), saleUrl);
  assert.match(
    (await request(saleUrl, { cookie })).html,
    /Bulk sale receipt.*Sword \+1.*10 gold/,
  );
  assert.equal(
    game.prepare("SELECT gold FROM users WHERE id=?").pluck().get(row.id),
    135,
  );
  assert.deepEqual(stack(), replacementStack);
  assert.equal(
    (
      await request("/game/store/confirm", {
        cookie,
        body: { order: swordOrder.order },
      })
    ).headers.get("location"),
    swordOrder.url,
  );
  assert.match(
    (await request(swordOrder.url, { cookie })).html,
    /Purchase complete/,
  );
  assert.deepEqual(readPlayer.get(player.email), afterPurchase);
  assert.equal(
    game
      .prepare("SELECT quantity FROM inventory WHERE user_id=? AND item_id=?")
      .pluck()
      .get(row.id, sword.id),
    1,
  );
  assert.match(
    (
      await request("/game/inventory/equip", {
        cookie: other,
        body: { itemId: sword.id },
      })
    ).headers.get("location") ?? "",
    /do%20not%20have/,
  );
  assert.match(
    (
      await request("/game/inventory/equip", {
        cookie,
        body: { itemId: sword.id },
      })
    ).headers.get("location") ?? "",
    /Item%20equipped/,
  );
  assert.match(
    (
      await request("/game/inventory/protect?view=equipment", {
        cookie,
        body: { itemId: sword.id },
      })
    ).headers.get("location") ?? "",
    /protection=success/,
  );
  // Exercise the first eligible level before checking the class across restart.
  game.prepare("UPDATE users SET exp = 210 WHERE id = ?").run(row.id);
  assert.equal(
    (
      await request("/game/conclave", {
        cookie,
        body: { characterClass: "ranger" },
      })
    ).headers.get("location"),
    "/game/conclave?update=true",
  );
  assert.equal(
    (
      await request("/game/aptitudes/apply", {
        cookie,
        body: {
          kind: "allocate",
          revision: 0,
          luck: 1,
          dexterity: 0,
          endurance: 0,
        },
      })
    ).headers.get("location"),
    "/game?view=aptitudes&aptitude=allocated#aptitude-result",
  );
  await request("/game/training", { cookie, body: { level: 1 } });
  assert.equal(
    (await request("/game/training", { cookie: other })).headers.get(
      "location",
    ),
    "/game/arena",
  );
  assert.match(
    (await request("/game/training", { cookie })).html,
    /Battle summary/,
  );

  if (process.env.DREVAN_TEST_COMPILED === "1") {
    const fixtureGame = game;
    await t.test(
      "the prior build reads game and session writes from a compatible candidate",
      async () => {
        const candidate = path.join(directory, "candidate");
        const candidateDist = path.join(candidate, "dist");
        cpSync(path.join(directory, "dist"), candidateDist, {
          recursive: true,
        });
        symlinkSync(
          path.join(directory, "public"),
          path.join(candidate, "public"),
          "dir",
        );
        const fishingModule = path.join(
          candidateDist,
          "services/fishing-v2-cast.js",
        );
        const compiledFishing = readFileSync(fishingModule, "utf8");
        // Make the candidate hook a Grave Steel Serpent deterministically.
        const candidateFishing = compiledFishing.replace(
          /function fishingRandom\(\) \{[^}]+\}/u,
          "function fishingRandom() { return 0; }",
        );
        assert.notEqual(candidateFishing, compiledFishing);
        writeFileSync(fishingModule, candidateFishing);
        const buildIdentity = path.join(candidateDist, "build-identity.json");
        const identity = JSON.parse(readFileSync(buildIdentity, "utf8"));
        const fixtureCommit = "f".repeat(40);
        writeFileSync(
          buildIdentity,
          JSON.stringify({ ...identity, commit: fixtureCommit }),
        );

        fixtureGame
          .prepare(
            `
          INSERT INTO inventory (user_id, item_id, quantity)
          SELECT ?, id, 1 FROM items WHERE fishing_key IN ('simple-fishing-rod', 'iron-hook')
        `,
          )
          .run(row.id);
        fixtureGame
          .prepare(
            `
          INSERT INTO fishing_state (user_id, habitat_id, rod_id, hook_id, revision)
          VALUES (?, 'kinetic-reservoir', 'simple-fishing-rod', 'iron-hook', 2)
        `,
          )
          .run(row.id);
        const fishingState = fixtureGame.prepare(`
          SELECT habitat_id, revision, latest_receipt FROM fishing_state WHERE user_id = ?
        `);
        const before = fishingState.get(row.id);
        const characterBefore = readPlayer.get(player.email);
        await stopApplication(child);
        child = startApplication([path.join(candidateDist, "app.js")], env);
        assert.ok(
          (await waitForListening(child, base)).includes(
            `(commit ${fixtureCommit})`,
          ),
        );
        assert.equal((await request("/game", { cookie })).status, 200);
        assert.deepEqual(fishingState.get(row.id), before);

        const castForm = await request("/game/fishing", { cookie });
        const fishingScope = castForm.html.match(
          /name="fishingScope" value="([a-f0-9]{64})"/,
        )?.[1];
        assert.ok(fishingScope);
        const cast = await request("/game/fishing", {
          cookie,
          body: {
            fishingScope,
            habitat: "kinetic-reservoir",
            revision: 2,
            day: getGameDate(),
          },
        });
        assert.equal(cast.status, 303);
        assert.match(cast.headers.get("location") ?? "", /feedback=committed/);
        const after = fishingState.get(row.id);
        assert.partialDeepStrictEqual(after, {
          revision: 3,
          habitat_id: "kinetic-reservoir",
        });

        await stopApplication(child);
        refreshCatalog();
        assert.deepEqual(fishingState.get(row.id), after);
        child = startApplication(appArgs, env);
        const priorStartup = await waitForListening(child, base);
        assert.ok(
          priorStartup.includes(
            identity.commit
              ? `(commit ${identity.commit})`
              : "(commit unavailable)",
          ),
        );
        assert.equal((await request("/game", { cookie })).status, 200);
        const report = await request("/game/fishing", { cookie });
        assert.equal(report.status, 200);
        assert.match(report.html, /Hostile encounter: Grave Steel Serpent/u);
        assert.match(report.html, /value="engage"/u);
        assert.deepEqual(readPlayer.get(player.email), characterBefore);
        assert.deepEqual(fishingState.get(row.id), after);
        const release = await request("/game/fishing/encounter", {
          cookie,
          body: { revision: 3, decision: "release", fishingScope },
        });
        assert.equal(release.status, 303);
        const terminalPath = release.headers.get("location");
        assert.ok(terminalPath);
        const terminal = await request(terminalPath, { cookie });
        assert.match(terminal.html, /The creature was released unharmed/);
        assert.doesNotMatch(terminal.html, /value="engage"/);
        assert.deepEqual(readPlayer.get(player.email), characterBefore);
        assert.deepEqual(fixtureGame.pragma("integrity_check"), [
          { integrity_check: "ok" },
        ]);
        assert.deepEqual(fixtureGame.pragma("foreign_key_check"), []);
        sessions = new Database(env.SESSION_DB_PATH, { readonly: true });
        assert.deepEqual(sessions.pragma("integrity_check"), [
          { integrity_check: "ok" },
        ]);
        sessions.close();
        sessions = undefined;
      },
    );
  }

  const miningCatalog = [
    shovel,
    ...Object.values(mineralDeposits).map(({ material }) => material),
  ];
  const readCatalogItem = game.prepare(
    "SELECT id, image FROM items WHERE name = ?",
  );
  const miningRows = miningCatalog.map(({ name }) => readCatalogItem.get(name));
  assert.deepEqual(
    miningRows.map((row) => (row as { image: string }).image),
    miningCatalog.map(({ image }) => image),
  );
  assert.match(
    (await request("/game/store?category=other", { cookie })).html,
    /src="\/images\/shovel\.webp"/,
  );
  const shovelId = game
    .prepare("SELECT id FROM items WHERE name = 'Shovel'")
    .pluck()
    .get();
  game.prepare("UPDATE users SET gold = gold + 30 WHERE id = ?").run(row.id);
  await purchase(Number(shovelId));
  await request("/game/ruins/action", {
    cookie,
    body: { revision: 0, action: "enter" },
  });
  game
    .prepare(
      `
      UPDATE users SET ruins_state = json_set(ruins_state,
        '$.floors[0].enemies', json('[]'),
        '$.floors[0].discoveries', json('[{"id":"copper-deposit","tile":1,"claimed":false}]'))
      WHERE id = ?
    `,
    )
    .run(row.id);
  for (const [action, destination, revision] of [
    ["move", 1, 1],
    ["mine", undefined, 2],
    ["move", 2, 3],
    ["descend", undefined, 4],
  ] as const) {
    const response = await request("/game/ruins/action", {
      cookie,
      body: {
        action,
        ...(destination !== undefined && { destination }),
        revision,
      },
    });
    assert.equal(response.status, 303);
    if (action === "mine") {
      assert.match(response.headers.get("location") ?? "", /You\+recover/);
    }
  }
  assert.equal(
    game
      .prepare(
        `
    SELECT quantity FROM inventory JOIN items ON items.id = inventory.item_id
    WHERE user_id = ? AND items.name = 'Copper Ore'
  `,
      )
      .pluck()
      .get(row.id),
    2,
  );
  assert.equal(
    game
      .prepare(
        `
    SELECT json_extract(ruins_state, '$.floors[0].discoveries[0].claimed')
    FROM users WHERE id = ?
  `,
      )
      .pluck()
      .get(row.id),
    1,
  );
  const beforeRestart = readPlayer.get(player.email);
  assert.partialDeepStrictEqual(beforeRestart, {
    equipped_weapon_id: sword.id,
    aptitude_luck: 1,
    aptitude_revision: 1,
    ruins_tile: 1,
    ruins_revision: 5,
    character_class: "ranged",
  });
  const inventoryBefore = game
    .prepare(
      "SELECT id, item_id, quantity, protected FROM inventory WHERE user_id = ? ORDER BY item_id",
    )
    .all(row.id);
  assert.ok(inventoryBefore.length >= 4);
  assert.ok(
    inventoryBefore.some((stack) => {
      const item = stack as { item_id: number; protected: number };
      return item.item_id === sword.id && item.protected === 1;
    }),
  );
  assert.deepEqual(readPlayer.get(secondPlayer.email), otherBefore);
  const registry = await request("/game/users", { cookie: other });
  assert.match(registry.html, /Alpha Adventurer/);
  for (const privateValue of [player.email, row.password_hash, cookie]) {
    assert.ok(!registry.html.includes(privateValue));
  }

  await stopApplication(child);
  // Upgrade a pre-R2.7a copy of this active save and use the same session cookie.
  const migrationFolder = path.join(root, "drizzle");
  const legacyFolder = path.join(directory, "legacy-migrations");
  mkdirSync(path.join(legacyFolder, "meta"), { recursive: true });
  const journal = JSON.parse(
    readFileSync(path.join(migrationFolder, "meta/_journal.json"), "utf8"),
  );
  function migrateUntil(database: Database.Database, before: string) {
    const pendingMigration = journal.entries.findIndex(
      ({ tag }: { tag: string }) => tag === before,
    );
    assert.ok(pendingMigration > 0);
    const entries = journal.entries.slice(0, pendingMigration);
    for (const { tag } of entries) {
      cpSync(
        path.join(migrationFolder, tag + ".sql"),
        path.join(legacyFolder, tag + ".sql"),
      );
    }
    writeFileSync(
      path.join(legacyFolder, "meta/_journal.json"),
      JSON.stringify({ ...journal, entries }),
    );
    migrate(drizzle(database), { migrationsFolder: legacyFolder });
  }
  const upgradePath = path.join(directory, "upgrade.sqlite");
  const upgrade = new Database(upgradePath);
  try {
    upgrade.pragma("foreign_keys = ON");
    migrateUntil(upgrade, "0029_inventory_protection");
    upgrade.prepare("ATTACH DATABASE ? AS fixture").run(env.DATABASE_URL);
    upgrade.exec(`
      INSERT INTO items (
        id, name, description, price, sell_price, type, effect, effect_value,
        image, level, required_class, rarity, fishing_key
      )
      SELECT id, name, description, price, sell_price, type, effect, effect_value,
        image, level, required_class, rarity, fishing_key FROM fixture.items;
      INSERT INTO users SELECT * FROM fixture.users;
      INSERT INTO inventory (id, user_id, item_id, quantity)
        SELECT id, user_id, item_id, quantity FROM fixture.inventory;
      INSERT INTO fishing_state SELECT * FROM fixture.fishing_state;
      INSERT INTO ruins_floor_unlocks SELECT * FROM fixture.ruins_floor_unlocks;
      DETACH DATABASE fixture;
    `);
    migrateUntil(upgrade, "0031_commerce_orders");
    const missingOrders = spawnSync(process.execPath, appArgs, {
      cwd: directory,
      env: { ...env, DATABASE_URL: upgradePath },
      encoding: "utf8",
      timeout: 5000,
    });
    assert.equal(missingOrders.status, 1);
    assert.match(missingOrders.stderr, /Run yarn db:migrate/);
    const saved = () => ({
      users: upgrade.prepare("SELECT * FROM users ORDER BY id").all(),
      inventory: upgrade.prepare("SELECT * FROM inventory ORDER BY id").all(),
      fishing: upgrade
        .prepare("SELECT * FROM fishing_state ORDER BY user_id")
        .all(),
    });
    const beforeOrders = saved();
    migrate(drizzle(upgrade), { migrationsFolder: migrationFolder });
    assert.deepEqual(saved(), beforeOrders);
    assert.deepEqual(
      upgrade.prepare("SELECT * FROM commerce_orders").all(),
      [],
    );
    assert.deepEqual(upgrade.pragma("integrity_check"), [
      { integrity_check: "ok" },
    ]);
    assert.deepEqual(
      upgrade
        .prepare(
          "SELECT id, item_id, quantity, protected FROM inventory WHERE user_id = ? ORDER BY item_id",
        )
        .all(row.id),
      inventoryBefore.map((item) => ({ ...(item as object), protected: 0 })),
    );
    assert.equal(upgrade.prepare("PRAGMA foreign_key_check").all().length, 0);
  } finally {
    upgrade.close();
  }
  refreshCatalog(upgradePath);
  child = startApplication(appArgs, { ...env, DATABASE_URL: upgradePath });
  await waitForListening(child, base);
  assert.match(
    (await request("/game/ruins", { cookie })).html,
    /id="ruins-floor">Floor 2[\s\S]*data-position="1"/,
  );
  assert.match(
    (
      await request("/game/inventory/protect", {
        cookie,
        body: { itemId: sword.id },
      })
    ).headers.get("location") ?? "",
    /^\/game\/ruins/,
  );
  await stopApplication(child);

  const setCatalogImage = game.prepare(
    "UPDATE items SET image = ? WHERE name = ?",
  );
  for (const { name } of miningCatalog) {
    setCatalogImage.run("/images/material-placeholder.webp", name);
  }
  refreshCatalog();
  assert.deepEqual(
    miningCatalog.map(({ name }) => readCatalogItem.get(name)),
    miningRows,
  );
  assert.equal(game.prepare("PRAGMA foreign_key_check").all().length, 0);
  child = startApplication(appArgs, env);
  await waitForListening(child, base);
  assert.deepEqual(readPlayer.get(player.email), beforeRestart);
  assert.deepEqual(
    game
      .prepare(
        "SELECT id, item_id, quantity, protected FROM inventory WHERE user_id = ? ORDER BY item_id",
      )
      .all(row.id),
    inventoryBefore,
  );
  assert.match(
    (await request("/game", { cookie })).headers.get("location") ?? "",
    /^\/game\/ruins/,
  );
  assert.match(
    (await request("/game/ruins", { cookie })).html,
    /id="ruins-floor">Floor 2[\s\S]*data-position="1"/,
  );
  assert.equal((await request("/game", { cookie: other })).status, 200);

  // Exercise the same catalog and authenticated saves with the PR #89 build
  // when a compiled rehearsal artifact is supplied.
  const fallback = process.env.DREVAN_TEST_R27B2_APP;
  if (fallback) {
    const gear = game.prepare<[string], { id: number }>(
      "SELECT id FROM items WHERE name = ?",
    );
    const rod = gear.get("Pulse Rod")!.id;
    const second = readPlayer.get(secondPlayer.email) as { id: number };
    game
      .prepare(
        "UPDATE users SET exp = 6300, character_class = 'caster', hp = 19, equipped_weapon_id = ? WHERE id = ?",
      )
      .run(rod, second.id);
    game
      .prepare(
        "INSERT INTO inventory (user_id, item_id, quantity, protected) VALUES (?, ?, 2, 1)",
      )
      .run(second.id, rod);
    const snapshot = () => ({
      players: game!.prepare("SELECT * FROM users ORDER BY id").all(),
      inventory: game!.prepare("SELECT * FROM inventory ORDER BY id").all(),
      catalog: game!.prepare("SELECT * FROM items ORDER BY id").all(),
      fishing: game!
        .prepare("SELECT * FROM fishing_state ORDER BY user_id")
        .all(),
    });
    const retained = snapshot();
    await stopApplication(child);
    refreshCatalog();
    refreshCatalog();
    assert.deepEqual(snapshot(), retained);
    child = startApplication([fallback], env);
    await waitForListening(child, base);
    const equipment = await request("/game?view=equipment", { cookie: other });
    assert.equal(equipment.status, 200);
    assert.match(equipment.html, /Pulse Rod/);
    assert.match(equipment.html, /\+5 pp Arcane Surge/);
    assert.match(
      (await request("/game/ruins", { cookie })).html,
      /id="ruins-floor">Floor 2/,
    );
    assert.deepEqual(snapshot(), retained);
    await stopApplication(child);
    child = startApplication(appArgs, env);
    await waitForListening(child, base);
  }

  sessions = new Database(env.SESSION_DB_PATH);
  const stored = sessions
    .prepare<[number], { id: string; expires_at: number }>(
      "SELECT id, expires_at FROM sessions WHERE json_extract(data, '$.userId') = ?",
    )
    .get(row.id)!;
  assert.ok(stored.expires_at > Date.now());
  sessions
    .prepare("UPDATE sessions SET expires_at = ? WHERE id = ?")
    .run(Date.now() - 1, stored.id);
  assert.equal(
    (await request("/game", { cookie })).headers.get("location"),
    "/",
  );
  await request("/logout", { cookie: other, body: {} });
  assert.equal(
    (await request("/game", { cookie: other })).headers.get("location"),
    "/",
  );
  assert.equal(
    sessions
      .prepare("SELECT COUNT(*) AS count FROM sessions WHERE id <> ?")
      .pluck()
      .get(stored.id),
    0,
  );

  await stopApplication(child);
  child = startApplication(appArgs, env);
  await waitForListening(child, base);
  assert.equal(
    sessions.prepare("SELECT count(*) FROM sessions").pluck().get(),
    0,
  );
  const resumed = await request("/login", { body: player });
  assert.equal(resumed.headers.get("location"), "/game/ruins");
  const resumedCookie = getCookie(resumed);
  game
    .prepare(
      `
    UPDATE users SET exp = 5148000, hp = 100, ruins_tile = 47,
      ruins_state = json_set(ruins_state, '$.floors[1].enemies', json('[{"enemyId":"containment-architect","tile":48}]'))
    WHERE id = ?
  `,
    )
    .run(row.id);
  const discovery = await request("/game/ruins/action", {
    cookie: resumedCookie,
    body: { action: "move", destination: 48, revision: 5 },
  });
  assert.equal(discovery.status, 303);
  assert.match(
    (await request("/game/ruins", { cookie: resumedCookie })).html,
    /Boss · The Containment Architect/,
  );
  const engage = await request("/game/ruins/action", {
    cookie: resumedCookie,
    body: { action: "engage", revision: 6 },
  });
  assert.equal(engage.status, 303);
  assert.match(
    (await request("/game/ruins", { cookie: resumedCookie })).html,
    /Architect&#x27;s Core/,
  );
  assert.doesNotMatch(
    (await request("/game/ruins", { cookie: resumedCookie })).html,
    />Engage</,
  );
  game
    .prepare(
      `
    UPDATE users SET hp = 1, exp = 0, ruins_tile = 1, ruins_state = json_set(ruins_state, '$.floors[1].discoveries', json('[]'), '$.floors[1].enemies', json(?))
    WHERE id = ?
  `,
    )
    .run(JSON.stringify([{ enemyId: "resonance-drone", tile: 2 }]), row.id);
  const defeat = await request("/game/ruins/action", {
    cookie: resumedCookie,
    body: { action: "move", destination: 2, revision: 7 },
  });
  assert.equal(defeat.headers.get("location"), "/game/ruins/summary");
  const terminalSave = readPlayer.get(player.email);
  assert.partialDeepStrictEqual(terminalSave, {
    ruins_tile: null,
    ruins_state: null,
    ruins_stats: null,
  });
  await stopApplication(child);
  child = startApplication(appArgs, env);
  await waitForListening(child, base);
  const terminal = await request("/game/ruins/summary", {
    cookie: resumedCookie,
  });
  assert.match(terminal.html, /Expedition ended in defeat/);
  assert.match(terminal.html, /Final encounter on Floor 2/);
  assert.match(terminal.html, /Resonance Drone/);
  assert.match(terminal.html, /src="\/images\/copper-ore\.webp"/);
  assert.deepEqual(readPlayer.get(player.email), terminalSave);
  assert.deepEqual(
    game.prepare("SELECT user_id, boss_id FROM ruins_boss_victories").all(),
    [{ user_id: row.id, boss_id: "containment-architect" }],
  );
  assert.match(
    terminal.html,
    /Special encounters defeated[\s\S]*The Containment Architect/,
  );
  assert.deepEqual(
    game
      .prepare("SELECT floor_id FROM ruins_floor_unlocks WHERE user_id = ?")
      .all(row.id),
    [{ floor_id: "floor-2" }],
  );
  game.prepare("DELETE FROM users WHERE id = ?").run(row.id);
  const replacement = await request("/login", {
    cookie: resumedCookie,
    body: secondPlayer,
  });
  assert.equal(replacement.headers.get("location"), "/game", replacement.html);
  assert.notEqual(getCookie(replacement), resumedCookie);
  assert.equal(
    (await request("/game", { cookie: resumedCookie })).headers.get("location"),
    "/",
  );
  assert.equal(
    sessions
      .prepare(
        "SELECT count(*) FROM sessions WHERE json_extract(data, '$.userId') = ?",
      )
      .pluck()
      .get(row.id),
    0,
  );

  await t.test(
    "login limits attempts per client behind the proxy",
    async () => {
      const client = "100.64.0.10";
      for (let attempt = 1; attempt <= 10; attempt++) {
        const response = await request("/login", {
          forwardedFor: `192.0.2.${attempt}, ${client}`,
          body: {
            email: `unknown-${attempt}@example.test`,
            password: secondPlayer.password,
          },
        });
        assert.equal(response.status, 401);
      }
      const limited = await request("/login", {
        forwardedFor: client,
        body: secondPlayer,
      });
      assert.equal(limited.status, 429);
      assert.ok(Number(limited.headers.get("retry-after")) > 0);
      assert.match(limited.html, /Too many requests/);
      assert.equal(limited.headers.get("set-cookie"), null);
      assert.equal((await request("/", { forwardedFor: client })).status, 200);

      const otherClient = await request("/login", {
        forwardedFor: "100.64.0.11",
        body: secondPlayer,
      });
      assert.equal(otherClient.headers.get("location"), "/game");
      assert.ok(getCookie(otherClient));
    },
  );

  await t.test(
    "homepage shares a request limit across auth views",
    async () => {
      const client = "100.64.0.12";
      for (let attempt = 0; attempt < 120; attempt++) {
        const route = attempt % 2 ? "/" : "/?view=register";
        assert.equal(
          (await request(route, { forwardedFor: client })).status,
          200,
        );
      }
      const limited = await request("/?view=register", {
        forwardedFor: client,
      });
      assert.equal(limited.status, 429);
      assert.ok(Number(limited.headers.get("retry-after")) > 0);
      assert.equal(
        (await request("/", { forwardedFor: "100.64.0.13" })).status,
        200,
      );
    },
  );
});
