// Phase A balance experiment. The game does not import these candidates.
import assert from "node:assert/strict";
import { materials, ruinsEquipment } from "../src/db/ruins-loot-catalog";
import {
  createTrainingDummy,
  type Combatant,
} from "../src/services/combat/battle";
import { getNaturalStats } from "../src/services/character/stats";
import { classPassives, simulateBattle } from "./r27b1-combat";
import {
  DAILY_CAST_LIMIT,
  fishingSpecies,
  rollFishingCatch,
} from "../src/services/fishing/legacy";
import { applyItemEffect } from "../src/services/inventory/items";
import { getProgression } from "../src/services/character/progression";
import { rollRuinsLoot } from "../src/services/ruins/loot";
import { getRuinsEncounter, ruinsEnemies } from "../src/services/ruins/map";
import { seededRandom } from "./seeded-random";

const samples = 10_000;
const rankCap = 40;
const levels = [2, 3, 5, 10, 25, 50, 100];
const ranks = [0, 1, 2, 4, 9, 24, 33, rankCap];

const luck = (rank: number) => (0.75 * rank) / (rank + 5);
const dexterity = (rank: number) => (0.12 * rank) / (rank + 5);
const endurance = (rank: number) => (0.3 * rank) / (rank + 6);
const capacity = (rank: number, heal: number) =>
  heal + Math.ceil((3 * heal * rank) / (10 * (rank + 6)));
const display = (value: number) => value.toFixed(2);

function showCurves() {
  for (const [name, formula, timeConstant] of [
    ["Luck", luck, 7],
    ["Dexterity", dexterity, 7],
    ["Endurance", endurance, 8],
  ] as const) {
    const peak = formula(rankCap);
    console.log(
      `\n${name} raw bonuses (% for relative effects, pp for Dexterity)`,
    );
    console.table(
      ranks.map((rank) => ({
        rank,
        rational: display(100 * formula(rank)),
        linear: display((100 * peak * rank) / rankCap),
        exponential: display(
          (100 * peak * -Math.expm1(-rank / timeConstant)) /
            -Math.expm1(-rankCap / timeConstant),
        ),
      })),
    );
  }
}

function showRewards() {
  const rareMaterials = materials.filter(({ rarity }) => rarity === "rare");
  const cast = (bite: number, species: number) => {
    const rolls = [bite, species];
    return rollFishingCatch(() => rolls.shift()!);
  };
  for (const [species, result] of [
    [0.6999, fishingSpecies.murkfin],
    [0.7, fishingSpecies.glassscale],
    [0.9499, fishingSpecies.glassscale],
    [0.95, fishingSpecies.astralKoi],
  ] as const) {
    assert.equal(cast(0.7999, species), result);
  }
  assert.equal(cast(0.8, 0.99), null);

  // Current loot thresholds are in whole percentage points. Probe both sides
  // of each 1% interval to check which eligible entries are present.
  const eligible = ruinsEnemies.map(({ enemyId }) => ({
    enemyId,
    odds: rareMaterials.map(({ name }) => {
      const includes = (roll: number) =>
        rollRuinsLoot(enemyId, () => roll).some(({ item }) => item === name);
      let hits = 0;
      for (let interval = 0; interval < 100; interval++) {
        const matches = includes((interval + 0.0001) / 100);
        assert.equal(matches, includes((interval + 0.9999) / 100));
        hits += Number(matches);
      }
      return hits / 100;
    }),
  }));

  console.log("\nLuck reward projections");
  console.table(
    ranks.map((rank) => {
      const multiplier = 1 + luck(rank);
      const koi = Math.min(0.1, 0.05 * multiplier);
      const murkfin = 0.75 - koi;
      return {
        rank,
        "Koi / bite %": display(100 * koi),
        "Koi / 50": display(DAILY_CAST_LIMIT * 0.8 * koi),
        "Fish gold / 50": display(
          DAILY_CAST_LIMIT * 0.8 * (murkfin + 0.25 * 3 + koi * 10),
        ),
        ...Object.fromEntries(
          eligible.map(({ enemyId, odds }) => {
            const boosted = odds.map((base) =>
              Math.min(base * multiplier, base * 2, 0.1),
            );
            return [
              enemyId,
              boosted
                .map((chance) => display(100 * chance))
                .concat(
                  display(boosted.reduce((sum, chance) => sum + chance, 0)),
                  display(
                    boosted.reduce(
                      (sum, chance, index) =>
                        sum + chance * rareMaterials[index].sellPrice,
                      0,
                    ),
                  ),
                )
                .join(" / "),
            ];
          }),
        ),
      };
    }),
  );
  console.log(
    "Ruins columns list Aether %, Core %, Fragment %, expected count, and gold.",
  );
}

function showHealing() {
  console.log(
    "\nPotion projections (capacity per potion; dose count and gold to cover deficit)",
  );
  console.table(
    ranks.map((rank) => ({
      rank,
      "Lesser / 30 HP": healingCost(rank, 10, 5, 30),
      "Potion / 55 HP": healingCost(rank, 50, 25, 55),
      "Greater / 115 HP": healingCost(rank, 100, 50, 115),
      "Superior / 210 HP": healingCost(rank, 180, 90, 210),
      "Supreme / 320 HP": healingCost(rank, 300, 150, 320),
    })),
  );
}

function healingCost(
  rank: number,
  base: number,
  price: number,
  deficit: number,
) {
  const hp = capacity(rank, base);
  const doses = Math.ceil(deficit / hp);
  return `${hp} (${display(hp / price)} HP/g); ${doses} for ${doses * price}g`;
}

type Fight = (
  player: Combatant,
  enemy: Combatant,
  gold?: number,
  options?: NonNullable<Parameters<typeof simulateBattle>[3]> & {
    playerCritBonus?: number;
  },
) => ReturnType<typeof simulateBattle>;

const fight: Fight = (player, enemy, gold, options) =>
  simulateBattle(
    { ...player, criticalChanceBonus: options?.playerCritBonus },
    enemy,
    gold,
    options,
  );

const classes = [
  ["Unaligned", classPassives.unaligned],
  ["Vanguard", classPassives.melee],
  ["Ranger", classPassives.ranged],
  ["Arcanist", classPassives.caster],
] as const;

function playerFor(level: number, passive: Combatant["passive"]): Combatant {
  let exp = 0;
  for (let previous = 1; previous < level; previous++) {
    exp += getProgression(exp).nextLevelXp!;
  }
  const { maxHp, attackPower, defense, speed } = getNaturalStats(exp);
  const tier = Math.floor((Math.max(10, level) - 10) / 10);
  const earlyGear = ruinsEquipment.filter((item) => item.level <= level);
  const weapon =
    tier > 0
      ? 6 + 3 * tier
      : earlyGear.filter((item) => item.type === "weapon").at(-1)!.effectValue;
  const armor =
    tier > 0
      ? 8 + 2 * tier
      : earlyGear.filter((item) => item.type === "armor").at(-1)!.effectValue;
  const accessory = passive?.id === "iron-resolve" ? 8 : 5;
  return {
    name: "Player",
    hp: maxHp + accessory,
    attackPower: attackPower + weapon,
    defense: defense + armor,
    speed,
    passive,
  };
}

function rollOptions(seed: number, bonus = 0) {
  return {
    playerCritBonus: bonus,
    random: seededRandom(seed),
    rollTimingTie: seededRandom(seed + samples),
  };
}

function builds(level: number) {
  const points = level - 1;
  const max = Math.min(points, rankCap);
  const half = Math.min(Math.floor(points / 2), rankCap);
  const third = Math.floor(points / 3);
  const remainder = points % 3;
  return [
    { name: "Baseline", luck: 0, dex: 0, end: 0 },
    { name: "Luck", luck: max, dex: 0, end: 0 },
    { name: "Dexterity", luck: 0, dex: max, end: 0 },
    { name: "Endurance", luck: 0, dex: 0, end: max },
    {
      name: "Balanced",
      luck: third + Number(remainder > 0),
      dex: third + Number(remainder > 1),
      end: third,
    },
    {
      name: "Dex/End",
      luck: 0,
      dex: Math.min(points - half, rankCap),
      end: half,
    },
    {
      name: "Luck/End",
      luck: Math.min(points - half, rankCap),
      dex: 0,
      end: half,
    },
  ];
}

function showBuilds() {
  console.log("\nCheckpoint builds, with final odds before any gear modifiers");
  console.table(
    levels.flatMap((level) =>
      builds(level).map((build) => ({
        level,
        build: build.name,
        "L/D/E": `${build.luck}/${build.dex}/${build.end}`,
        Unspent: level - 1 - build.luck - build.dex - build.end,
        "Koi / 50": display(
          DAILY_CAST_LIMIT * 0.8 * 0.05 * (1 + luck(build.luck)),
        ),
        "Non-Ranger crit %": display(100 * (0.05 + dexterity(build.dex))),
        "Lesser / Potion HP": `${capacity(build.end, 10)} / ${capacity(build.end, 50)}`,
      })),
    ),
  );
}

// Matched win deltas report an approximate 95% sampling interval in percentage points.
function winDelta(sum: number, discordant: number) {
  if (discordant === 0) return "0.00 (same sampled outcomes)";
  const mean = sum / samples;
  const error =
    1.96 * Math.sqrt((discordant / samples - mean ** 2) / (samples - 1));
  return `${display(100 * mean)} ± ${display(100 * error)}`;
}

function measureCombat(
  fight: Fight,
  player: Combatant,
  enemy: Combatant,
  rank: number,
  baselineHp = player.hp,
  recoveryTarget = player.hp,
) {
  const bonus = dexterity(rank);
  let wins = 0;
  let losses = 0;
  let alteredWins = 0;
  let discordant = 0;
  let allHp = 0;
  let winningHp = 0;
  let attacks = 0;
  let damage = 0;
  let clock = 0;
  let recovery = 0;
  for (let seed = 1; seed <= samples; seed++) {
    const result = fight(player, enemy, 0, rollOptions(seed, bonus));
    const baselineWin =
      rank === 0 && baselineHp === player.hp
        ? result.outcome === "win"
        : fight({ ...player, hp: baselineHp }, enemy, 0, rollOptions(seed))
            .outcome === "win";
    const won = result.outcome === "win";
    const lost = result.outcome === "loss";
    const change = Number(won) - Number(baselineWin);
    wins += Number(won);
    losses += Number(lost);
    alteredWins += change;
    discordant += Math.abs(change);
    allHp += result.playerHp;
    if (won) winningHp += result.playerHp;
    // Defeat needs revival before Sanctum can restore the remaining HP.
    recovery +=
      result.playerHp === 0
        ? 10 + recoveryTarget - 1
        : recoveryTarget - result.playerHp;
    clock += result.elapsedTime;
    for (const entry of result.battleLog) {
      if (entry.type === "attack" && entry.actor === "player") {
        attacks++;
        damage += entry.damage;
      }
    }
  }

  return {
    "Crit %": display(
      100 *
        (0.05 +
          bonus +
          (player.passive?.id === "precision"
            ? player.passive.criticalChanceBonus
            : 0)),
    ),
    "W/L/D %": [wins, losses, samples - wins - losses]
      .map((count) => display((100 * count) / samples))
      .join(" / "),
    "Win delta pp": winDelta(alteredWins, discordant),
    "Damage/hit": attacks ? display(damage / attacks) : "—",
    "Player attacks": display(attacks / samples),
    "Damage/fight": display(damage / samples),
    "Mean clock": display(clock / samples),
    "Mean HP all/wins":
      display(allHp / samples) +
      " / " +
      (wins ? display(winningHp / wins) : "—"),
    "Restore gold": display(recovery / samples),
  };
}

function showCombat(fight: Fight) {
  for (const level of levels) {
    const opponent = createTrainingDummy(level);
    const rows = (level === 2 ? classes.slice(0, 1) : classes).flatMap(
      ([name, passive]) => {
        const player = playerFor(level, passive);
        return [...new Set(builds(level).map(({ dex }) => dex))].map(
          (rank) => ({
            class: name,
            rank,
            ...measureCombat(fight, player, opponent, rank),
          }),
        );
      },
    );
    console.log(
      `\nLevel ${level} vs Dummy ${level}${level > 10 ? " (projection)" : ""}`,
    );
    console.table(rows);
  }

  const player = playerFor(10, classPassives.ranged);
  console.log("\nLevel 10 Ranger vs Dummy 10, raw Speed sensitivity");
  console.table(
    [5, 10, 20].flatMap((speed) =>
      [0, 9, 40].map((rank) => ({
        speed,
        rank,
        ...measureCombat(
          fight,
          { ...player, speed },
          createTrainingDummy(10),
          rank,
        ),
      })),
    ),
  );
}

const trip = (
  ["vault-scavenger", "fractured-sentinel", "alloy-warden"] as const
).map((id) => getRuinsEncounter(id).enemy);

function simulateTrip(
  fight: Fight,
  player: Combatant,
  dex: number,
  end: number,
  seed: number,
) {
  let hp = player.hp;
  let potions = 0;
  for (const [index, enemy] of trip.entries()) {
    const result = fight(
      { ...player, hp },
      enemy,
      0,
      rollOptions(seed + index * 2 * samples, dexterity(dex)),
    );
    hp = result.playerHp;
    if (result.outcome !== "win") return { won: false, hp, potions };
    if (index < trip.length - 1 && hp < player.hp * 0.75) {
      const healed = applyItemEffect(
        { hp, maxHp: player.hp },
        "heal",
        capacity(end, 10),
      );
      if (healed) {
        hp = healed.hp;
        potions++;
      }
    }
  }
  return { won: true, hp, potions };
}

function showRuins(fight: Fight) {
  for (const level of [3, 5, 10]) {
    console.log(
      `\nLevel ${level} Floor 1 encounter sequence, full HP at entry`,
    );
    const rows = classes.flatMap(([name, passive]) => {
      const player = playerFor(level, passive);
      const measurements = new Map<string, ReturnType<typeof measureTrip>>();
      return builds(level).map((build) => {
        const key = `${build.dex}/${build.end}`;
        const result =
          measurements.get(key) ??
          measureTrip(fight, player, build.dex, build.end);
        measurements.set(key, result);
        return {
          class: name,
          build: build.name,
          "L/D/E": `${build.luck}/${build.dex}/${build.end}`,
          ...result,
        };
      });
    });
    console.table(rows);
  }

  const warden = trip[2];
  console.log(
    "\nLevel 3 injured Warden checkpoint: start at 1 HP and drink one Lesser Potion",
  );
  console.table(
    classes.flatMap(([name, passive]) => {
      const player = playerFor(3, passive);
      return [
        { dex: 0, end: 0 },
        { dex: 2, end: 0 },
        { dex: 0, end: 2 },
      ].map(({ dex, end }) => ({
        class: name,
        dex,
        end,
        "Max HP": player.hp,
        "Starting HP": 1 + capacity(end, 10),
        ...measureCombat(
          fight,
          { ...player, hp: 1 + capacity(end, 10) },
          warden,
          dex,
          11,
          player.hp,
        ),
      }));
    }),
  );
}

function measureTrip(
  fight: Fight,
  player: Combatant,
  dex: number,
  end: number,
) {
  let wins = 0;
  let discordant = 0;
  let alteredWins = 0;
  let potions = 0;
  let hp = 0;
  let cost = 0;
  for (let seed = 1; seed <= samples; seed++) {
    const result = simulateTrip(fight, player, dex, end, seed);
    const baseline =
      dex || end ? simulateTrip(fight, player, 0, 0, seed) : result;
    const change = Number(result.won) - Number(baseline.won);
    wins += Number(result.won);
    alteredWins += change;
    discordant += Math.abs(change);
    potions += result.potions;
    hp += result.hp;
    cost +=
      5 * result.potions +
      (result.hp ? player.hp - result.hp : 10 + player.hp - 1);
  }
  return {
    "Finish %": display((100 * wins) / samples),
    "Finish delta pp": winDelta(alteredWins, discordant),
    "Lesser used": display(potions / samples),
    "Ending HP": display(hp / samples),
    "Supply + recovery gold": display(cost / samples),
  };
}

function main() {
  for (const [, passive] of classes) {
    const player = playerFor(3, passive);
    for (const seed of [1, 2, 10, 100]) {
      assert.deepEqual(
        fight(player, trip[2], 0, rollOptions(seed)),
        simulateBattle(player, trip[2], 0, rollOptions(seed)),
      );
    }
  }
  showCurves();
  showRewards();
  showHealing();
  console.log("\nProgression checkpoints and maximum individual investment");
  console.table(
    levels.map((level) => ({
      level,
      points: level - 1,
      singleAptitudeMax: Math.min(level - 1, rankCap),
    })),
  );
  showCombat(fight);
  showRuins(fight);
  showBuilds();
}

main();
