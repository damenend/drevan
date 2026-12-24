import { sql } from "drizzle-orm";
import { users, items } from "../db/schema";
import { ruinsEncounterDefinitions } from "./ruins-encounters";
import type { RuinsDiscovery } from "./ruins-discoveries";
import {
  getSavedRuinsFloor,
  isRuinsTile,
  type RuinsFloorId,
  type RuinsInteractionId,
} from "./ruins-floors";
import { getRuinsSpecialEncounter, type RuinsEnemy } from "./ruins-map";
import type { RuinsClearBonus, RuinsExpeditionStats } from "./ruins-summary";

export type RuinsFloorState = {
  floorId: RuinsFloorId;
  definitionVersion: number;
  explored: number[];
  enemies: RuinsEnemy[];
  discoveries: RuinsDiscovery[];
  completed: boolean;
  claimedInteractions?: RuinsInteractionId[];
  clearBonus?: RuinsClearBonus;
};

export type RuinsState = {
  version: 1;
  currentFloor: RuinsFloorId;
  floors: RuinsFloorState[];
};

/** Resolves a saved visit against its exact definition version. */
export function getRuinsVisit(state: RuinsState, floorId = state.currentFloor) {
  if (state.version !== 1) return undefined;
  const visit = state.floors.find((entry) => entry.floorId === floorId);
  const floor =
    visit && getSavedRuinsFloor(visit.floorId, visit.definitionVersion);
  return floor && visit ? { floor, visit } : undefined;
}

// A SQL expression skips Drizzle's automatic JSON decoder on just these reads.
export const expeditionFields = {
  ruinsTile: users.ruinsTile,
  ruinsRevision: users.ruinsRevision,
  ruinsState: sql<string | null>`${users.ruinsState}`,
  ruinsStats: sql<string | null>`${users.ruinsStats}`,
};

export function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function counter(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

/** Migration 0027 reserves the last safe integer beyond the stored revision range. */
export function validRuinsRevision(value: number) {
  return counter(value) && value < Number.MAX_SAFE_INTEGER;
}

export const unsafeExpeditionAction =
  "Drevan cannot save this action safely. Your progress is unchanged. Please contact the maintainer.";

export function validBattleLootItem(
  item: unknown,
): item is Record<string, unknown> {
  return (
    record(item) &&
    typeof item.name === "string" &&
    counter(item.quantity) &&
    item.quantity > 0 &&
    (item.rarity === undefined ||
      items.rarity.enumValues.some((rarity) => rarity === item.rarity))
  );
}

function validItem(item: unknown) {
  return (
    validBattleLootItem(item) &&
    counter(item.id) &&
    item.id > 0 &&
    (item.image === null || typeof item.image === "string")
  );
}

export function validRuinsStats(stats: unknown): stats is RuinsExpeditionStats {
  return (
    record(stats) &&
    [
      stats.goldAcquired,
      stats.xpGained,
      stats.levelsGained,
      stats.enemiesEncountered,
      stats.enemiesDefeated,
      stats.discoveriesMade,
      stats.hpLost,
    ].every(counter) &&
    Array.isArray(stats.itemsAcquired) &&
    stats.itemsAcquired.every(validItem) &&
    Array.isArray(stats.consumablesUsed) &&
    stats.consumablesUsed.every(validItem) &&
    (stats.specialVictories === undefined ||
      (Array.isArray(stats.specialVictories) &&
        stats.specialVictories.every((name) => typeof name === "string")))
  );
}

export function validClearBonus(
  clearBonus: unknown,
): clearBonus is RuinsClearBonus {
  return (
    record(clearBonus) &&
    counter(clearBonus.gold) &&
    counter(clearBonus.xp) &&
    (clearBonus.potion === undefined || validItem(clearBonus.potion))
  );
}

function validVisit(visit: unknown): visit is RuinsFloorState {
  if (!record(visit)) return false;
  const floor = getSavedRuinsFloor(visit.floorId, visit.definitionVersion);
  if (
    !floor ||
    typeof visit.completed !== "boolean" ||
    !Array.isArray(visit.explored) ||
    !visit.explored.every((tile) => isRuinsTile(floor, tile)) ||
    !Array.isArray(visit.enemies) ||
    !Array.isArray(visit.discoveries)
  )
    return false;

  const occupied = new Set<number>();
  for (const enemy of visit.enemies) {
    if (
      !record(enemy) ||
      !counter(enemy.tile) ||
      !isRuinsTile(floor, enemy.tile) ||
      occupied.has(enemy.tile) ||
      typeof enemy.enemyId !== "string" ||
      !Object.hasOwn(ruinsEncounterDefinitions, enemy.enemyId)
    )
      return false;
    // Saved ordinary populations need not match today's spawn weights.
    const instance = {
      tile: enemy.tile,
      enemyId: enemy.enemyId as RuinsEnemy["enemyId"],
    };
    if (ruinsEncounterDefinitions[instance.enemyId].classification) {
      if (!getRuinsSpecialEncounter(floor, [instance], instance.tile))
        return false;
    } else if (floor.reserved.has(instance.tile)) return false;
    occupied.add(enemy.tile);
  }
  const found = new Set<string>();
  for (const discovery of visit.discoveries) {
    if (
      !record(discovery) ||
      !counter(discovery.tile) ||
      !isRuinsTile(floor, discovery.tile) ||
      floor.reserved.has(discovery.tile) ||
      occupied.has(discovery.tile) ||
      typeof discovery.id !== "string" ||
      found.has(discovery.id) ||
      !floor.population.discoveries.some((id) => id === discovery.id) ||
      typeof discovery.claimed !== "boolean"
    )
      return false;
    occupied.add(discovery.tile);
    found.add(discovery.id);
  }
  const { claimedInteractions, clearBonus } = visit;
  return (
    (claimedInteractions === undefined ||
      (Array.isArray(claimedInteractions) &&
        claimedInteractions.every((id) =>
          floor.interactions.some((entry) => entry.id === id),
        ))) &&
    (clearBonus === undefined ||
      (visit.completed &&
        floor.completionReward &&
        validClearBonus(clearBonus)))
  );
}

function validState(state: unknown, tile: number): state is RuinsState {
  if (!record(state) || state.version !== 1 || !Array.isArray(state.floors))
    return false;
  const visited = new Set<RuinsFloorId>();
  for (const visit of state.floors) {
    if (!validVisit(visit) || visited.has(visit.floorId)) return false;
    visited.add(visit.floorId);
  }
  const current = state.floors.find(
    (visit) => visit.floorId === state.currentFloor,
  );
  const floor =
    current && getSavedRuinsFloor(current.floorId, current.definitionVersion);
  return Boolean(floor && isRuinsTile(floor, tile));
}

export function decode(raw: string): unknown {
  if (typeof raw !== "string") return undefined;
  try {
    return JSON.parse(raw);
  } catch (error) {
    if (error instanceof SyntaxError) return undefined;
    throw error;
  }
}

/** Only paired SQL NULLs represent no visit. Migration 0027 permits absent counters. */
export function readExpedition(row: {
  ruinsTile: number | null;
  ruinsRevision: number;
  ruinsState: string | null;
  ruinsStats: string | null;
}) {
  const invalid = { kind: "unsupported" } as const;
  if (!validRuinsRevision(row.ruinsRevision)) return invalid;
  if (
    row.ruinsTile === null &&
    row.ruinsState === null &&
    row.ruinsStats === null
  )
    return { kind: "outside", ruinsState: null, ruinsStats: null } as const;
  if (row.ruinsTile === null || row.ruinsState === null) return invalid;
  const ruinsState = decode(row.ruinsState);
  if (!validState(ruinsState, row.ruinsTile)) return invalid;
  let ruinsStats: RuinsExpeditionStats | null = null;
  if (row.ruinsStats !== null) {
    const stats = decode(row.ruinsStats);
    if (!validRuinsStats(stats)) return invalid;
    ruinsStats = stats;
  }
  return { kind: "active", ruinsState, ruinsStats } as const;
}
