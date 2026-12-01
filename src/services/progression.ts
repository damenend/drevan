import { classPrimaryStats, HP_PER_FORTITUDE } from "./character-stats";
import type { CharacterClass } from "../db/schema";

export const MAX_PLAYER_LEVEL = 100;
export const CLASS_SELECTION_LEVEL = 10;

const levelXpCosts = Array.from(
  { length: MAX_PLAYER_LEVEL - 1 },
  (_, index) => {
    const currentLevel = index + 1;
    return 15 * currentLevel * (currentLevel + 3);
  },
);

export const statAllocations = {
  strength: { name: "Strength", bonus: "+1 Attack Power" },
  agility: { name: "Agility", bonus: "+1 Attack Power" },
  intellect: { name: "Intellect", bonus: "+1 Attack Power" },
  speed: { name: "Speed", bonus: null },
  fortitude: { name: "Fortitude", bonus: `+${HP_PER_FORTITUDE} max HP` },
} as const;

export type AllocationStat = keyof typeof statAllocations;

/** Labels allocation choices with the Attack Power granted by the player's class. */
export function getStatAllocations(characterClass: CharacterClass) {
  const primaryStat = classPrimaryStats[characterClass];

  return Object.fromEntries(
    Object.entries(statAllocations).map(([stat, option]) => {
      const bonus = stat === primaryStat ? "+3 Attack Power" : option.bonus;
      const label = `+1 ${option.name}${bonus ? ` (${bonus})` : ""}`;
      return [stat, { name: option.name, bonus, label }];
    }),
  ) as Record<
    AllocationStat,
    { name: string; bonus: string | null; label: string }
  >;
}

export function isAllocationStat(value: unknown): value is AllocationStat {
  return typeof value === "string" && Object.hasOwn(statAllocations, value);
}

/**
 * Derives level, XP toward the next level, and spendable points from lifetime XP.
 * Each level-up deducts its cost from the displayed progress and grants one
 * point. Excess XP carries over, and nextLevelXp is null at the cap.
 */
export function getProgression(exp: number, spent = 0) {
  let level = 1;
  let currentLevelXp = exp;
  for (const cost of levelXpCosts) {
    if (currentLevelXp < cost) break;
    currentLevelXp -= cost;
    level++;
  }

  return {
    level,
    currentLevelXp,
    nextLevelXp: levelXpCosts[level - 1] ?? null,
    unspentPoints: Math.max(0, level - 1 - spent),
  };
}
