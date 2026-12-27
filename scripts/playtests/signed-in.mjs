import { withCastRandom } from "../fixtures/fishing-draws.mjs";
import { expectTrade } from "./commerce.mjs";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { runExtendedJourneys } from "./extended-journeys.mjs";

const root = path.resolve(import.meta.dirname, "../..");
const require = createRequire(import.meta.url);
const {
  getProgression,
} = require("../../src/services/character/progression.ts");
const { seededRandom } = require("../fixtures/seeded-random.ts");
if (import.meta.main) await main();
async function main() {
  const directory = mkdtempSync(path.join(tmpdir(), "drevan-v27-"));
  const originalRandom = Math.random;
  let server;
  let sqlite;

  try {
    Object.assign(process.env, {
      NODE_ENV: "test",
      HOST: "127.0.0.1",
      PORT: "3000",
      SESSION_SECRET: "disposable-v27-playtest",
      DATABASE_URL: path.join(directory, "game.sqlite"),
      SESSION_DB_PATH: "",
      DOTENV_CONFIG_PATH: path.join(directory, ".env"),
    });
    const setup = new Database(process.env.DATABASE_URL);
    try {
      migrate(drizzle(setup), { migrationsFolder: path.join(root, "drizzle") });
    } finally {
      setup.close();
    }
    require("../../src/db/seed.ts");
    sqlite = require("../../src/db/index.ts").db.$client;
    const {
      getEffectiveStats,
    } = require("../../src/services/inventory/equipment.ts");
    const { RUINS_SIZE } = require("../../src/services/ruins/map.ts");
    server = require("../../src/app.ts").app.listen(0, "127.0.0.1");
    await once(server, "listening");
    const origin = `http://127.0.0.1:${server.address().port}`;

    const readPlayer = sqlite.prepare("SELECT * FROM users WHERE email = ?");
    const item = sqlite.prepare("SELECT * FROM items WHERE name = ?");
    const itemName = sqlite
      .prepare("SELECT name FROM items WHERE id = ?")
      .pluck();
    const readInventory = sqlite.prepare(`
    SELECT items.id, items.name, items.type, items.sell_price, inventory.quantity
    FROM inventory JOIN items ON items.id = inventory.item_id
    WHERE inventory.user_id = ? ORDER BY items.name
  `);

    async function createPlayer(name, seed, { replayAptitudes = true } = {}) {
      Math.random = seededRandom(seed);
      const email = `${name.toLowerCase().replaceAll(" ", "-")}@example.test`;
      const password = "disposable progression fixture";
      let cookie;
      let requests = 0;
      async function request(route, data) {
        requests++;
        const response = await fetch(origin + route, {
          redirect: "manual",
          headers: {
            ...(cookie && { cookie }),
            ...(data && { origin, "content-type": "application/json" }),
          },
          ...(data && { method: "POST", body: JSON.stringify(data) }),
        });
        const issued = response.headers.get("set-cookie");
        if (issued) cookie = issued.split(";")[0];
        assert.ok(
          response.status < 400,
          `${route} returned ${response.status}`,
        );
        return {
          status: response.status,
          location: response.headers.get("location"),
          html: await response.text(),
        };
      }

      const state = () => readPlayer.get(email);
      const inventory = () => readInventory.all(state().id);
      const hasItem = (name) =>
        inventory().find((entry) => entry.name === name)?.quantity ?? 0;
      const level = () => getProgression(state().exp).level;

      async function trade(selection, selling) {
        const store = "/game/store";
        const route = selling ? store + "/manual" : store;
        const form = await request(store + (selling ? "?view=sell" : ""));
        const review = /name="review" value="([^"]+)"/.exec(form.html)?.[1];
        assert.ok(review);
        const order = review.split(".")[0];
        const url = route + "?order=" + order;
        const { items, check } = expectTrade(
          sqlite,
          state().id,
          selection,
          selling,
        );
        const result = await request(route + "/review", { review, items });
        assert.equal(result.status, 303);
        assert.equal(result.location, url);
        const { html } = await request(url);
        check(html, order, false);
        assert.ok(html.includes('action="' + route + "/confirm"));
        for (let attempt = 0; attempt < 2; attempt++) {
          const receipt = await request(route + "/confirm", { order });
          assert.equal(receipt.status, 303);
          assert.equal(receipt.location, url);
          check((await request(url)).html, order, true);
        }
      }
      const buy = (purchase) => trade(purchase, false);

      async function equip(name) {
        const response = await request("/game/inventory/equip", {
          itemId: item.get(name).id,
        });
        assert.match(response.location ?? "", /Item%20equipped/);
      }

      async function sell(...types) {
        const sale = inventory().filter((entry) => types.includes(entry.type));
        if (!sale.length) return { gold: 0, items: [] };
        const previous = state().gold;
        await trade(
          Object.fromEntries(
            sale.map(({ name, quantity }) => [name, quantity]),
          ),
          true,
        );
        return {
          gold: state().gold - previous,
          items: sale.map(({ name, quantity }) => ({ name, quantity })),
        };
      }

      async function aptitudes(points) {
        const change = points
          ? { kind: "allocate", luck: 0, dexterity: 0, endurance: 0, ...points }
          : { kind: "reset" };
        const body = { ...change, revision: state().aptitude_revision };
        const review = await request("/game/aptitudes/review", body);
        assert.match(review.html, /Review aptitude (allocation|reset)/);
        const result = await request("/game/aptitudes/apply", body);
        assert.match(result.location ?? "", /aptitude=(allocated|reset)/);
        if (replayAptitudes) {
          const replay = await request("/game/aptitudes/apply", body);
          assert.match(replay.location ?? "", /aptitude=stale/);
        }
      }

      async function selectClass(characterClass) {
        const response = await request("/game/conclave", { characterClass });
        assert.equal(response.location, "/game/conclave?update=true");
      }

      const maxHp = () => {
        const player = state();
        return getEffectiveStats({
          id: player.id,
          exp: player.exp,
          characterClass: player.character_class,
          equippedWeaponId: player.equipped_weapon_id,
          equippedArmorId: player.equipped_armor_id,
          equippedAccessoryId: player.equipped_accessory_id,
        }).maxHp;
      };

      const training = {
        fights: 0,
        wins: 0,
        defeats: 0,
        xp: 0,
        gold: 0,
        hpLost: 0,
        potionGold: 0,
        potions: 0,
        sanctumGold: 0,
      };
      async function usePotion() {
        const previous = state().hp;
        const response = await request("/game/inventory/use", {
          itemId: item.get("Lesser Potion").id,
        });
        assert.match(
          decodeURIComponent(response.location ?? ""),
          /Restored \d+ HP/,
        );
        return state().hp - previous;
      }

      async function sanctum() {
        const previous = state().gold;
        if (state().hp === 0) {
          const revived = await request("/game/hospital/revive", {});
          assert.match(revived.location ?? "", /revived=/);
        }
        if (state().hp < maxHp()) {
          const result = await request("/game/hospital/heal", {});
          assert.match(result.location ?? "", /healed=/);
        }
        assert.equal(state().hp, maxHp());
        return previous - state().gold;
      }

      async function train(dummy, preferPotions = false) {
        const before = state();
        const response = await request("/game/training", { level: dummy });
        assert.equal(response.location, "/game/training");
        const report = await request(response.location);
        assert.match(report.html, /Battle summary/);
        const after = state();
        training.fights++;
        training.wins += Number(after.exp > before.exp);
        training.defeats += Number(after.hp === 0);
        training.xp += after.exp - before.exp;
        training.gold += after.gold - before.gold;
        training.hpLost += before.hp - after.hp;
        if (preferPotions && after.hp > 0 && maxHp() - after.hp >= 10) {
          if (!hasItem("Lesser Potion")) {
            await buy({ "Lesser Potion": 1 });
            training.potionGold += item.get("Lesser Potion").price;
          }
          await usePotion();
          training.potions++;
        }
        training.sanctumGold += await sanctum();
      }

      async function trainTo(target, preferPotions = false) {
        for (let tries = 0; level() < target && tries < 240; tries++) {
          await train(
            level() === 1 ? 1 : Math.min(10, level() + 1),
            preferPotions,
          );
        }
        assert.equal(level(), target);
      }

      async function expeditionAction(action, destination) {
        const revision = state().ruins_revision;
        const result = await request("/game/ruins/action", {
          action,
          revision,
          destination,
        });
        assert.match(result.location ?? "", /^\/game\/ruins/);
        const page = await request(result.location);
        return { ...result, html: page.html, revision };
      }

      async function starterKit(withBand = false) {
        await buy({
          "Sword +1": 1,
          "Armor +1": 1,
          ...(withBand && { "Wayfarer Band": 1 }),
        });
        await equip("Sword +1");
        await equip("Armor +1");
        if (withBand) await equip("Wayfarer Band");
      }

      const signedUp = await request("/signup", {
        name,
        email,
        password,
        passwordConfirmation: password,
        avatarModel: "female",
      });
      assert.equal(signedUp.location, "/game");
      assert.equal(level(), 1);
      assert.equal(state().gold, 125);
      return {
        state,
        request,
        inventory,
        seed,
        hasItem,
        level,
        maxHp,
        starterKit,
        buy,
        equip,
        sell,
        aptitudes,
        selectClass,
        train,
        trainTo,
        training,
        usePotion,
        sanctum,
        expeditionAction,
        requests: () => requests,
      };
    }

    // The old daily net is retired. Use the same 50-cast budget at the Spring.
    async function fish(player) {
      const path = "/game/fishing";
      const initial = player.state();
      const rod = "Simple Fishing Rod",
        hook = "Iron Hook";
      await player.buy({ [rod]: 1, [hook]: 1 });
      const gear = initial.gold - player.state().gold;
      let { html } = await player.request(path);
      function field(name) {
        const value = new RegExp('name="' + name + '" value="([^"]+)"').exec(
          html,
        )?.[1];
        assert.ok(value, name);
        return value;
      }
      async function submit(route, fields, status) {
        const response = await player.request(route, {
          fishingScope: field("fishingScope"),
          revision: field("revision"),
          ...fields,
        });
        assert.equal(response.status, 303);
        const target = new URL(response.location, origin);
        assert.equal(target.pathname, path);
        assert.equal(target.searchParams.get("feedback"), status);
        html = (await player.request(response.location)).html;
      }
      await submit(
        path + "/setup",
        { rod: item.get(rod).id, hook: item.get(hook).id, bait: 0 },
        "selected",
      );
      const random = seededRandom(player.seed);
      let xp = 0,
        empty = 0,
        released = 0,
        sightings = 0;
      for (let i = 0; i < 50; i++) {
        const next = Number(field("revision")) + 1;
        assert.equal(field("habitat"), "nexaris-spring");
        await withCastRandom(random, () =>
          submit(
            path,
            { day: field("day"), habitat: field("habitat") },
            "committed",
          ),
        );
        const receipt = JSON.parse(
          sqlite
            .prepare("SELECT latest_receipt FROM fishing_state WHERE user_id=?")
            .pluck()
            .get(initial.id),
        );
        assert.equal(receipt.revision, next);
        const outcome = receipt.outcome;
        if (outcome.kind === "empty") empty++;
        else if (outcome.kind === "hostile") {
          await submit(
            path + "/encounter",
            { decision: "release" },
            "resolved",
          );
          released++;
        } else if (outcome.kind === "peaceful") {
          xp += outcome.xpEarned;
          sightings++;
        } else {
          assert.equal(outcome.kind, "caught");
          xp += outcome.xpEarned;
        }
      }
      assert.equal(player.state().exp - initial.exp, xp);
      const caught = player
        .inventory()
        .filter((entry) => entry.type === "fish");
      assert.equal(
        caught.reduce((sum, row) => sum + row.quantity, 0),
        50 - empty - released - sightings,
      );
      return { casts: 50, empty, released, sightings, xp, gear };
    }
    async function fishingRun(player) {
      return { ...(await fish(player)), ...(await player.sell("fish")) };
    }

    async function measuredStarterActivities() {
      for (const [name, seed, dummy] of [
        ["Cautious Drill", 2701, 1],
        ["Harder Drill", 2702, 4],
        ["Line Fishing", 2703, null],
      ]) {
        const player = await createPlayer(name, seed);
        await player.starterKit();
        const previous = player.requests();
        const started = performance.now();
        const result =
          dummy === null
            ? await fishingRun(player)
            : await (async () => {
                for (let round = 0; round < 12; round++)
                  await player.train(dummy);
                return {
                  dummy,
                  ...player.training,
                  net: player.training.gold - player.training.sanctumGold,
                };
              })();
        console.log(
          JSON.stringify({
            activity: name,
            seed,
            ...result,
            requests: player.requests() - previous,
            fixtureSeconds: Number(
              ((performance.now() - started) / 1000).toFixed(2),
            ),
          }),
        );
      }
    }

    // A fixed sweep uses only the grid and never peeks at enemy or cache locations.
    const route = Array.from({ length: RUINS_SIZE }, (_, row) =>
      Array.from(
        { length: RUINS_SIZE },
        (_, offset) =>
          row * RUINS_SIZE + (row % 2 ? RUINS_SIZE - 1 - offset : offset),
      ),
    )
      .flat()
      .slice(1);

    async function fullExpedition(player) {
      const started = performance.now();
      const requests = player.requests();
      const before = player.state();
      const potionsBefore = player.hasItem("Lesser Potion");
      const entry = await player.expeditionAction("enter");
      assert.match(entry.html, /data-position="0"/);
      const blocked = await player.request("/game/aptitudes/apply", {
        kind: "reset",
        revision: player.state().aptitude_revision,
      });
      assert.match(
        blocked.location ?? "",
        /Leave\+The\+Ruins\+to\+change\+aptitudes/,
      );
      let replayed = false;
      let used = 0;
      let restored = 0;
      let moves = 0;
      let lowestHP = player.state().hp;
      for (const tile of route) {
        const movement = await player.expeditionAction("move", tile);
        moves++;
        const after = player.state();
        lowestHP = Math.min(lowestHP, after.hp);
        if (!replayed && after.exp > before.exp) {
          const previous = player.inventory();
          await player.request("/game/ruins/action", {
            action: "move",
            revision: movement.revision,
            destination: tile,
          });
          assert.deepEqual(player.inventory(), previous);
          assert.equal(player.state().exp, after.exp);
          replayed = true;
        }
        if (after.ruins_tile === null) break;
        if (after.hp < Math.ceil(player.maxHp() * 0.7)) {
          if (!player.hasItem("Lesser Potion")) {
            await player.expeditionAction("recall");
            break;
          }
          restored += await player.usePotion();
          used++;
        }
      }
      if (player.state().ruins_tile !== null) {
        assert.equal(player.state().ruins_tile, 48);
        // Follow the explored right edge and the top row back out.
        for (const tile of [41, 34, 27, 20, 13, 6, 5, 4, 3, 2, 1, 0]) {
          await player.expeditionAction("move", tile);
          moves++;
        }
        const exit = await player.expeditionAction("exit");
        assert.match(exit.html, /Expedition complete/);
      }

      const summary = JSON.parse(player.state().ruins_summary);
      const potionsAfter = player.hasItem("Lesser Potion");
      const sale = await player.sell("material");
      const recoveryCost = await player.sanctum();
      const matches = summary.consumablesUsed.find(
        ({ name }) => name === "Lesser Potion",
      );
      assert.equal(used, matches?.quantity ?? 0);
      console.log(
        JSON.stringify({
          expedition: "Floor 1 sweep",
          moves,
          lowestHP,
          potionsBefore,
          potionsAfter,
          used,
          restored,
          recoveryCost,
          sale,
          requests: player.requests() - requests,
          fixtureSeconds: Number(
            ((performance.now() - started) / 1000).toFixed(2),
          ),
          ...summary,
        }),
      );
      assert.equal(summary.outcome, "exit");
      assert.equal(summary.tilesExplored, 49);
      assert.equal(summary.enemiesDefeated, 12);
      assert.ok(summary.clearBonus);
      assert.ok(replayed && used > 0);
    }

    if (process.argv.includes("--v28")) {
      await runExtendedJourneys({ createPlayer, item, itemName, route, fish });
    } else {
      await measuredStarterActivities();

      const ranger = await createPlayer("Progression Ranger", 2704);
      await ranger.starterKit(true);
      const milestones = () => {
        const player = ranger.state();
        console.log(
          JSON.stringify({
            level: ranger.level(),
            xp: player.exp,
            gold: player.gold,
            hp: player.hp,
            trainingFights: ranger.training.fights,
            armor: itemName.get(player.equipped_armor_id),
            weapon: itemName.get(player.equipped_weapon_id),
          }),
        );
      };
      milestones();
      await ranger.trainTo(2);
      await ranger.aptitudes({ dexterity: 1 });
      milestones();
      await ranger.trainTo(3);
      await ranger.selectClass("ranger");
      await ranger.buy({ "Patrol Longbow": 1, "Armor +2": 1 });
      await ranger.equip("Patrol Longbow");
      await ranger.equip("Armor +2");
      await ranger.aptitudes();
      await ranger.aptitudes({ luck: 2 });
      console.log(
        JSON.stringify({
          activity: "Ranger line with Luck 2",
          ...(await fishingRun(ranger)),
        }),
      );
      await ranger.aptitudes();
      await ranger.aptitudes({ dexterity: 1, endurance: 1 });
      const supplies = Math.max(0, 12 - ranger.hasItem("Lesser Potion"));
      if (supplies) await ranger.buy({ "Lesser Potion": supplies });
      milestones();
      await fullExpedition(ranger);

      // A second trip returns immediately after the first encounter.
      const beforeRetreat = ranger.state().exp;
      await ranger.expeditionAction("enter");
      for (const tile of route) {
        await ranger.expeditionAction("move", tile);
        if (ranger.state().exp > beforeRetreat) break;
      }
      const recall = await ranger.expeditionAction("recall");
      assert.match(recall.html, /Emergency extraction/);
      assert.equal(ranger.state().ruins_tile, null);
      const retreat = JSON.parse(ranger.state().ruins_summary);
      assert.equal(retreat.enemiesDefeated, 1);
      console.log(
        JSON.stringify({
          expedition: "Early Recall",
          ...retreat,
          recoveryCost: await ranger.sanctum(),
        }),
      );
      for (const [level, tier] of [
        [4, 3],
        [6, 4],
        [8, 5],
        [10, 6],
      ]) {
        await ranger.trainTo(level, true);
        await ranger.buy({
          [`Armor +${tier}`]: 1,
          ...(tier > 3 && { [`Sword +${tier}`]: 1 }),
        });
        await ranger.equip(`Armor +${tier}`);
        if (tier > 3) await ranger.equip(`Sword +${tier}`);
        milestones();
      }
      console.log(
        JSON.stringify({
          activity: "Ranger level 1–10 training subtotal",
          ...ranger.training,
        }),
      );

      for (const [name, seed, characterClass, weapon] of [
        ["Alternate Vanguard", 2705, "vanguard", "Bulwark Hammer"],
        ["Alternate Arcanist", 2706, "arcanist", "Resonant Staff"],
      ]) {
        const player = await createPlayer(name, seed);
        await player.starterKit(true);
        await player.trainTo(3);
        await player.selectClass(characterClass);
        await player.aptitudes({ endurance: 2 });
        await player.buy({ [weapon]: 1 });
        await player.equip(weapon);
        await player.sanctum();
        assert.equal(player.state().equipped_weapon_id, item.get(weapon).id);
        const previousWins = player.training.wins;
        await player.train(4);
        console.log(
          JSON.stringify({
            activity: name,
            seed,
            weapon,
            level: player.level(),
            maxHp: player.maxHp(),
            winsOnDummy4: player.training.wins - previousWins,
          }),
        );
      }
    }
  } finally {
    Math.random = originalRandom;
    if (server?.listening)
      await new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    sqlite?.close();
    rmSync(directory, { recursive: true, force: true });
  }
}
