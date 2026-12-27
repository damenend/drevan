import { getNaturalStats, MAX_ATTACK_POWER } from "../character/stats";
import {
  APTITUDE_RANK_CAP,
  emptyAptitudeRanks,
  type AptitudeGear,
} from "../character/aptitude-effects";

import {
  classPassiveModifiers,
  getClassPassive,
  isClassPassiveModifier,
  type ClassPassiveModifier,
} from "../character/class-passives";
import type { CharacterClass } from "../../db/schema";

export const directModifiers = {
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

export type EquipmentModifier = {
  effect:
    | DirectModifier
    | keyof typeof aptitudeEquipmentEffects
    | ClassPassiveModifier;
  value: number;
};

export type EquipmentEffects = {
  effect?: string | null;
  effectValue?: number | null;
  equipmentModifiers?: unknown;
};

function isModifierValue(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

/**
 * A non-null list is the item's complete modifier set. Legacy equipment uses
 * the single effect only when the list is absent. Duplicate types on one
 * item and malformed catalog values fail closed.
 */
export function normalizeEquipmentModifiers({
  effect = null,
  effectValue,
  equipmentModifiers,
}: EquipmentEffects): EquipmentModifier[] {
  if (equipmentModifiers == null) {
    if (!isDirectModifier(effect) && !isAptitudeEquipmentEffect(effect))
      return [];
    if (!isModifierValue(effectValue))
      throw new RangeError("Invalid legacy equipment modifier");
    return [{ effect, value: effectValue }];
  }

  if (!Array.isArray(equipmentModifiers))
    throw new RangeError("Invalid equipment modifier list");

  const seen = new Set<EquipmentModifier["effect"]>();
  return equipmentModifiers.map((entry: unknown) => {
    if (typeof entry !== "object" || entry === null || Array.isArray(entry))
      throw new RangeError("Invalid equipment modifier");
    const { effect, value } = entry as Record<string, unknown>;
    if (
      typeof effect !== "string" ||
      (!isDirectModifier(effect) &&
        !isAptitudeEquipmentEffect(effect) &&
        !isClassPassiveModifier(effect)) ||
      !isModifierValue(value)
    ) {
      throw new RangeError("Invalid equipment modifier");
    }
    if (seen.has(effect)) throw new RangeError("Duplicate equipment modifier");
    seen.add(effect);
    return { effect, value };
  });
}

/** Computes battle stats and aptitude bonuses once per eligible equipped piece. */
export function calculateEquipmentLoadout(
  exp: number,
  equipment: readonly EquipmentEffects[],
  characterClass: CharacterClass = "unaligned",
) {
  const stats = getNaturalStats(exp);
  const aptitudeGear: AptitudeGear = {
    ranks: { ...emptyAptitudeRanks },
    direct: { ...emptyAptitudeRanks },
  };
  const passiveGear: Partial<Record<ClassPassiveModifier, number>> = {};
  for (const item of equipment) {
    for (const { effect, value } of normalizeEquipmentModifiers(item)) {
      if (isDirectModifier(effect)) {
        const stat = directModifiers[effect];
        const limit =
          stat === "attackPower" ? MAX_ATTACK_POWER : Number.MAX_SAFE_INTEGER;
        stats[stat] += Math.min(value, limit - stats[stat]);
      } else if (isClassPassiveModifier(effect)) {
        const { base, cap } = classPassiveModifiers[effect];
        const current = passiveGear[effect] ?? 0;
        passiveGear[effect] = current + Math.min(value, cap - base - current);
      } else {
        const [kind, aptitude] = aptitudeEquipmentEffects[effect];
        const limit = kind === "ranks" ? APTITUDE_RANK_CAP : 10_000;
        const bonuses = aptitudeGear[kind];
        bonuses[aptitude] += Math.min(value, limit - bonuses[aptitude]);
      }
    }
  }
  return {
    stats,
    aptitudeGear,
    passive: getClassPassive(characterClass, passiveGear),
  };
}
