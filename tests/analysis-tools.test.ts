import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { items, inventory, users } from "../src/db/schema";
import { getLevelStartXp } from "../src/services/character/progression";
import {
  createTrainingDummy,
  simulateBattle,
} from "../src/services/combat/battle";
import { emptyAptitudeRanks } from "../src/services/character/aptitude-effects";
import { getClassPassive } from "../src/services/character/class-passives";
import { loadProductionFishingCatalog } from "../src/services/fishing/catalog";
import {
  analysisFighter,
  fixtureLoadout,
} from "../scripts/fixtures/combatants";
import { classPassives } from "../scripts/fixtures/legacy-combat";
import { seededRandom } from "../scripts/fixtures/seeded-random";
import { compare, header } from "../scripts/analysis/dominion-training";
import { summarize } from "../scripts/analysis/fishing-odds";

import {
  summarizeWait,
  summarizeDrops,
} from "../scripts/analysis/fishing-sessions";

test("waits include only observed events while retaining the trial denominator", () => {
  const empty = {
    mean: null,
    standardError: null,
    p10: null,
    p50: null,
    p90: null,
  };
  assert.deepEqual(summarizeWait([null, null]), {
    count: 0,
    trials: 2,
    observedOnly: empty,
  });
  const pair = { mean: 3, standardError: 1, p10: 2, p50: 2, p90: 4 };
  assert.deepEqual(summarizeWait([4, null, 2]), {
    count: 2,
    trials: 3,
    observedOnly: pair,
  });
  assert.deepEqual(summarizeWait([2, 4]), {
    count: 2,
    trials: 2,
    observedOnly: pair,
  });
  const miss = { firstDrop: null, firstDropNet: null };
  assert.deepEqual(summarizeDrops([miss]), {
    count: 0,
    trials: 1,
    observedOnly: empty,
    netAtDrop: empty,
  });
  assert.deepEqual(summarizeDrops([miss, { firstDrop: 3, firstDropNet: 0 }]), {
    count: 1,
    trials: 2,
    observedOnly: { mean: 3, standardError: null, p10: 3, p50: 3, p90: 3 },
    netAtDrop: { mean: 0, standardError: null, p10: 0, p50: 0, p90: 0 },
  });
});

test("current fixtures agree with owned gear, production combat and cast odds", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "drevan-analysis-"));
  const env = process.env;
  process.env = {
    ...env,
    NODE_ENV: "test",
    DATABASE_URL: join(root, "game.sqlite"),
    DOTENV_CONFIG_PATH: join(root, ".env"),
    SESSION_DB_PATH: "",
  };
  t.after(() => {
    process.env = env;
    rmSync(root, { recursive: true, force: true });
  });
  const { db } = await import("../src/db/index.js");
  try {
    migrate(db, { migrationsFolder: "drizzle" });
    await import("../src/db/seed.js");
    const { getEffectiveLoadout } =
      await import("../src/services/inventory/equipment.js");
    const { resolvePlayerBattle } =
      await import("../src/services/combat/player-battle.js");
    const stock = db.select().from(items).all();
    const exp = getLevelStartXp(10);
    const ranks = { ...emptyAptitudeRanks, dexterity: 9 };
    for (const characterClass of [
      "unaligned",
      "melee",
      "ranged",
      "caster",
    ] as const) {
      const bare = fixtureLoadout(exp, characterClass, []);
      assert.deepEqual(bare.passive, getClassPassive(characterClass));
      const weapon = stock.find(
        (row) =>
          row.name ===
          {
            unaligned: "Sword +6",
            melee: "Brace Maul",
            ranged: "Breach Bow",
            caster: "Pulse Rod",
          }[characterClass],
      )!;
      const pin = stock.find((row) => row.name === "Duelist Pin")!;
      const gear = [weapon, pin];
      const player = db
        .insert(users)
        .values({
          name: "Tester" + characterClass,
          email: characterClass + "@example.test",
          passwordHash: "fixture",
          characterClass,
          exp,
          hp: 30,
          equippedWeaponId: weapon.id,
          equippedAccessoryId: pin.id,
        })
        .returning()
        .get();
      db.insert(inventory)
        .values(
          gear.map(({ id }) => ({
            userId: player.id,
            itemId: id,
            quantity: 1,
          })),
        )
        .run();
      const snapshot = fixtureLoadout(exp, characterClass, gear);
      assert.deepEqual(snapshot, getEffectiveLoadout(player, db));
      assert.throws(() => fixtureLoadout(exp, characterClass, [pin, pin]));
      if (characterClass !== "unaligned")
        assert.throws(() => fixtureLoadout(exp, "unaligned", gear));
      const { fighter, effects } = analysisFighter(
        player.name,
        snapshot,
        ranks,
        player.hp,
      );
      assert.equal(effects.criticalBonus, (0.12 * 11) / 16 + 0.02);
      if (characterClass === "ranged") {
        assert.equal(classPassives.ranged.id, "precision");
        assert.ok(fighter.passive?.id === "piercing-shot");
        assert.equal(fighter.passive.penetration, 0.33);
      }
      if (characterClass === "caster") {
        assert.equal(classPassives.caster.chance, 0.1);
        assert.ok(fighter.passive?.id === "arcane-surge");
        assert.equal(fighter.passive.chance, 0.25);
      }
      const enemy = createTrainingDummy(10);
      const {
        battle: { xpEarned, ...report },
      } = resolvePlayerBattle(
        { ...player, ...ranks },
        enemy,
        { gold: 100, xp: 100 },
        db,
        { random: seededRandom(1) },
      );
      assert.deepEqual(
        simulateBattle(fighter, enemy, 100, { random: seededRandom(1) }),
        report,
      );
      assert.equal(xpEarned, report.goldEarned);
    }
    await t.test(
      "Dominion CLI submits the equipped class and ranks to combat",
      () => {
        const csv = execFileSync(
          process.execPath,
          [
            "--import",
            "tsx",
            "scripts/analysis/dominion-training.ts",
            "--sample",
          ],
          { encoding: "utf8" },
        );
        const [columns, ...lines] = csv.trim().split("\n");
        assert.equal(columns, header);
        const fields = columns.split(",");
        const rows = lines.map((line) => line.split(","));
        // Reconstruct owned gear independently of the CLI's build and fighter helpers.
        for (const [build, characterClass, level, dexterity] of [
          ["universal", "unaligned", 3, 0],
          ["vanguard-universal", "melee", 3, 0],
          ["arcanist-universal", "caster", 3, 0],
          ["ranger-universal", "ranged", 3, 0],
          ["ranger-offense", "ranged", 8, 7],
        ] as const) {
          const row = rows.find((values) => values[0] === build);
          assert.ok(row, build);
          const value = (key: string) => Number(row[fields.indexOf(key)]);
          assert.equal(value("dummy"), 8);
          assert.equal(value("level"), level);
          const gear = (
            level === 3
              ? ["Sword +2", "Armor +2", "Wayfarer Band"]
              : ["Sword +5", "Armor +5", "Salvager Charm"]
          ).map((name) => stock.find((item) => item.name === name)!);
          const player = db
            .insert(users)
            .values({
              name: build,
              email: build + "@example.test",
              passwordHash: "fixture",
              characterClass,
              exp: getLevelStartXp(level),
              equippedWeaponId: gear[0].id,
              equippedArmorId: gear[1].id,
              equippedAccessoryId: gear[2].id,
            })
            .returning()
            .get();
          db.insert(inventory)
            .values(
              gear.map(({ id }) => ({
                userId: player.id,
                itemId: id,
                quantity: 1,
              })),
            )
            .run();
          const { stats } = getEffectiveLoadout(player, db);
          assert.deepEqual(
            ["start_hp", "max_hp", "ap", "defense", "speed"].map(value),
            [
              stats.maxHp,
              stats.maxHp,
              stats.attackPower,
              stats.defense,
              stats.speed,
            ],
          );
          const battles = Array.from(
            { length: 64 },
            (_, i) =>
              resolvePlayerBattle(
                {
                  ...player,
                  ...emptyAptitudeRanks,
                  dexterity,
                  hp: stats.maxHp,
                },
                createTrainingDummy(8),
                { gold: 80, xp: 80 },
                db,
                { random: seededRandom(i + 1) },
              ).battle,
          );
          const meanHp =
            battles.reduce((sum, battle) => sum + battle.playerHp, 0) /
            battles.length;
          assert.deepEqual(
            [
              "samples_win",
              "samples_loss",
              "samples_draw",
              "mean_remaining_hp",
            ].map(value),
            [
              ...["win", "loss", "draw"].map(
                (outcome) =>
                  battles.filter((b) => b.outcome === outcome).length,
              ),
              Number(meanHp.toFixed(3)),
            ],
            build,
          );
        }
      },
    );
    const catalog = loadProductionFishingCatalog(db);
    const input = {
      habitatId: "nexaris-spring",
      rod: catalog.rods.get("simple-fishing-rod")!.effects,
      hook: catalog.hooks.get("retention-hook")!.effects,
      baitId: "bread-ball",
      luckBonus: 0,
      ordinaryCatches: 0,
    };
    const control = () => summarize(catalog, input, 1);
    const fresh = control();
    assert.equal(fresh.expense, 0.75);
    assert.equal(fresh.net, fresh.totals.gross - fresh.expense);
    assert.ok(fresh.totals.xp > 0);
    const { ordinary, hostile, peaceful } = fresh.totals;
    assert.ok(
      Math.abs(ordinary + hostile + peaceful - fresh.odds.biteProbability) <
        1e-12,
    );
    const depleted = summarize(catalog, { ...input, ordinaryCatches: 100 }, 1);
    assert.ok(depleted.odds.biteProbability < fresh.odds.biteProbability);
    assert.deepEqual(control(), fresh);
  } finally {
    db.$client.close();
  }
});

function analysisRunner(root: string) {
  return (...args: string[]) =>
    execFileSync(process.execPath, ["--import", "tsx", ...args], {
      encoding: "utf8",
      env: {
        ...process.env,
        NODE_ENV: "test",
        DATABASE_URL: join(root, "test.sqlite"),
        SESSION_DB_PATH: "",
        DOTENV_CONFIG_PATH: join(root, ".env"),
      },
    });
}

test("integrated trips pair supplies, distinguish a boss win from a clear and replay the victory", (t) => {
  const root = mkdtempSync(join(tmpdir(), "drevan-integrated-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const run = analysisRunner(root);
  const sample = (...flags: string[]) => {
    const output = run(
      "scripts/analysis/balance.ts",
      "--integrated-ruins",
      "--sample",
      ...flags,
    );
    return JSON.parse(output.trim().split("\n").at(-1)!);
  };
  const first = sample();
  const second = sample("--floor-2");
  assert.equal(first.expeditions.length, 18);
  assert.equal(second.expeditions.length, 36);
  assert.equal(second.rematches.length, 3);
  for (const role of ["melee", "ranged", "caster"]) {
    const id = `10-${role}-shared`;
    const trips = new Map();
    for (const trip of [...first.expeditions, ...second.expeditions]) {
      if (trip.id !== id) continue;
      assert.equal(trip.seed, 28000);
      trips.set(`${trip.policy}-${trip.supply}`, trip);
    }
    assert.equal(trips.size, 6);
    for (const supply of [2, 8]) {
      const visit = trips.get(`sweep-${supply}`);
      assert.equal(visit.revisited, true);
      assert.equal(visit.floors[0].completed, true);
      assert.equal(visit.floors[1].tilesExplored, 1);
    }
    assert.equal(trips.get("bypass-2").outcome, "recall");
    assert.equal(trips.get("boss-2").reachedBoss, false);
    const bypass = trips.get("bypass-8");
    assert.equal(bypass.reachedBoss, true);
    assert.equal(bypass.floors[0].completed, true);
    assert.equal(bypass.specialVictories, undefined);
    const boss = trips.get("boss-8");
    assert.deepEqual(boss.specialVictories, ["The Containment Architect"]);
    assert.equal(boss.outcome, "recall");
    assert.equal(boss.floors[0].completed, false);
  }
  const repeated = new Set();
  for (const { id, seed, report } of second.rematches) {
    repeated.add(id);
    assert.equal(seed, 128000);
    assert.equal(report.outcome, "win");
  }
  assert.equal(repeated.size, 3);
});

test("small seeded comparisons and real expedition reports survive the audit reader", (t) => {
  const root = mkdtempSync(join(tmpdir(), "drevan-report-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const balance = join(root, "balance"),
    journeys = join(root, "journeys"),
    csv = join(root, "dominion");
  const run = analysisRunner(root);
  const output = run(
    "scripts/analysis/balance.ts",
    "--equipment-audit",
    "--floor-2",
    "--sample",
  );
  writeFileSync(balance, output);
  writeFileSync(journeys, "");
  const { expeditions } = JSON.parse(output.trim().split("\n").at(-1)!);
  assert.equal(expeditions.length, 4);
  const trip = expeditions[2];
  assert.equal(trip.id, "5-ranged-original-class-weapon");
  assert.equal(trip.outcome, "recall");
  assert.equal(trip.enemiesDefeated, 4);
  assert.equal(trip.floors[0].completed, false);
  assert.equal(trip.xpGained, 265);
  assert.equal(trip.replacementNet, 235 - 19 - 40);
  assert.equal(trip.economy.material, 6);
  const { fighter, maxHp } = analysisFighter(
    "Control",
    fixtureLoadout(0, "unaligned", []),
    emptyAptitudeRanks,
  );
  const bouts = (attackPower: number) =>
    compare(
      { ...fighter, attackPower },
      maxHp,
      5,
      60,
      { capacity: 10, price: 5 },
      10,
      16,
    );
  const row = bouts(fighter.attackPower);
  const stronger = bouts(fighter.attackPower + 5);
  assert.notDeepEqual(stronger, row);
  assert.deepEqual(bouts(fighter.attackPower), row);
  const fights = Array.from({ length: 16 }, (_, i) =>
    simulateBattle(fighter, createTrainingDummy(5), 50, {
      random: seededRandom(i + 1),
    }),
  );
  const wins = fights.filter((r) => r.outcome === "win");
  assert.ok(wins.length > 0 && wins.length < 16);
  assert.equal(row[1], wins.length);
  assert.equal(
    row[4],
    (fights.reduce((sum, r) => sum + r.playerHp, 0) / 16).toFixed(3),
  );
  assert.equal(row[9], ((wins.length * 50) / 16).toFixed(3));
  const fields = [
    "control",
    1,
    maxHp,
    maxHp,
    fighter.attackPower,
    fighter.defense,
    fighter.speed,
    ...row,
  ];
  assert.equal(fields.length, header.split(",").length);
  writeFileSync(csv, header + "\n" + fields.join(",") + "\n");
  const report = JSON.parse(
    run("scripts/analysis/summarize-balance.mjs", balance, journeys, csv),
  );
  assert.equal(report.samples.dominionRows, 1);
  assert.equal(report.dominionByBuild[0].mean_xp[1], Number(row[9]));
  assert.equal(report.expeditionsByCohort[2].recall, 1);
  assert.equal(report.expeditionsByCohort[3].clear, 1);
});
