import { ruinsEnemies, type RuinsEnemyId } from "./ruins-encounters";
export {
  getRuinsEncounter,
  ruinsEnemies,
  ruinsEncounterDefinitions,
} from "./ruins-encounters";

import {
  floorOne,
  isRuinsTile,
  ruinsPopulationCount,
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

export type RuinsEnemy = { enemyId: RuinsEnemyId; tile: number };

/** Saved encounter reports identify opponents by name, including older summaries. */
export function getRuinsEnemyPortrait(enemyName: string) {
  const encounter = ruinsEnemies.find(({ enemy }) => enemy.name === enemyName);
  return encounter?.portrait ?? "/images/enemy-placeholder.webp";
}

export function getRuinsEnemy(enemies: RuinsEnemy[] | null, position: number) {
  return enemies?.find(({ tile }) => tile === position);
}

function weightedEnemy(random: () => number, floor: RuinsFloor): RuinsEnemyId {
  const entries = (
    Object.entries(floor.population.weights) as [RuinsEnemyId, number][]
  ).filter(([, weight]) => weight > 0);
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
  const count = ruinsPopulationCount(floor, available.length);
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
