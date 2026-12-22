import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import {
  inventory,
  items,
  ruinsBossVictories,
  ruinsFloorUnlocks,
  users,
} from "../src/db/schema";
import {
  emptyAptitudeRanks,
  getAptitudeEffects,
  getPotionCapacity,
  type AptitudeRanks,
} from "../src/services/aptitude-effects";
import {
  createTrainingDummy,
  getCriticalThresholds,
  simulateBattle,
  type Combatant,
  type EnemyCombatant,
  type BattleLogEntry,
} from "../src/services/battle";
import { classPassives } from "../src/services/class-passives";
import {
  DAILY_CAST_LIMIT,
  getKoiChancePerCast,
  rollFishingCatch,
} from "../src/services/fishing";
import {
  getWardenAetherChance,
  rollRuinsLoot,
} from "../src/services/ruins-loot";
import {
  floorOne,
  getRuinsFloor,
  getRuinsInteraction,
  type RuinsFloor,
} from "../src/services/ruins-floors";
import {
  canMoveInRuins,
  generateRuinsEnemies,
  getRuinsSpecialEncounter,
  RUINS_SIZE,
  ruinsEnemies,
} from "../src/services/ruins-map";
import {
  generateRuinsDiscoveries,
  isMineralDeposit,
} from "../src/services/ruins-discoveries";
import { shovel } from "../src/db/ruins-mining-catalog";
import { getNaturalStats } from "../src/services/character-stats";
import { getProgression, MAX_PLAYER_LEVEL } from "../src/services/progression";
import { seededRandom } from "./seeded-random";

function progressionCheckpoints() {
  let exp = 0;
  const levels = Array.from({ length: MAX_PLAYER_LEVEL }, (_, index) => {
    const level = index + 1;
    const progress = getProgression(exp);
    assert.equal(progress.level, level);
    assert.equal(progress.currentLevelXp, 0);
    if (exp) assert.equal(getProgression(exp - 1).level, level - 1);
    const row = {
      level,
      exp,
      nextXp: progress.nextLevelXp,
      ...getNaturalStats(exp),
    };
    exp += progress.nextLevelXp ?? 0;
    return row;
  });
  assert.equal(getProgression(Number.MAX_SAFE_INTEGER).level, MAX_PLAYER_LEVEL);
  return levels;
}

const seedBase = 28_000;
const signetOnly = process.argv.includes("--signet-only");
const specials = signetOnly || process.argv.includes("--specials");
const currentRuins = process.argv.includes("--mining-current");
const gatherMinerals = process.argv.includes("--gather");
assert.ok(
  !gatherMinerals || currentRuins,
  "--gather requires --mining-current",
);
const floorTwo =
  specials || process.argv.includes("--floor-2")
    ? getRuinsFloor("floor-2", currentRuins ? undefined : specials ? 4 : 3)!
    : undefined;
const expeditionFloor =
  floorTwo ?? (currentRuins ? getRuinsFloor("floor-1")! : floorOne);
const ruinsOnly = !!floorTwo || process.argv.includes("--ruins-only");
const expeditionLevels = floorTwo ? [5, 10] : [3, 5, 10];
const expeditionSamples = ruinsOnly && !floorTwo ? 25 : 100;
const gearEffects = { ranks: emptyAptitudeRanks, direct: emptyAptitudeRanks };
const progression = progressionCheckpoints();
const loadouts = ["starter", "shared", "class"] as const;
const classes = ["unaligned", "melee", "ranged", "caster"] as const;
const allocations = [
  "unspent",
  "dexterity",
  "luck",
  "endurance",
  "balanced",
  "hybrid",
] as const;
const weapons = {
  unaligned: null,
  melee: "Bulwark Hammer",
  ranged: "Patrol Longbow",
  caster: "Resonant Staff",
};
const tierUnlocks = [1, 2, 4, 6, 8, 10];

function ranks(
  level: number,
  policy: (typeof allocations)[number],
): AptitudeRanks {
  const total = level - 1;
  const third = Math.floor(total / 3);
  switch (policy) {
    case "unspent":
      return emptyAptitudeRanks;
    case "balanced":
      return { dexterity: total - 2 * third, luck: third, endurance: third };
    case "hybrid":
      return {
        ...emptyAptitudeRanks,
        dexterity: Math.ceil(total / 2),
        endurance: Math.floor(total / 2),
      };
    default:
      return { ...emptyAptitudeRanks, [policy]: total };
  }
}

function distribution(values: number[]) {
  const sorted = values.toSorted((a, b) => a - b);
  const at = (fraction: number) =>
    sorted[Math.ceil(fraction * sorted.length) - 1];
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return {
    mean: +mean.toFixed(4),
    p10: at(0.1),
    median: at(0.5),
    p90: at(0.9),
  };
}

function winInterval(wins: number, n: number) {
  const p = wins / n;
  const z = 1.96;
  const offset = z ** 2 / n;
  const width = z * Math.sqrt((p * (1 - p) + offset / 4) / n);
  return [-width, width].map(
    (delta) => +((p + offset / 2 + delta) / (1 + offset)).toFixed(5),
  );
}

/** Depth-first walk using only visible terrain and visited squares. */
function terrainRoute(floor: RuinsFloor) {
  const route = [floor.entrance];
  const visited = new Set(route);
  function visit(tile: number) {
    for (const next of floor.walkable) {
      if (visited.has(next) || !canMoveInRuins(tile, next, floor)) continue;
      visited.add(next);
      route.push(next);
      visit(next);
      route.push(tile);
    }
  }
  visit(floor.entrance);
  assert.equal(visited.size, floor.walkable.size);
  return route;
}

function combatMetrics(log: BattleLogEntry[]) {
  const attacks = log.filter(
    (event) => event.type === "attack" && event.actor === "enemy",
  );
  const abilities = log.filter((event) => event.type === "ability");
  return {
    enemyAttacks: attacks.length,
    enemyCriticals: attacks.filter(({ critical }) => critical).length,
    frenzy: abilities.some(({ ability }) => ability === "frenzy"),
    regenerations: abilities.filter(({ ability }) => ability === "regeneration")
      .length,
    restored: abilities.reduce(
      (total, event) =>
        total + (event.ability === "regeneration" ? event.restored : 0),
      0,
    ),
  };
}

function matchup(
  player: Combatant,
  maxHp: number,
  enemy: EnemyCombatant,
  gold: number,
  xp: number,
  n: number,
  capacity: number,
  price: number,
  revivalFee: number,
) {
  const outcomes = { win: 0, loss: 0, draw: 0 };
  const hp = [],
    dealt = [],
    received = [],
    attackCounts = [],
    durations = [];
  let criticals = 0,
    playerAttacks = 0,
    passiveFights = 0,
    passiveEvents = 0;
  let cost = 0;
  let firstLossSeed: number | undefined;
  for (let i = 0; i < n; i++) {
    const seed = seedBase + i;
    const result = simulateBattle(player, enemy, gold, {
      random: seededRandom(seed),
    });
    outcomes[result.outcome]++;
    if (result.outcome === "loss") firstLossSeed ??= seed;
    hp.push(result.playerHp);
    dealt.push(enemy.hp - result.enemyHp);
    received.push(player.hp - result.playerHp);
    durations.push(result.elapsedTime);
    let events = 0,
      attacks = 0;
    for (const entry of result.battleLog) {
      if (entry.type !== "attack") continue;
      attacks++;
      if (entry.actor === "player") {
        playerAttacks++;
        criticals += Number(entry.critical);
      }
      events += entry.passiveEffects?.length ?? 0;
    }
    attackCounts.push(attacks);
    passiveEvents += events;
    passiveFights += Number(events > 0);
    const missing = maxHp - Math.max(result.playerHp, 1);
    cost +=
      (result.playerHp === 0 ? revivalFee : 0) +
      Math.floor(missing / capacity) * price +
      Math.min(missing % capacity, price);
  }
  const gross = (outcomes.win * gold) / n;
  return {
    n,
    ...outcomes,
    win95: winInterval(outcomes.win, n),
    firstLossSeed,
    hp: distribution(hp),
    dealt: distribution(dealt),
    received: distribution(received),
    attacks: distribution(attackCounts),
    duration: distribution(durations),
    criticals,
    playerAttacks,
    passiveFights,
    passiveEvents,
    xp: +((outcomes.win * xp) / n).toFixed(4),
    gross: +gross.toFixed(4),
    recovery: +(cost / n).toFixed(4),
    net: +(gross - cost / n).toFixed(4),
  };
}

function main() {
  const directory = mkdtempSync(join(tmpdir(), "drevan-v28-balance-"));
  process.env.NODE_ENV = "test";
  process.env.DATABASE_URL = join(directory, "game.sqlite");
  process.env.DOTENV_CONFIG_PATH = join(directory, ".env");
  const { db } = require("../src/db/index") as typeof import("../src/db/index");
  const random = Math.random;
  try {
    migrate(db, { migrationsFolder: "drizzle" });
    require("../src/db/seed");
    const { getEffectiveLoadout, getEquipmentRequirement } =
      require("../src/services/equipment") as typeof import("../src/services/equipment");
    const { REVIVAL_FEE, healPlayer, revivePlayer } =
      require("../src/services/sanctum") as typeof import("../src/services/sanctum");
    const { actInRuins } =
      require("../src/services/ruins") as typeof import("../src/services/ruins");
    const { useInventoryItem } =
      require("../src/services/inventory") as typeof import("../src/services/inventory");
    const catalog = db.select().from(items).orderBy(items.name).all();
    const fingerprint = createHash("sha256")
      .update(JSON.stringify(catalog.map(({ id: _id, ...item }) => item)))
      .digest("hex");
    const byName = new Map(catalog.map((item) => [item.name, item]));
    const lesser = byName.get("Lesser Potion")!;
    const comparisons = [];
    const builds = [];
    const ruinOpponents = ruinsEnemies.filter(
      ({ enemyId, classification }) =>
        Object.hasOwn((floorTwo ?? floorOne).population.weights, enemyId) ||
        (specials && classification),
    );
    for (let level = 1; level <= 10; level++) {
      if (ruinsOnly && !expeditionLevels.includes(level)) continue;
      for (const characterClass of level < 3
        ? (["unaligned"] as const)
        : classes) {
        const buildLoadouts =
          specials && level === 10
            ? ([...loadouts, "signet"] as const)
            : loadouts;
        for (const loadout of buildLoadouts) {
          if (signetOnly && loadout !== "signet") continue;
          if (
            floorTwo &&
            (characterClass === "unaligned" || loadout === "starter")
          )
            continue;
          if (ruinsOnly && !floorTwo && loadout === "shared") continue;
          if (loadout === "class" && !weapons[characterClass]) continue;
          if (loadout === "starter" && characterClass !== "unaligned") continue;
          const tier =
            loadout === "starter"
              ? 1
              : tierUnlocks.filter((unlock) => level >= unlock).length;
          const gear = [
            (loadout === "class" && weapons[characterClass]) ||
              `Sword +${tier}`,
            `Armor +${tier}`,
            ...(loadout === "starter"
              ? []
              : [
                  loadout === "signet" ? "Architect's Signet" : "Wayfarer Band",
                ]),
          ].map((name) => byName.get(name)!);
          assert.ok(
            gear.every(
              (item) => !getEquipmentRequirement(item, level, characterClass),
            ),
          );
          const player = db
            .insert(users)
            .values({
              name: `Audit Build ${builds.length}`,
              email: `build-${builds.length}@example.test`,
              passwordHash: "fixture",
              exp: progression[level - 1].exp,
              characterClass,
              equippedWeaponId: gear[0].id,
              equippedArmorId: gear[1].id,
              equippedAccessoryId: gear[2]?.id,
            })
            .returning()
            .get();
          db.insert(inventory)
            .values(
              gear.map(({ id }) => ({
                itemId: id,
                userId: player.id,
                quantity: 1,
              })),
            )
            .run();
          const { stats, aptitudeGear } = getEffectiveLoadout(player, db);
          if (loadout === "signet") assert.equal(stats.speed, 7);
          const budget = gear.reduce(
            (total, item) => total + (item.price ?? 0),
            0,
          );
          const id = `${level}-${characterClass}-${loadout}`;
          builds.push({
            id,
            level,
            characterClass,
            loadout,
            budget,
            gear: gear.map(({ name }) => name),
            ...stats,
          });
          const opponents = [
            ...[1, 3, level + 1, 10]
              .filter((value, index, all) => all.indexOf(value) === index)
              .map((tier) => ({
                name: `Dummy ${tier}`,
                enemy: createTrainingDummy(tier),
                gold: { min: tier * 10, max: tier * 10 },
                xp: tier * 10,
              })),
            ...ruinOpponents.map(({ enemy, goldReward, xpReward }) => ({
              name: enemy.name,
              enemy,
              gold: goldReward,
              xp: xpReward,
            })),
          ];
          for (const allocation of ruinsOnly
            ? floorTwo
              ? (["hybrid"] as const)
              : (["unspent"] as const)
            : allocations) {
            if (level === 1 && allocation !== "unspent") continue;
            const effects = getAptitudeEffects(
              ranks(level, allocation),
              aptitudeGear,
            );
            // Luck and Endurance have the same battle outcome as unspent. Only
            // recovery differs, so screen those comparisons except at key levels.
            const keyLevel = [1, 3, 5, 10].includes(level);
            const capacity = getPotionCapacity(lesser.effectValue!, effects);
            for (const start of specials
              ? (["full", "three-quarters", "half", "quarter"] as const)
              : ruinsOnly
                ? (["full"] as const)
                : (["full", "half"] as const)) {
              const { maxHp, ...combatStats } = stats;
              const fighter = {
                name: "Audit Fixture",
                ...combatStats,
                hp: Math.floor(
                  maxHp *
                    {
                      full: 1,
                      "three-quarters": 0.75,
                      half: 0.5,
                      quarter: 0.25,
                    }[start],
                ),
                passive: classPassives[characterClass],
                criticalChanceBonus: effects.criticalBonus,
              };
              for (const { name, enemy, gold, xp } of opponents) {
                if (ruinsOnly && name.startsWith("Dummy ")) continue;
                if (
                  specials &&
                  start !== "full" &&
                  name !== "The Containment Architect"
                )
                  continue;
                const n =
                  keyLevel && (name === "Dummy 3" || name === "Alloy Warden")
                    ? 10_000
                    : 500;
                comparisons.push({
                  id,
                  allocation,
                  start,
                  opponent: name,
                  capacity,
                  ...matchup(
                    fighter,
                    maxHp,
                    enemy,
                    (gold.min + gold.max) / 2,
                    xp,
                    n,
                    capacity,
                    lesser.price!,
                    REVIVAL_FEE,
                  ),
                });
              }
            }
          }
        }
      }
    }
    const fishing = [];
    const aptitudes = [];
    for (let rank = 0; !ruinsOnly && rank <= 9; rank++) {
      const effects = (key: keyof AptitudeRanks) =>
        getAptitudeEffects({ ...emptyAptitudeRanks, [key]: rank }, gearEffects);
      const { rareRewardBonus } = effects("luck");
      const species: Record<string, number> = {};
      const aether = [];
      const dailyGold = [],
        dailyCatches = [];
      for (let i = 0; i < 2000; i++) {
        const rng = seededRandom(seedBase + i);
        let gold = 0,
          catches = 0;
        for (let cast = 0; cast < DAILY_CAST_LIMIT; cast++) {
          const fish = rollFishingCatch(rng, rareRewardBonus);
          if (fish) {
            catches++;
            gold += byName.get(fish)!.sellPrice!;
          }
          const name = fish ?? "Empty";
          species[name] = (species[name] ?? 0) + 1;
        }
        dailyGold.push(gold);
        dailyCatches.push(catches);
      }
      for (let i = 0; i < 10_000; i++) {
        const loot = rollRuinsLoot(
          "alloy-warden",
          seededRandom(seedBase + i),
          rareRewardBonus,
        );
        aether.push(
          loot
            .filter(({ item }) => item === "Crystallized Aether")
            .reduce((sum, entry) => sum + entry.quantity, 0),
        );
      }
      fishing.push({
        rank,
        sessions: 2000,
        casts: 100_000,
        species,
        koiExpectedPerCast: getKoiChancePerCast(rareRewardBonus),
        dailyGold: distribution(dailyGold),
        dailyCatches: distribution(dailyCatches),
      });
      aptitudes.push({
        rank,
        aetherExpected: getWardenAetherChance(rareRewardBonus),
        aetherObserved: distribution(aether),
        critical: getCriticalThresholds(effects("dexterity").criticalBonus, 0)
          .ordinary,
        potionCapacity: catalog
          .filter(({ effect }) => effect === "heal")
          .map(({ name, effectValue }) => [
            name,
            getPotionCapacity(effectValue!, effects("endurance")),
          ]),
      });
    }
    // Follow a public grid sweep and track only visited tiles. Backtrack over
    // the same route when supplies run short. No hidden-map information is used.
    const route = floorTwo
      ? terrainRoute(floorTwo)
      : Array.from({ length: RUINS_SIZE ** 2 }, (_, i) => {
          const row = Math.floor(i / RUINS_SIZE);
          return row % 2 === 0
            ? i
            : (row + 1) * RUINS_SIZE - 1 - (i % RUINS_SIZE);
        });
    const expeditions = [];
    const rematches = [];
    for (const build of builds.filter(
      ({ level, loadout, characterClass }) =>
        expeditionLevels.includes(level) &&
        (floorTwo ||
          loadout === "class" ||
          (loadout === "starter" && characterClass === "unaligned")),
    )) {
      const policies = floorTwo
        ? ([
            ["light", "hybrid", 2, 0.75],
            ["prepared", "hybrid", 8, 0.75],
            ...(specials ? [["optional", "hybrid", 8, 0.75] as const] : []),
          ] as const)
        : ([
            ["limited", "unspent", 0, 0.6],
            ["conservative", "luck", 3, 0.75],
            ["full", "dexterity", 5, 0.65],
            ["prepared", "endurance", 12, 0.7],
            ["aggressive", "hybrid", 3, 0.35],
          ] as const);
      for (const [policy, allocation, supply, threshold] of policies) {
        for (let i = 0; i < expeditionSamples; i++) {
          const seed = seedBase + i;
          Math.random = seededRandom(seed);
          const before: typeof users.$inferSelect = db
            .insert(users)
            .values({
              name: `Audit Ruins ${expeditions.length}`,
              email: `ruins-${expeditions.length}@example.test`,
              passwordHash: "fixture",
              exp: progression[build.level - 1].exp,
              characterClass: build.characterClass,
              gold: 100,
              hp: build.maxHp,
              ...ranks(build.level, allocation),
              equippedWeaponId: byName.get(build.gear[0])!.id,
              equippedArmorId: byName.get(build.gear[1])!.id,
              equippedAccessoryId: byName.get(build.gear[2])?.id,
            })
            .returning()
            .get();
          const read = () =>
            db.select().from(users).where(eq(users.id, before.id)).get()!;
          const supplies = () =>
            db
              .select()
              .from(inventory)
              .where(eq(inventory.userId, before.id))
              .all();
          const quantity = () =>
            supplies().find(({ itemId }) => itemId === lesser.id)?.quantity ??
            0;
          const owned = build.gear.map((name) => ({
            userId: before.id,
            itemId: byName.get(name)!.id,
            quantity: 1,
          }));
          if (gatherMinerals) {
            owned.push({
              userId: before.id,
              itemId: byName.get(shovel.name)!.id,
              quantity: 1,
            });
          }
          if (supply)
            owned.push({
              userId: before.id,
              itemId: lesser.id,
              quantity: supply,
            });
          db.insert(inventory).values(owned).run();
          let actions = 0;
          const act = (action: Parameters<typeof actInRuins>[2]) => {
            actions++;
            const current = read();
            const result = actInRuins(before.id, current.ruinsRevision, action);
            assert.equal(result.revision, current.ruinsRevision + 1);
            return result;
          };
          if (floorTwo) {
            db.insert(ruinsFloorUnlocks)
              .values({ userId: before.id, floorId: floorTwo.id })
              .run();
          }
          const enter = (visitSeed: number) => {
            Math.random = seededRandom(visitSeed);
            act({ kind: "enter", ...(floorTwo && { floorId: floorTwo.id }) });

            // The runtime opens current visits. Replay an older definition by
            // seeding its saved visit and leaving the RNG at its first move.
            const state = read().ruinsState!;
            const initialVisit = state.floors[0];
            if (initialVisit.definitionVersion !== expeditionFloor.version) {
              Math.random = seededRandom(visitSeed);
              initialVisit.definitionVersion = expeditionFloor.version;
              initialVisit.enemies = generateRuinsEnemies(
                Math.random,
                expeditionFloor,
              );
              initialVisit.discoveries = generateRuinsDiscoveries(
                Math.random,
                new Set(initialVisit.enemies.map(({ tile }) => tile)),
                expeditionFloor,
              );
              db.update(users)
                .set({ ruinsState: state })
                .where(eq(users.id, before.id))
                .run();
            }
          };
          enter(seed);
          const encounters = [];
          let last = 0,
            consumed = 0,
            replayed = false,
            encounterGold = 0;
          for (let step = 1; step < route.length; step++) {
            let result = act({ kind: "move", destination: route[step] });
            const visit = read().ruinsState?.floors[0];
            if (
              policy === "optional" &&
              floorTwo &&
              visit &&
              getRuinsSpecialEncounter(floorTwo, visit.enemies, route[step])
            ) {
              result = act({ kind: "engage" });
            }
            last = step;
            if (result.battle) {
              encounterGold += result.battle.goldEarned;
              if (floorTwo) {
                encounters.push({
                  name: result.battle.enemyName,
                  outcome: result.battle.outcome,
                  hpLost:
                    result.battle.startingPlayerHp - result.battle.playerHp,
                  ...combatMetrics(result.battle.battleLog),
                });
              }
              if (!replayed) {
                const snapshot = read();
                const stacks = supplies();
                const stale = actInRuins(
                  before.id,
                  result.revision! - 1,
                  result.battle.enemyName === "The Containment Architect"
                    ? { kind: "engage" }
                    : { kind: "move", destination: route[step] },
                );
                assert.match(stale.message ?? "", /moved on/);
                assert.deepEqual(read(), snapshot);
                assert.deepEqual(supplies(), stacks);
                replayed = true;
              }
            }
            if (result.left) break;
            if (
              gatherMinerals &&
              visit?.discoveries.some(
                ({ id, tile, claimed }) =>
                  tile === route[step] && !claimed && isMineralDeposit(id),
              )
            ) {
              act({ kind: "mine" });
            }
            if (
              floorTwo &&
              route.indexOf(route[step]) === step &&
              getRuinsInteraction(floorTwo, route[step])?.id === "supply-locker"
            ) {
              act({ kind: "interact" });
            }
            const maxHp = getEffectiveLoadout(read(), db).stats.maxHp;
            while (read().hp < Math.ceil(maxHp * threshold) && quantity()) {
              assert.ok(useInventoryItem(before.id, lesser.id));
              consumed++;
            }
            if (
              (read().hp < Math.ceil(maxHp * threshold) &&
                (!floorTwo || !read().ruinsState?.floors[0].completed)) ||
              (policy === "conservative" && step >= 18)
            ) {
              act({ kind: "recall" });
              break;
            }
          }
          if (read().ruinsTile !== null) {
            if (!floorTwo) {
              for (let step = last - 1; step >= 0; step--)
                act({ kind: "move", destination: route[step] });
            }
            assert.equal(read().ruinsTile, route[0]);
            act({ kind: "exit" });
          }
          const after = read();
          const summary = after.ruinsSummary!;
          assert.equal(summary.goldAcquired, after.gold - before.gold);
          assert.equal(summary.xpGained, after.exp - before.exp);
          assert.equal(summary.remainingHp, after.hp);
          assert.equal(
            summary.consumablesUsed.find(({ id }) => id === lesser.id)
              ?.quantity ?? 0,
            consumed,
          );
          const initial = new Map(
            owned.map(({ itemId, quantity }) => [itemId, quantity]),
          );
          for (const { id, quantity } of summary.itemsAcquired)
            initial.set(id, (initial.get(id) ?? 0) + quantity);
          initial.set(lesser.id, (initial.get(lesser.id) ?? 0) - consumed);
          const beacon = byName.get("Recall Beacon")!.id;
          initial.set(beacon, 1);
          const actual = new Map(
            supplies().map(({ itemId, quantity }) => [itemId, quantity]),
          );
          for (const [itemId, expected] of initial)
            assert.equal(actual.get(itemId) ?? 0, expected);
          assert.ok(supplies().every(({ itemId }) => initial.has(itemId)));
          const remaining = quantity();
          if (!after.hp) revivePlayer(before.id);
          healPlayer(before.id);
          const recovery = after.gold - read().gold;
          const { terminalBattle: _terminalBattle, ...record } = summary;
          expeditions.push({
            id: build.id,
            policy,
            allocation,
            supply,
            seed,
            actions,
            encounterGold,
            cacheGold:
              summary.goldAcquired -
              encounterGold -
              (summary.clearBonus?.gold ?? 0),
            consumed,
            remaining,
            recovery,
            cashNet: summary.goldAcquired - recovery,
            ...(specials && {
              replacementCost: Math.max(0, supply - remaining) * lesser.price!,
            }),
            replacementNet:
              summary.goldAcquired -
              recovery -
              Math.max(0, supply - remaining) * lesser.price!,
            ...record,
            ...(floorTwo && { encounters }),
          });
          if (
            policy === "optional" &&
            build.level === 10 &&
            build.loadout === "shared" &&
            summary.specialVictories?.includes("The Containment Architect") &&
            !rematches.some(({ id }) => id === build.id)
          ) {
            assert.ok(floorTwo);
            db.update(users)
              .set({ gold: 1000 })
              .where(eq(users.id, before.id))
              .run();
            healPlayer(before.id);
            db.insert(inventory)
              .values({ userId: before.id, itemId: lesser.id, quantity: 20 })
              .onConflictDoUpdate({
                target: [inventory.userId, inventory.itemId],
                set: { quantity: 20 },
              })
              .run();
            enter(seed + 100_000);
            let bossReport;
            for (const tile of route.slice(1)) {
              assert.ok(!act({ kind: "move", destination: tile }).left);
              while (read().hp < getEffectiveLoadout(read(), db).stats.maxHp) {
                assert.ok(useInventoryItem(before.id, lesser.id));
              }
              if (tile !== floorTwo.boss?.tile) continue;
              bossReport = act({ kind: "engage" }).battle;
              break;
            }
            assert.equal(bossReport?.outcome, "win");
            assert.equal(
              db
                .select()
                .from(ruinsBossVictories)
                .where(eq(ruinsBossVictories.userId, before.id))
                .all().length,
              1,
            );
            rematches.push({
              id: build.id,
              seed: seed + 100_000,
              report: bossReport,
            });
          }
        }
      }
    }
    const population =
      specials && floorTwo
        ? Array.from({ length: 10_000 }, (_, index) => {
            const enemies = generateRuinsEnemies(
              seededRandom(seedBase + index),
              floorTwo,
            );
            return (
              Number(
                enemies.some(({ enemyId }) => enemyId === "phasebound-wraith"),
              ) +
              2 *
                Number(
                  enemies.some(({ enemyId }) => enemyId === "ferrite-overseer"),
                )
            );
          }).reduce(
            (counts, mask) => {
              counts[mask]++;
              return counts;
            },
            [0, 0, 0, 0],
          )
        : undefined;
    console.log(
      JSON.stringify({
        seedBase,
        fingerprint,
        catalog,
        progression,
        builds,
        comparisons,
        aptitudes,
        fishing,
        expeditions,
        ...(specials && { population, rematches }),
      }),
    );
  } finally {
    Math.random = random;
    db.$client.close();
    rmSync(directory, { recursive: true, force: true });
  }
}

main();
