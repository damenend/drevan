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
