import type { RuinsDiscovery } from "./ruins-discoveries";
import {
  getRuinsFloor,
  type RuinsFloorId,
  type RuinsInteractionId,
} from "./ruins-floors";
import type { RuinsEnemy } from "./ruins-map";
import type { RuinsClearBonus } from "./ruins-summary";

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
  const floor = visit && getRuinsFloor(visit.floorId, visit.definitionVersion);
  return floor && visit ? { floor, visit } : undefined;
}
