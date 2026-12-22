import { LESSER_POTION } from "../db/ruins-loot-catalog";
import { floorOne, ruinsPopulationTiles } from "./ruins-floors";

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

type DiscoveryId = keyof typeof discoveryDefinitions;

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
  const { description } = discoveryDefinitions[discovery.id];
  const status = discovery.claimed
    ? "You already collected this cache."
    : "Return to this square to try again.";
  return `${description} ${status}`;
}
