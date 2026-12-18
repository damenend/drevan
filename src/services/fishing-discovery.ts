import { and, eq, sql } from "drizzle-orm";
import type { db } from "../db";
import {
  fishingCatchObservations,
  fishingObservations,
  type ItemRarity,
} from "../db/schema";
import type { FishingSetup } from "./fishing-v2-receipt";

type Reader = Pick<typeof db, "select">;
type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

const knowledgeStages = ["identification", "ecology", "targeting"] as const;
export type FishingKnowledgeStage = (typeof knowledgeStages)[number];

export const fishingKnowledgeThresholds = {
  common: [1, 3, 5],
  uncommon: [1, 2, 4],
  rare: [1, 2, 3],
  epic: [1, 2, 2],
  legendary: [1, 1, 1],
} as const satisfies Record<ItemRarity, readonly [number, number, number]>;

export const firstFishingCatchXp = {
  common: 5,
  uncommon: 15,
  rare: 40,
  epic: 100,
  legendary: 250,
} as const satisfies Record<ItemRarity, number>;

export type FishingDiscovery = {
  firstSpecies: boolean;
  firstHabitat: boolean;
  unlocked: FishingKnowledgeStage[];
};

export function fishingKnowledge(rarity: ItemRarity, observations: number) {
  return knowledgeStages.filter(
    (_, index) => observations >= fishingKnowledgeThresholds[rarity][index],
  );
}

function discovery(
  rarity: ItemRarity,
  observations: number,
  seenHere: boolean,
): FishingDiscovery {
  return {
    firstSpecies: observations === 0,
    firstHabitat: !seenHere,
    unlocked: fishingKnowledge(rarity, observations + 1).slice(
      fishingKnowledge(rarity, observations).length,
    ),
  };
}

/** Read before inserting the current observation, under the same write transaction. */
export function getEncounterDiscovery(
  tx: Reader,
  userId: number,
  creatureId: string,
  habitatId: string,
  rarity: ItemRarity,
) {
  const table = fishingObservations;
  const prior = tx
    .select({
      total: sql<number>`count(*)`,
      seenHere: sql<number | null>`max(${table.habitatId} = ${habitatId})`,
    })
    .from(table)
    .where(and(eq(table.userId, userId), eq(table.creatureId, creatureId)))
    .get()!;
  return discovery(rarity, prior.total, prior.seenHere === 1);
}

/** Records an inventory-granted catch. The caller owns the cast and reward transaction. */
export function saveCatchDiscovery(
  tx: Transaction,
  userId: number,
  creatureId: string,
  setup: FishingSetup,
  rarity: ItemRarity,
  timestamp: string,
) {
  const table = fishingCatchObservations;
  const { habitatId, rodId, hookId, baitId } = setup;
  const prior = tx
    .select({
      // Only threshold comparisons use the sum. SQLite total avoids integer overflow.
      total: sql<number>`total(${table.catchCount})`,
      seenHere: sql<number | null>`max(${table.habitatId} = ${habitatId})`,
    })
    .from(table)
    .where(and(eq(table.userId, userId), eq(table.creatureId, creatureId)))
    .get()!;
  const saved = tx
    .insert(table)
    .values({
      userId,
      creatureId,
      habitatId,
      rodId,
      hookId,
      baitKey: baitId ?? "",
      catchCount: 1,
      firstCaughtAt: timestamp,
    })
    .onConflictDoUpdate({
      target: [
        table.userId,
        table.creatureId,
        table.habitatId,
        table.rodId,
        table.hookId,
        table.baitKey,
      ],
      set: {
        catchCount: sql`min(${table.catchCount} + 1, ${Number.MAX_SAFE_INTEGER})`,
      },
    })
    .run();
  if (saved.changes !== 1) throw new Error("Could not save fishing discovery.");
  return discovery(rarity, prior.total, prior.seenHere === 1);
}
