import { LESSER_POTION } from "../db/ruins-loot-catalog";
import type { RuinsDiscovery } from "./ruins-discoveries";
import {
  ruinsEncounterDefinitions,
  type RuinsEnemyId,
} from "./ruins-encounters";

export type RuinsFloorId = "floor-1" | "floor-2";
export type RuinsTravel = "ascend" | "descend";
export type RuinsObstacle = "wall" | "flooded terrain";

export const ruinsInteractionDefinitions = {
  "supply-locker": {
    description:
      "A sealed supply locker stands in a recess. The paint has worn away around the latch.",
    claimedDescription: "The supply locker is empty.",
    actionLabel: "Open supply locker",
    reward: { item: LESSER_POTION, quantity: 1 },
  },
  "research-apparatus": {
    description:
      "A folded note sticks out from under the brass base of the apparatus.",
    actionLabel: "Examine research apparatus",
    feedback:
      "Etched runes circle a cracked lens. A calibration note reads, “Focus the ambient magic to a single point.” Below the last line, someone has drawn two.",
  },
} as const;
export type RuinsInteractionId = keyof typeof ruinsInteractionDefinitions;
type FixedInteraction = { id: RuinsInteractionId; tile: number };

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
  obstacles: ReadonlyMap<number, RuinsObstacle>;
  interactions: readonly FixedInteraction[];
  entrance: number;
  exits: readonly number[];
  stairs: readonly Staircase[];
  reserved: ReadonlySet<number>;
  population: {
    weights: Readonly<Partial<Record<RuinsEnemyId, number>>>;
    discoveries: readonly RuinsDiscovery["id"][];
  } & ({ density: number; count?: never } | { count: number; density?: never });
  boss?: { enemyId: RuinsEnemyId; tile: number };
  optionalEncounters?: readonly { enemyId: RuinsEnemyId; chance: number }[];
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
  obstacles: new Map<number, RuinsObstacle>(),
  interactions: [],
  entrance: RUINS_ENTRANCE,
  exits: [RUINS_ENTRANCE],
};

/** Original Floor 1 definition for saved visits and historical simulations. */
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

const floorTwoV1: RuinsFloor = {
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

/** Reads authored terrain and fixed placements using stable row-major tile IDs. */
function floorTwoTopology(rows: readonly string[]) {
  if (
    rows.length !== RUINS_SIZE ||
    rows.some((row) => row.length !== RUINS_SIZE || /[^ES.#WTR]/.test(row))
  ) {
    throw new Error("Invalid Floor 2 layout");
  }
  const walkable = new Set<number>();
  const obstacles = new Map<number, RuinsObstacle>();
  const interactions: FixedInteraction[] = [];
  const reserved = new Set(floorTwoV1.reserved);
  for (const [tile, symbol] of [...rows.join("")].entries()) {
    if (
      (symbol === "E") !== (tile === floorTwoV1.entrance) ||
      (symbol === "S") !==
        floorTwoV1.stairs.some((stairs) => stairs.tile === tile)
    ) {
      throw new Error(
        "Floor 2 layout does not match the checkpoint and stairs",
      );
    }
    if (symbol === "#" || symbol === "W") {
      obstacles.set(tile, symbol === "#" ? "wall" : "flooded terrain");
      continue;
    }
    walkable.add(tile);
    if (symbol === "T" || symbol === "R") {
      interactions.push({
        id: symbol === "T" ? "supply-locker" : "research-apparatus",
        tile,
      });
      reserved.add(tile);
    }
  }
  return { walkable, obstacles, interactions, reserved };
}

const floorTwoV2: RuinsFloor = {
  ...floorTwoV1,
  version: 2,
  ...floorTwoTopology([
    "ES.#..T",
    ".#...#.",
    "..#....",
    "#...W..",
    "..#...W",
    ".#..W..",
    "R......",
  ]),
};

const floorTwoV3: RuinsFloor = {
  ...floorTwoV2,
  version: 3,
  population: {
    count: 8,
    weights: {
      "resonance-drone": 4,
      "corrupted-researcher": 3,
      "ferrite-sentinel": 3,
      "ruptured-specimen": 2,
      "containment-wraith": 2,
      hemovore: 2,
    },
    discoveries: [],
  },
};

const floorTwoV4: RuinsFloor = {
  ...floorTwoV3,
  version: 4,
  boss: { enemyId: "containment-architect", tile: 48 },
  reserved: new Set([...floorTwoV3.reserved, 48]),
  optionalEncounters: [
    { enemyId: "phasebound-wraith", chance: 0.1 },
    { enemyId: "ferrite-overseer", chance: 0.35 },
  ],
};

const floorOneV2: RuinsFloor = {
  ...floorOne,
  version: 2,
  population: {
    ...floorOne.population,
    discoveries: [
      ...floorOne.population.discoveries,
      "copper-deposit",
      "ferrite-deposit",
    ],
  },
};

const floorTwoV5: RuinsFloor = {
  ...floorTwoV4,
  version: 5,
  population: {
    ...floorTwoV4.population,
    discoveries: [
      ...floorTwoV4.population.discoveries,
      "cobalt-deposit",
      "quartz-deposit",
    ],
  },
};

export const ruinsFloors = [floorOneV2, floorTwoV5] as const;
const floorDefinitions = [
  ...ruinsFloors,
  floorOne,
  floorTwoV1,
  floorTwoV2,
  floorTwoV3,
  floorTwoV4,
];

/** Current layout for a new visit or catalog display. */
export function getRuinsFloor(id: unknown) {
  return ruinsFloors.find((floor) => floor.id === id);
}

export function getSavedRuinsFloor(id: unknown, version: unknown) {
  if (!Number.isInteger(version)) return undefined;
  return floorDefinitions.find(
    (floor) => floor.id === id && floor.version === version,
  );
}

/** Traversal checks the pair against the actual saved or new destination version. */
export function hasRuinsReturnStair(
  floor: RuinsFloor,
  stairs: Staircase,
  destination: RuinsFloor,
) {
  return (
    destination.id === stairs.destination &&
    destination.stairs.some(
      (back) =>
        back.tile === stairs.arrival &&
        back.destination === floor.id &&
        back.arrival === stairs.tile &&
        back.action !== stairs.action,
    )
  );
}

export function getRuinsInteraction(floor: RuinsFloor, tile: number) {
  return floor.interactions.find((interaction) => interaction.tile === tile);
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

export function ruinsPopulationCount(floor: RuinsFloor, eligible: number) {
  const { count, density } = floor.population;
  return count ?? Math.round(eligible * density);
}

/** Every walkable tile must connect to the entrance. All arrivals are on that same graph. */
export function validateRuinsFloors(
  definitions: readonly RuinsFloor[] = floorDefinitions,
) {
  const identities = new Set<string>();
  for (const floor of definitions) {
    const key = `${floor.id} v${floor.version}`;
    const fail = (reason: string): never => {
      throw new Error(`Invalid Ruins definition ${key}: ${reason}`);
    };
    if (
      !/^floor-[1-9][0-9]*$/.test(floor.id) ||
      !Number.isSafeInteger(floor.version) ||
      floor.version < 1 ||
      identities.has(key)
    )
      fail("duplicate or invalid identity");
    identities.add(key);

    const area = floor.width * floor.height;
    if (
      !Number.isSafeInteger(area) ||
      !Number.isInteger(floor.width) ||
      !Number.isInteger(floor.height) ||
      floor.width < 1 ||
      floor.height < 1
    )
      fail("invalid dimensions");
    const inBounds = (tile: number) =>
      Number.isInteger(tile) && tile >= 0 && tile < area;
    if (
      floor.walkable.size + floor.obstacles.size !== area ||
      [...floor.walkable].some(
        (tile) => !inBounds(tile) || floor.obstacles.has(tile),
      ) ||
      [...floor.obstacles].some(
        ([tile, terrain]) =>
          !inBounds(tile) ||
          (terrain !== "wall" && terrain !== "flooded terrain"),
      )
    )
      fail("invalid terrain");

    const checkpoints = new Set([floor.entrance, ...floor.exits]);
    const fixedTiles = [
      ...checkpoints,
      ...floor.stairs.map(({ tile }) => tile),
      ...floor.interactions.map(({ tile }) => tile),
      ...(floor.boss ? [floor.boss.tile] : []),
    ];
    if (
      !floor.exits.includes(floor.entrance) ||
      new Set(floor.exits).size !== floor.exits.length ||
      new Set(fixedTiles).size !== fixedTiles.length ||
      fixedTiles.some((tile) => !floor.reserved.has(tile)) ||
      [...floor.reserved].some((tile) => !isRuinsTile(floor, tile)) ||
      new Set(floor.interactions.map(({ id }) => id)).size !==
        floor.interactions.length ||
      floor.interactions.some(
        ({ id }) => !Object.hasOwn(ruinsInteractionDefinitions, id),
      )
    )
      fail("invalid fixed placement");

    const reached = new Set([floor.entrance]);
    for (const tile of reached) {
      const x = tile % floor.width;
      for (const next of [
        tile - floor.width,
        tile + floor.width,
        ...(x > 0 ? [tile - 1] : []),
        ...(x < floor.width - 1 ? [tile + 1] : []),
      ]) {
        if (isRuinsTile(floor, next)) reached.add(next);
      }
    }
    if (reached.size !== floor.walkable.size) fail("unreachable terrain");

    const eligible = ruinsPopulationTiles(floor).length;
    const { density, weights, discoveries } = floor.population;
    const count = ruinsPopulationCount(floor, eligible);
    const optional = floor.optionalEncounters ?? [];
    if (
      (floor.boss &&
        ruinsEncounterDefinitions[floor.boss.enemyId]?.classification !==
          "Boss") ||
      new Set(optional.map(({ enemyId }) => enemyId)).size !==
        optional.length ||
      optional.some(({ enemyId, chance }) => {
        const classification =
          ruinsEncounterDefinitions[enemyId]?.classification;
        return (
          (classification !== "Rare" && classification !== "Elite") ||
          !(chance >= 0 && chance <= 1)
        );
      })
    )
      fail("invalid special encounters");
    const entries = Object.entries(weights);
    const totalWeight = entries.reduce(
      (total, [, weight]) => total + weight,
      0,
    );
    if (
      (density !== undefined && !(density >= 0 && density <= 1)) ||
      !Number.isSafeInteger(count) ||
      count < 0 ||
      count + discoveries.length + optional.length > eligible
    )
      fail("invalid population capacity");
    if (
      entries.some(
        ([id, weight]) =>
          !Object.hasOwn(ruinsEncounterDefinitions, id) ||
          ruinsEncounterDefinitions[id as RuinsEnemyId].classification !==
            undefined ||
          !Number.isSafeInteger(weight) ||
          weight < 0,
      ) ||
      !Number.isSafeInteger(totalWeight) ||
      (count > 0 && totalWeight === 0)
    )
      fail("invalid encounter weights");

    for (const stairs of floor.stairs) {
      const destinations = definitions.filter(
        ({ id }) => id === stairs.destination,
      );
      if (
        destinations.length === 0 ||
        destinations.some(
          (destination) => !hasRuinsReturnStair(floor, stairs, destination),
        )
      )
        fail("invalid staircase pair");
    }
  }
}

validateRuinsFloors();
