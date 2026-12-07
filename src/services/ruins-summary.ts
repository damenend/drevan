import type { ItemRarity } from "../db/schema";
import type { RuinsBattle } from "./ruins";
import { getProgression } from "./progression";
import { RECALL_BEACON, RUINS_ENTRANCE, RUINS_SIZE } from "./ruins-map";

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
  discoveriesMade: number;
  hpLost: number;
  consumablesUsed: RuinsSummaryItem[];
  clearBonus?: RuinsClearBonus;
};

export type RuinsExpeditionOutcome = "exit" | "recall" | "defeat" | "draw";

export type RuinsExpeditionSummary = RuinsExpeditionStats & {
  outcome: RuinsExpeditionOutcome;
  tilesExplored: number;
  totalTiles: number;
  remainingHp: number;
  maximumHp: number;
  terminalBattle?: RuinsBattle;
};

export const RUINS_EXPLORABLE_TILES = RUINS_SIZE ** 2;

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

/** Counts unique Floor 1 squares, including the entrance explored on entry. */
export function countExploredRuinsTiles(tiles: number[] | null) {
  return new Set([RUINS_ENTRANCE, ...(tiles ?? [])]).size;
}

export const recallBeaconSummaryItem = (id: number, image: string | null) => ({
  id,
  name: RECALL_BEACON,
  image,
  quantity: 1,
});
