export const MAX_PLAYER_LEVEL = 100;
export const CLASS_SELECTION_LEVEL = 3;

const levelXpCosts = Array.from(
  { length: MAX_PLAYER_LEVEL - 1 },
  (_, index) => {
    const currentLevel = index + 1;
    return 15 * currentLevel * (currentLevel + 3);
  },
);

/** Lifetime XP at the start of an existing character level. */
export function getLevelStartXp(level: number) {
  if (!Number.isSafeInteger(level) || level < 1 || level > MAX_PLAYER_LEVEL) {
    throw new RangeError("Invalid character level");
  }
  return levelXpCosts
    .slice(0, level - 1)
    .reduce((total, cost) => total + cost, 0);
}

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

/** Credits only what fits in a character's existing safe-integer reward balance. */
export function capReward(balance: number, reward: number) {
  return Math.min(reward, Math.max(0, Number.MAX_SAFE_INTEGER - balance));
}
