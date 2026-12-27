import {
  counter,
  decode,
  record,
  validBattleLootItem,
  validClearBonus,
  validRuinsStats,
} from "./ruins-state";
import type { ItemRarity } from "../db/schema";
import type { RuinsFloorId } from "./ruins-floors";
import type { RuinsBattle } from "./ruins";
import { getProgression } from "./progression";
import { RECALL_BEACON } from "./ruins-map";

export type RuinsSummaryItem = {
  id: number;
  name: string;
  image: string | null;
  quantity: number;
  rarity?: ItemRarity;
};

export type RuinsClearBonus = {
  gold: number;
  xp: number;
  potion?: RuinsSummaryItem;
};

export type RuinsExpeditionStats = {
  goldAcquired: number;
  xpGained: number;
  itemsAcquired: RuinsSummaryItem[];
  levelsGained: number;
  enemiesEncountered: number;
  enemiesDefeated: number;
  specialVictories?: string[];
  discoveriesMade: number;
  hpLost: number;
  consumablesUsed: RuinsSummaryItem[];
};

export type RuinsExpeditionOutcome = "exit" | "recall" | "defeat" | "draw";

export type RuinsFloorSummary = {
  floorId: RuinsFloorId;
  name: string;
  tilesExplored: number;
  totalTiles: number;
  completed: boolean;
  clearBonus?: RuinsClearBonus;
};

export type RuinsExpeditionSummary = RuinsExpeditionStats & {
  clearBonus?: RuinsClearBonus;
  outcome: RuinsExpeditionOutcome;
  tilesExplored: number;
  totalTiles: number;
  remainingHp: number;
  maximumHp: number;
  terminalBattle?: RuinsBattle;
} & (
    | { version?: undefined }
    | {
        version: 2;
        floors: RuinsFloorSummary[];
        deepestFloor: RuinsFloorId;
        terminalFloor?: RuinsFloorId;
      }
  );

export function emptyRuinsStats(): RuinsExpeditionStats {
  return {
    goldAcquired: 0,
    xpGained: 0,
    itemsAcquired: [],
    levelsGained: 0,
    enemiesEncountered: 0,
    enemiesDefeated: 0,
    discoveriesMade: 0,
    hpLost: 0,
    consumablesUsed: [],
  };
}

/** Returns a new grouped list, adding the quantity to an existing item ID. */
export function addSummaryItem(
  entries: RuinsSummaryItem[],
  item: RuinsSummaryItem,
) {
  const existing = entries.find(({ id }) => id === item.id);
  return existing
    ? entries.map((entry) =>
        entry.id === item.id
          ? { ...entry, quantity: entry.quantity + item.quantity }
          : entry,
      )
    : [...entries, item];
}

/** Counts level boundaries crossed by this award without relying on ending XP. */
export function levelsGained(startingXp: number, xpGained: number) {
  return (
    getProgression(startingXp + xpGained).level -
    getProgression(startingXp).level
  );
}

export const recallBeaconSummaryItem = (id: number, image: string | null) => ({
  id,
  name: RECALL_BEACON,
  image,
  quantity: 1,
});

function validEffect(effect: unknown) {
  if (!record(effect) || typeof effect.name !== "string") return false;
  return (
    effect.id === "precision" ||
    ((effect.id === "iron-resolve" ||
      effect.id === "arcane-surge" ||
      effect.id === "piercing-shot") &&
      counter(effect.damage))
  );
}

function validAction(entry: unknown) {
  if (!record(entry)) return false;
  if (entry.type === "ability") {
    if (typeof entry.enemy !== "string") return false;
    return entry.ability === "frenzy"
      ? counter(entry.attackPower)
      : entry.ability === "regeneration" &&
          counter(entry.restored) &&
          counter(entry.hp);
  }
  return (
    entry.type === "attack" &&
    (entry.actor === "player" || entry.actor === "enemy") &&
    typeof entry.player === "string" &&
    typeof entry.target === "string" &&
    typeof entry.critical === "boolean" &&
    counter(entry.damage) &&
    counter(entry.hp) &&
    (entry.passiveEffects === undefined ||
      (Array.isArray(entry.passiveEffects) &&
        entry.passiveEffects.every(validEffect)))
  );
}

// A victory continues the expedition. Only a loss or draw ends it in combat.
function validTerminalBattle(battle: unknown, outcome: unknown) {
  if (!record(battle) || !Array.isArray(battle.battleLog)) return false;
  const encounter: unknown = battle.battleLog[0];
  const end: unknown = battle.battleLog.at(-1);
  return (
    ((outcome === "defeat" && battle.outcome === "loss") ||
      (outcome === "draw" && battle.outcome === "draw")) &&
    typeof battle.enemyName === "string" &&
    counter(battle.startingPlayerHp) &&
    battle.startingPlayerHp > 0 &&
    counter(battle.startingEnemyHp) &&
    battle.startingEnemyHp > 0 &&
    counter(battle.playerHp) &&
    battle.playerHp <= battle.startingPlayerHp &&
    counter(battle.enemyHp) &&
    battle.enemyHp <= battle.startingEnemyHp &&
    counter(battle.goldEarned) &&
    counter(battle.xpEarned) &&
    typeof battle.elapsedTime === "number" &&
    Number.isFinite(battle.elapsedTime) &&
    battle.elapsedTime >= 0 &&
    Array.isArray(battle.loot) &&
    battle.loot.every(validBattleLootItem) &&
    record(encounter) &&
    encounter.type === "encounter" &&
    typeof encounter.target === "string" &&
    typeof encounter.player === "string" &&
    battle.battleLog.slice(1, -1).every(validAction) &&
    record(end) &&
    end.type === "outcome" &&
    end.result === battle.outcome &&
    typeof end.player === "string" &&
    (end.reward === undefined || counter(end.reward))
  );
}

function validExploration({
  tilesExplored,
  totalTiles,
}: Record<string, unknown>) {
  return (
    counter(totalTiles) &&
    totalTiles > 0 &&
    counter(tilesExplored) &&
    tilesExplored <= totalTiles
  );
}

function validFloor(floor: unknown): floor is RuinsFloorSummary {
  return (
    record(floor) &&
    (floor.floorId === "floor-1" || floor.floorId === "floor-2") &&
    typeof floor.name === "string" &&
    typeof floor.completed === "boolean" &&
    validExploration(floor) &&
    (floor.clearBonus === undefined ||
      (floor.floorId === "floor-1" &&
        floor.completed &&
        validClearBonus(floor.clearBonus)))
  );
}

function validSummary(value: unknown): value is RuinsExpeditionSummary {
  if (
    !record(value) ||
    (value.outcome !== "exit" &&
      value.outcome !== "recall" &&
      value.outcome !== "defeat" &&
      value.outcome !== "draw") ||
    !validExploration(value) ||
    !counter(value.maximumHp) ||
    value.maximumHp === 0 ||
    !counter(value.remainingHp) ||
    value.remainingHp > value.maximumHp ||
    (value.terminalBattle !== undefined &&
      !validTerminalBattle(value.terminalBattle, value.outcome))
  )
    return false;

  return validFloors(value) && validRuinsStats(value);
}

// Version 2 copies Floor 1's award to the summary for the reward callout.
function sameBonus(
  summary: RuinsClearBonus | undefined,
  floor: RuinsClearBonus | undefined,
) {
  if (!summary || !floor) return summary === floor;
  const summaryPotion = summary.potion;
  const floorPotion = floor.potion;
  return (
    summary.gold === floor.gold &&
    summary.xp === floor.xp &&
    summaryPotion?.id === floorPotion?.id &&
    summaryPotion?.name === floorPotion?.name &&
    summaryPotion?.image === floorPotion?.image &&
    summaryPotion?.quantity === floorPotion?.quantity &&
    summaryPotion?.rarity === floorPotion?.rarity
  );
}

function validFloors(value: Record<string, unknown>) {
  const bonus = value.clearBonus;
  if (bonus !== undefined && !validClearBonus(bonus)) return false;
  if (value.version === undefined)
    return (
      value.floors === undefined &&
      value.deepestFloor === undefined &&
      value.terminalFloor === undefined
    );
  if (
    value.version !== 2 ||
    !Array.isArray(value.floors) ||
    !value.floors.every(validFloor)
  )
    return false;
  const firstFloor = value.floors.find((floor) => floor.floorId === "floor-1");
  const visited = new Set(value.floors.map((floor) => floor.floorId));
  return (
    sameBonus(bonus, firstFloor?.clearBonus) &&
    visited.size === value.floors.length &&
    visited.size > 0 &&
    value.deepestFloor === (visited.has("floor-2") ? "floor-2" : "floor-1") &&
    (value.terminalFloor === undefined ||
      value.floors.some((floor) => floor.floorId === value.terminalFloor)) &&
    value.tilesExplored ===
      value.floors.reduce((sum, floor) => sum + floor.tilesExplored, 0) &&
    value.totalTiles ===
      value.floors.reduce((sum, floor) => sum + floor.totalTiles, 0)
  );
}

/** Read historical records against their saved totals, independent of live maps and inventory. */
export function readRuinsSummary(raw: string | null) {
  if (raw === null) return { kind: "missing" } as const;
  const summary = decode(raw);
  if (!validSummary(summary)) return { kind: "unavailable" } as const;
  return { kind: "available", summary } as const;
}
