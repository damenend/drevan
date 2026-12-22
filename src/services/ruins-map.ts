import type { Combatant } from "./battle";
import type { RuinsEnemyId } from "./ruins-loot";

import {
  floorOne,
  isRuinsTile,
  ruinsPopulationTiles,
  type RuinsFloor,
} from "./ruins-floors";
export {
  RUINS_SIZE,
  RUINS_ENTRANCE,
  RUINS_NEXT_FLOOR,
  RUINS_ENEMY_DENSITY,
  RUINS_ENCOUNTER_WEIGHTS,
} from "./ruins-floors";
export const RECALL_BEACON = "Recall Beacon";

export type RuinsEncounter = {
  enemyId: RuinsEnemyId;
  enemy: Combatant;
  portrait?: string;
  goldReward: { min: number; max: number };
  xpReward: number;
  trainingLevel: number;
  description: string;
};

export type RuinsEnemy = { enemyId: RuinsEnemyId; tile: number };

export const ruinsEncounterDefinitions: Readonly<
  Record<RuinsEnemyId, RuinsEncounter>
> = {
  "vault-scavenger": {
    enemyId: "vault-scavenger",
    enemy: {
      name: "Vault Scavenger",
      hp: 18,
      attackPower: 4,
      speed: 4,
      defense: 0,
    },
    xpReward: 30,
    goldReward: { min: 25, max: 35 },
    trainingLevel: 3,
    description:
      "Claws rake through a heap of wiring. The scavenger pauses when you draw near.",
  },
  "fractured-sentinel": {
    enemyId: "fractured-sentinel",
    enemy: {
      name: "Fractured Sentinel",
      hp: 24,
      attackPower: 5,
      speed: 5,
      defense: 2,
    },
    xpReward: 40,
    goldReward: { min: 35, max: 45 },
    trainingLevel: 4,
    description:
      "The damaged sentinel turns with a scrape of metal. Its red eye follows you.",
  },
  "alloy-warden": {
    enemyId: "alloy-warden",
    enemy: {
      name: "Alloy Warden",
      hp: 28,
      attackPower: 6,
      speed: 6,
      defense: 2,
    },
    xpReward: 50,
    goldReward: { min: 45, max: 55 },
    trainingLevel: 5,
    description:
      "The warden stands before the buried vault. Its armor shifts as it turns toward you.",
  },
};

export const ruinsEnemies = Object.values(ruinsEncounterDefinitions);
export function getRuinsEncounter(enemyId: RuinsEnemyId) {
  return ruinsEncounterDefinitions[enemyId];
}

/** Saved encounter reports identify opponents by name, including older summaries. */
export function getRuinsEnemyPortrait(enemyName: string) {
  const encounter = ruinsEnemies.find(({ enemy }) => enemy.name === enemyName);
  return encounter?.portrait ?? "/images/enemy-placeholder.webp";
}

export function getRuinsEnemy(enemies: RuinsEnemy[] | null, position: number) {
  return enemies?.find(({ tile }) => tile === position);
}

function weightedEnemy(random: () => number, floor: RuinsFloor): RuinsEnemyId {
  const entries = Object.entries(floor.population.weights) as [
    RuinsEnemyId,
    number,
  ][];
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
  let roll = random() * total;
  for (const [enemyId, weight] of entries) {
    roll -= weight;
    if (roll < 0) return enemyId;
  }
  return entries.at(-1)![0];
}

/** Generates a finite population on distinct eligible tiles. */
export function generateRuinsEnemies(
  random = Math.random,
  floor = floorOne,
): RuinsEnemy[] {
  const available = ruinsPopulationTiles(floor);
  const count = Math.round(available.length * floor.population.density);
  return Array.from({ length: count }, () => {
    const [position] = available.splice(
      Math.floor(random() * available.length),
      1,
    );
    return { tile: position, enemyId: weightedEnemy(random, floor) };
  });
}

/** Checks that both tiles are traversable cardinal neighbors on this floor. */
export function canMoveInRuins(
  from: number,
  to: number,
  floor = floorOne,
): boolean {
  if (!isRuinsTile(floor, from) || !isRuinsTile(floor, to)) return false;
  const dx = Math.abs((from % floor.width) - (to % floor.width));
  const dy = Math.abs(
    Math.floor(from / floor.width) - Math.floor(to / floor.width),
  );
  return dx + dy === 1;
}
