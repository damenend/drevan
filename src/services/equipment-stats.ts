import type { items } from "../db/schema";
import { getNaturalStats, MAX_ATTACK_POWER } from "./character-stats";
import {
  APTITUDE_RANK_CAP,
  emptyAptitudeRanks,
  type AptitudeGear,
} from "./aptitude-effects";

type EquipmentModifier = Pick<
  typeof items.$inferSelect,
  "effect" | "effectValue"
>;

const directModifiers = {
  attack_power: "attackPower",
  defense: "defense",
  speed: "speed",
  max_hp: "maxHp",
} as const;
export type DirectModifier = keyof typeof directModifiers;

export function isDirectModifier(
  effect: string | null,
): effect is DirectModifier {
  return effect !== null && Object.hasOwn(directModifiers, effect);
}

export const aptitudeEquipmentEffects = {
  luck_rank: ["ranks", "luck"],
  dexterity_rank: ["ranks", "dexterity"],
  endurance_rank: ["ranks", "endurance"],
  rare_reward_bonus: ["direct", "luck"],
  critical_chance_bonus: ["direct", "dexterity"],
  potion_healing_bonus: ["direct", "endurance"],
} as const;

export function isAptitudeEquipmentEffect(
  effect: string | null,
): effect is keyof typeof aptitudeEquipmentEffects {
  return effect !== null && Object.hasOwn(aptitudeEquipmentEffects, effect);
}

export function collectAptitudeGear(
  equipment: readonly EquipmentModifier[],
): AptitudeGear {
  const result = {
    ranks: { ...emptyAptitudeRanks },
    direct: { ...emptyAptitudeRanks },
  };
  for (const { effect, effectValue } of equipment) {
    if (!isAptitudeEquipmentEffect(effect)) continue;
    if (
      effectValue === null ||
      !Number.isSafeInteger(effectValue) ||
      effectValue < 0
    ) {
      throw new RangeError("Invalid equipped aptitude modifier");
    }
    const [kind, aptitude] = aptitudeEquipmentEffects[effect];
    const limit = kind === "ranks" ? APTITUDE_RANK_CAP : 10_000;
    result[kind][aptitude] += Math.min(
      effectValue,
      limit - result[kind][aptitude],
    );
  }
  return result;
}

/** Adds each eligible item's direct modifier once to the shared level stats. */
export function applyEquipmentBonuses(
  exp: number,
  equipment: readonly EquipmentModifier[],
) {
  const stats = getNaturalStats(exp);
  for (const { effect, effectValue } of equipment) {
    if (!isDirectModifier(effect)) continue;
    if (
      effectValue === null ||
      !Number.isSafeInteger(effectValue) ||
      effectValue < 0
    ) {
      throw new RangeError("Invalid equipped item modifier");
    }
    const stat = directModifiers[effect];
    const limit =
      stat === "attackPower" ? MAX_ATTACK_POWER : Number.MAX_SAFE_INTEGER;
    stats[stat] += Math.min(effectValue, limit - stats[stat]);
  }
  return stats;
}

/** Computes stats and aptitude bonuses for equipment already selected and eligible. */
export function calculateEquipmentLoadout(
  exp: number,
  equipment: readonly EquipmentModifier[],
) {
  return {
    stats: applyEquipmentBonuses(exp, equipment),
    aptitudeGear: collectAptitudeGear(equipment),
  };
}
