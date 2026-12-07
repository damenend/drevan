// Historical V2.1 comparison. Run on checkout 4009da5, before the simulator
// applies the Speed curve itself. This script applies the candidate externally.
import {
  createTrainingDummy,
  simulateBattle,
  type Combatant,
} from "../src/services/battle";
import { classPassives } from "../src/services/class-passives";
import { ruinsEncounterDefinitions } from "../src/services/ruins-map";
import { seededRandom } from "./seeded-random";

const fights = 5000;
const { enemy: scavenger } = ruinsEncounterDefinitions["vault-scavenger"];
const { enemy: sentinel } = ruinsEncounterDefinitions["fractured-sentinel"];
const { enemy: warden } = ruinsEncounterDefinitions["alloy-warden"];

const growthCandidates = [
  { name: "+1 AP, +2 HP", attack: 1, health: 2 },
  { name: "+1 AP, +3 HP", attack: 1, health: 3 },
  { name: "+2 AP, +3 HP", attack: 2, health: 3 },
];

function curve(speed: number) {
  return speed > 5 ? Math.sqrt(5 * speed) : speed;
}

function summarize(
  player: Combatant,
  enemy: Combatant,
  speedRule: "linear" | "curved" | "even",
) {
  const speed = speedRule === "linear" ? (value: number) => value : curve;
  const playerSpeed = speed(player.speed);
  const enemySpeed = speed(enemy.speed);
  const initiative =
    speedRule === "even" ? 0.5 : playerSpeed / (playerSpeed + enemySpeed);
  let wins = 0;
  let draws = 0;
  let hpLost = 0;
  let playerOpeners = 0;
  let enemyOpeners = 0;

  for (let seed = 1; seed <= fights; seed++) {
    const playerStarts = seededRandom(seed)() < initiative;
    const hitRoll = seededRandom(seed + fights);
    let firstRoll = true;
    const result = simulateBattle(
      { ...player, speed: playerSpeed },
      { ...enemy, speed: enemySpeed },
      0,
      {
        random: () => {
          // The simulator rolls initiative first. Keep hit and tie rolls
          // independent so each rule variant starts with the same streams.
          if (!firstRoll) return hitRoll();
          firstRoll = false;
          return playerStarts ? 0 : 1 - Number.EPSILON;
        },
        rollTimingTie: seededRandom(seed + 2 * fights),
      },
    );
    wins += Number(result.outcome === "win");
    draws += Number(result.outcome === "draw");
    hpLost += player.hp - result.playerHp;
    if (result.battleLog.length === 3) {
      playerOpeners += Number(result.outcome === "win");
      enemyOpeners += Number(result.outcome === "loss");
    }
  }

  const percent = (count: number) => ((100 * count) / fights).toFixed(1);
  return {
    "Win %": percent(wins),
    "Draw %": percent(draws),
    "HP lost": (hpLost / fights).toFixed(1),
    "Player opening KO %": percent(playerOpeners),
    "Enemy opening KO %": percent(enemyOpeners),
  };
}

const growthCases = [
  {
    name: "L1 bare / Dummy 1",
    level: 1,
    weapon: 0,
    armor: 0,
    enemy: createTrainingDummy(1),
  },
  {
    name: "L1 +1 pair / Dummy 1",
    level: 1,
    weapon: 1,
    armor: 3,
    enemy: createTrainingDummy(1),
  },
  {
    name: "L1 bare / Dummy 4",
    level: 1,
    weapon: 0,
    armor: 0,
    enemy: createTrainingDummy(4),
  },
  {
    name: "L1 +1 pair / Dummy 4",
    level: 1,
    weapon: 1,
    armor: 3,
    enemy: createTrainingDummy(4),
  },
  {
    name: "L1 bare / Scavenger",
    level: 1,
    weapon: 0,
    armor: 0,
    enemy: scavenger,
  },
  {
    name: "L1 +1 pair / Sentinel",
    level: 1,
    weapon: 1,
    armor: 3,
    enemy: sentinel,
  },
  { name: "L1 +1 pair / Warden", level: 1, weapon: 1, armor: 3, enemy: warden },
  { name: "L3 +2 pair / Warden", level: 3, weapon: 2, armor: 4, enemy: warden },
  {
    name: "L3 +2 pair at 10 HP / Warden",
    level: 3,
    weapon: 2,
    armor: 4,
    enemy: warden,
    currentHp: 10,
  },
  {
    name: "L10 +6 pair / Dummy 10",
    level: 10,
    weapon: 6,
    armor: 8,
    enemy: createTrainingDummy(10),
  },
  {
    name: "L50 +10 pair / Dummy 50",
    level: 50,
    weapon: 18,
    armor: 16,
    enemy: createTrainingDummy(50),
  },
  {
    name: "L50 +10 pair / Dummy 30",
    level: 50,
    weapon: 18,
    armor: 16,
    enemy: createTrainingDummy(30),
  },
];

console.table(
  growthCases.flatMap(({ name, level, weapon, armor, enemy, currentHp }) =>
    growthCandidates
      .slice(0, level === 1 ? 1 : growthCandidates.length)
      .map(({ name: growth, attack, health }) => ({
        Match: name,
        Growth: level === 1 ? "Shared starter" : growth,
        ...summarize(
          {
            name: "Unaligned",
            hp: currentHp ?? 25 + health * (level - 1),
            attackPower: 10 + attack * (level - 1) + weapon,
            speed: 5,
            defense: armor,
          },
          enemy,
          "curved",
        ),
      })),
  ),
);

const speedCases = [
  {
    name: "Starter +1 pair / Warden",
    player: {
      name: "Unaligned",
      hp: 25,
      attackPower: 11,
      speed: 5,
      defense: 3,
    },
    enemy: warden,
  },
  {
    name: "L50 +10 pair / Dummy 50",
    player: {
      name: "Unaligned",
      hp: 172,
      attackPower: 77,
      speed: 5,
      defense: 16,
    },
    enemy: createTrainingDummy(50),
  },
  {
    name: "Legacy L100 mixed / pure Arcanist",
    player: {
      name: "Mixed",
      hp: 25,
      attackPower: 190,
      speed: 55,
      defense: 26,
      passive: classPassives.caster,
    },
    enemy: {
      name: "Pure",
      hp: 25,
      attackPower: 340,
      speed: 5,
      defense: 26,
      passive: classPassives.caster,
    },
  },
];

console.table(
  [
    {
      name: "Legacy L3 split offense / Warden",
      player: {
        name: "Unaligned",
        hp: 25,
        attackPower: 14,
        speed: 5,
        defense: 4,
      },
      enemy: warden,
    },
    {
      name: "Legacy L10 strength Vanguard / Dummy 10",
      player: {
        name: "Vanguard",
        hp: 25,
        attackPower: 53,
        speed: 5,
        defense: 8,
        passive: classPassives.melee,
      },
      enemy: createTrainingDummy(10),
    },
  ].map(({ name, player, enemy }) => ({
    Match: name,
    ...summarize(player, enemy, "linear"),
  })),
);

console.table(
  speedCases.flatMap(({ name, player, enemy }) =>
    (["linear", "curved", "even"] as const).map((rule) => ({
      Match: name,
      Speed: rule === "even" ? "Curve, even initiative" : rule,
      ...summarize(player, enemy, rule),
    })),
  ),
);
