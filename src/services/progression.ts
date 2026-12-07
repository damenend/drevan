export const MAX_PLAYER_LEVEL = 100;
export const CLASS_SELECTION_LEVEL = 10;

const levelXpCosts = Array.from(
  { length: MAX_PLAYER_LEVEL - 1 },
  (_, index) => {
    const currentLevel = index + 1;
    return 15 * currentLevel * (currentLevel + 3);
  },
);

/**
 * Derives level, and XP toward the next level from lifetime XP.
 * Each level-up deducts its cost from the displayed progress. Excess XP carries over, and nextLevelXp is null at the cap.
 */
export function getProgression(exp: number) {
  if (!Number.isSafeInteger(exp) || exp < 0) {
    throw new RangeError("Invalid lifetime XP");
  }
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
  };
}
