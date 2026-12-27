// Startup still checks the original species names. Historical simulations use the alpha catch formulas.
import { getKoiChance } from "../character/aptitude-effects";
import { getGameDate } from "../../utils/game-date";

export { getGameDate as getFishingDate };

export const DAILY_CAST_LIMIT = 50;
const BITE_CHANCE = 0.8;

export const fishingSpecies = {
  murkfin: "Murkfin",
  glassscale: "Glassscale",
  astralKoi: "Astral Koi",
} as const;

/** Counts saved casts only when they belong to the current fishing day. */
export function getDailyCastsUsed(
  castsUsed: number,
  castDate: string | null,
  today = getGameDate(),
): number {
  return castDate === today ? castsUsed : 0;
}

export function getKoiChancePerCast(luckBonus: number) {
  return BITE_CHANCE * getKoiChance(luckBonus);
}

/** Rolls for a bite first, then rolls for the species only if a fish bites. */
export function rollFishingCatch(
  random = Math.random,
  luckBonus = 0,
): string | null {
  if (random() >= BITE_CHANCE) return null;

  const koiChance = getKoiChance(luckBonus);
  // Koi take their increased share from Murkfin while Glassscale retain 25%.
  const fishRoll = random();
  if (fishRoll < 0.75 - koiChance) return fishingSpecies.murkfin;
  if (fishRoll < 1 - koiChance) return fishingSpecies.glassscale;
  return fishingSpecies.astralKoi;
}
