import {
  getRuinsEncounter,
  ruinsEnemies,
  type RuinsEnemyId,
} from "./ruins-encounters";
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
export function getRuinsBattleIntroduction(enemyName: string) {
  const encounter = ruinsEnemies.find(({ enemy }) => enemy.name === enemyName);
  return {
    enemyPortrait: encounter?.portrait ?? "/images/enemy-placeholder.webp",
    // Optional opponents already have a description before the player engages.
    enemyDescription: encounter?.classification
      ? undefined
      : encounter?.description,
  };
}

export function getRuinsEnemy(enemies: RuinsEnemy[] | null, position: number) {
  return enemies?.find(({ tile }) => tile === position);
}

/** Special encounters are revealed only when the player occupies their tile. */
export function getRuinsSpecialEncounter(
  floor: RuinsFloor,
  enemies: RuinsEnemy[],
  position: number,
) {
  const instance = getRuinsEnemy(enemies, position);
  if (!instance) return;
  const encounter = getRuinsEncounter(instance.enemyId);
  const classification = encounter.classification;
  if (!classification) return;
  const available =
    classification === "Boss"
      ? floor.boss?.enemyId === instance.enemyId && floor.boss.tile === position
      : floor.optionalEncounters?.some(
          ({ enemyId }) => enemyId === instance.enemyId,
        ) && !floor.reserved.has(position);
  if (available) return { instance, encounter, classification };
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
  const takeTile = () =>
    available.splice(Math.floor(random() * available.length), 1)[0];
  const enemies = Array.from({ length: count }, () => ({
    tile: takeTile(),
    enemyId: weightedEnemy(random, floor),
  }));
  if (floor.boss) enemies.push({ ...floor.boss });
  const spawned =
    floor.optionalEncounters?.filter(({ chance }) => random() < chance) ?? [];
  for (const { enemyId } of spawned)
    enemies.push({ tile: takeTile(), enemyId });
  return enemies;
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
