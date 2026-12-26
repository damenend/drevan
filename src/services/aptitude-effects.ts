export const MAX_HEALING_BONUS_BPS = 3_000;
export const APTITUDE_UNLOCK_LEVEL = 2;
export const APTITUDE_RANK_CAP = 40;
export const aptitudeNames = ["luck", "dexterity", "endurance"] as const;
export type Aptitude = (typeof aptitudeNames)[number];
export type AptitudeRanks = Record<Aptitude, number>;
export const emptyAptitudeRanks: Readonly<AptitudeRanks> = {
  luck: 0,
  dexterity: 0,
  endurance: 0,
};

export type AptitudeGear = {
  ranks: AptitudeRanks;
  /** Relative reward and healing bonuses and additive critical chance, in basis points. */
  direct: AptitudeRanks;
};

const BASE_KOI_CHANCE = 0.05;
const MAX_RARE_CHANCE = 0.1;

export function effectiveRank(
  invested: AptitudeRanks,
  gear: AptitudeGear,
  key: Aptitude,
) {
  return Math.min(APTITUDE_RANK_CAP, invested[key] + gear.ranks[key]);
}

export function getAptitudeEffects(
  invested: AptitudeRanks,
  gear: AptitudeGear,
) {
  const effective = (key: Aptitude) => effectiveRank(invested, gear, key);
  const luck = effective("luck");
  const dexterity = effective("dexterity");
  const endurance = effective("endurance");
  const healingDenominator = 10_000 * (endurance + 6);
  return {
    rareRewardBonus: (0.75 * luck) / (luck + 5) + gear.direct.luck / 10_000,
    criticalBonus:
      (0.12 * dexterity) / (dexterity + 5) + gear.direct.dexterity / 10_000,
    // Keep healing as a fraction so an exact whole-HP boundary is rounded once.
    healingNumerator: Math.min(
      MAX_HEALING_BONUS_BPS * (endurance + 6),
      3_000 * endurance + gear.direct.endurance * (endurance + 6),
    ),
    healingDenominator,
  };
}

export function getKoiChance(luckBonus: number) {
  return Math.min(MAX_RARE_CHANCE, BASE_KOI_CHANCE * (1 + luckBonus));
}

export function getRareDropChance(base: number, luckBonus: number) {
  return base >= MAX_RARE_CHANCE
    ? base
    : Math.min(base * (1 + luckBonus), base * 2, MAX_RARE_CHANCE);
}

export function getPotionCapacity(
  base: number,
  {
    healingNumerator,
    healingDenominator,
  }: ReturnType<typeof getAptitudeEffects>,
) {
  if (healingNumerator === 0 || base <= 0) return base;
  if (!Number.isSafeInteger(base))
    throw new RangeError("Invalid potion capacity");
  const denominator = BigInt(healingDenominator);
  const product = BigInt(base) * BigInt(healingNumerator);
  const bonus = (product + denominator - 1n) / denominator;
  return Math.min(Number.MAX_SAFE_INTEGER, base + Number(bonus));
}
