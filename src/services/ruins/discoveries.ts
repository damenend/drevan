import { and, eq, gt } from "drizzle-orm";
import type { db } from "../../db";
import { mineralDeposits, shovel } from "../../db/ruins-mining-catalog";
import { inventory, items } from "../../db/schema";
import { LESSER_POTION } from "../../db/ruins-loot-catalog";
import { floorOne, ruinsPopulationTiles } from "./floors";

export const discoveryDefinitions = {
  "gold-cache": {
    kind: "gold",
    amount: 8,
    description: "Old coins lie wedged beneath a loose slab.",
  },
  "potion-cache": {
    kind: "item",
    item: LESSER_POTION,
    quantity: 1,
    description: "A sealed bottle survived inside a cracked supply case.",
  },
} as const;

type CacheId = keyof typeof discoveryDefinitions;
type MineralDepositId = keyof typeof mineralDeposits;
type DiscoveryId = CacheId | MineralDepositId;

export const MISSING_SHOVEL =
  "A Shovel is required to extract this deposit. Shovels are available at Curious Emporium.";
export const DEPLETED_DEPOSIT = "This deposit has already been excavated.";

export function isMineralDeposit(id: DiscoveryId): id is MineralDepositId {
  return Object.hasOwn(mineralDeposits, id);
}

export function ownsShovel(
  database: Pick<typeof db, "select">,
  userId: number,
) {
  return Boolean(
    database
      .select({ id: inventory.id })
      .from(inventory)
      .innerJoin(items, eq(inventory.itemId, items.id))
      .where(
        and(
          eq(inventory.userId, userId),
          gt(inventory.quantity, 0),
          eq(items.name, shovel.name),
          eq(items.type, shovel.type),
        ),
      )
      .get(),
  );
}

export type RuinsDiscovery = {
  id: DiscoveryId;
  tile: number;
  claimed: boolean;
};

/** Samples distinct eligible tiles that have no enemy. */
export function generateRuinsDiscoveries(
  random = Math.random,
  occupiedTiles: ReadonlySet<number> = new Set(),
  floor = floorOne,
): RuinsDiscovery[] {
  const available = ruinsPopulationTiles(floor).filter(
    (tile) => !occupiedTiles.has(tile),
  );
  return floor.population.discoveries.map((id) => {
    const [tile] = available.splice(Math.floor(random() * available.length), 1);
    return { id, tile, claimed: false };
  });
}

/** Reads only the discovery on the player's current or destination tile. */
export function getRuinsDiscovery(
  discoveries: RuinsDiscovery[] | null,
  tile: number | null,
) {
  return discoveries?.find((discovery) => discovery.tile === tile);
}

export function describeRuinsDiscovery(discovery: RuinsDiscovery) {
  if (isMineralDeposit(discovery.id)) {
    return mineralDeposits[discovery.id].description;
  }
  const { description } = discoveryDefinitions[discovery.id];
  const status = discovery.claimed
    ? "You already collected this cache."
    : "Return to this square to try again.";
  return `${description} ${status}`;
}
