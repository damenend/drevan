import type { RuinsDiscovery } from "./ruins-discoveries";
import type { RuinsEnemyId } from "./ruins-loot";

export type RuinsFloorId = "floor-1" | "floor-2";
export type RuinsTravel = "ascend" | "descend";

type Staircase = {
  tile: number;
  action: RuinsTravel;
  destination: RuinsFloorId;
  arrival: number;
  unlockOnArrival?: boolean;
};

export type RuinsFloor = {
  id: RuinsFloorId;
  name: string;
  depth: number;
  version: number;
  width: number;
  height: number;
  walkable: ReadonlySet<number>;
  entrance: number;
  exits: readonly number[];
  stairs: readonly Staircase[];
  reserved: ReadonlySet<number>;
  population: {
    density: number;
    weights: Readonly<Partial<Record<RuinsEnemyId, number>>>;
    discoveries: readonly RuinsDiscovery["id"][];
  };
  completionReward: boolean;
};

export const RUINS_SIZE = 7;
export const RUINS_ENTRANCE = 0;
export const RUINS_NEXT_FLOOR = 2;
export const RUINS_ENEMY_DENSITY = 0.25;
export const RUINS_ENCOUNTER_WEIGHTS = {
  "vault-scavenger": 6,
  "fractured-sentinel": 3,
  "alloy-warden": 1,
} as const;

const fullGrid = {
  width: RUINS_SIZE,
  height: RUINS_SIZE,
  walkable: new Set(Array.from({ length: RUINS_SIZE ** 2 }, (_, tile) => tile)),
  entrance: RUINS_ENTRANCE,
  exits: [RUINS_ENTRANCE],
};

export const floorOne: RuinsFloor = {
  ...fullGrid,
  id: "floor-1",
  name: "Floor 1",
  depth: 1,
  version: 1,
  stairs: [
    {
      tile: RUINS_NEXT_FLOOR,
      action: "descend",
      destination: "floor-2",
      arrival: 1,
      unlockOnArrival: true,
    },
  ],
  reserved: new Set([RUINS_ENTRANCE, RUINS_NEXT_FLOOR]),
  population: {
    density: RUINS_ENEMY_DENSITY,
    weights: RUINS_ENCOUNTER_WEIGHTS,
    discoveries: ["gold-cache", "potion-cache"],
  },
  completionReward: true,
};

const floorTwo: RuinsFloor = {
  ...fullGrid,
  id: "floor-2",
  name: "Floor 2",
  depth: 2,
  version: 1,
  stairs: [
    {
      tile: 1,
      action: "ascend",
      destination: "floor-1",
      arrival: RUINS_NEXT_FLOOR,
    },
  ],
  reserved: new Set([RUINS_ENTRANCE, 1]),
  population: {
    density: 0.02,
    weights: { "vault-scavenger": 1 },
    discoveries: [],
  },
  completionReward: false,
};

export const ruinsFloors = [floorOne, floorTwo] as const;

export function getRuinsFloor(id: unknown, version?: number) {
  return ruinsFloors.find(
    (floor) =>
      floor.id === id && (version === undefined || floor.version === version),
  );
}

export function isRuinsTile(floor: RuinsFloor, tile: number) {
  return (
    Number.isInteger(tile) &&
    tile >= 0 &&
    tile < floor.width * floor.height &&
    floor.walkable.has(tile)
  );
}

export function ruinsPopulationTiles(floor: RuinsFloor) {
  return [...floor.walkable].filter((tile) => !floor.reserved.has(tile));
}
