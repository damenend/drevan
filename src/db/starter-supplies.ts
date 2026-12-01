import { LESSER_POTION } from "./ruins-loot-catalog";

export const REVIVAL_POTION = "Revival Potion";

export const starterSupplies = [
  { name: LESSER_POTION, effect: "heal", quantity: 3 },
  { name: REVIVAL_POTION, effect: "revive", quantity: 1 },
] as const;
