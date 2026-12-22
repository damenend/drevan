import type { CharacterClass } from "../db/schema";
import { formatNumber } from "../utils/format-number";

export const classPassiveModifiers = {
  iron_resolve_mitigation_bonus: {
    label: "Iron Resolve mitigation",
    base: 1000,
    cap: 2000,
  },
  piercing_shot_penetration_bonus: {
    label: "Piercing Shot penetration",
    base: 2500,
    cap: 5000,
  },
  arcane_surge_chance_bonus: {
    label: "Arcane Surge activation chance",
    base: 2000,
    cap: 4000,
  },
} as const;

export type ClassPassiveModifier = keyof typeof classPassiveModifiers;
type PassiveGear = Partial<Record<ClassPassiveModifier, number>>;

export function isClassPassiveModifier(
  effect: string | null,
): effect is ClassPassiveModifier {
  return effect !== null && Object.hasOwn(classPassiveModifiers, effect);
}

const arcaneSurgeDamagePercent = 25;

function effectiveRate(effect: ClassPassiveModifier, gear: PassiveGear) {
  const { base, cap } = classPassiveModifiers[effect];
  const bonus = Math.min(cap - base, gear[effect] ?? 0);
  return {
    rate: (base + bonus) / 10_000,
    percent: formatNumber((base + bonus) / 100),
    breakdown: bonus
      ? ` (${formatNumber(base / 100)}% base + ${formatNumber(bonus / 100)} pp from equipment)`
      : "",
  };
}

/** Resolves only the selected class's passive. Catalog values use hundredths of a percentage point. */
export function getClassPassive(
  characterClass: CharacterClass,
  gear: PassiveGear = {},
) {
  switch (characterClass) {
    case "melee": {
      const { rate, percent, breakdown } = effectiveRate(
        "iron_resolve_mitigation_bonus",
        gear,
      );
      return {
        id: "iron-resolve",
        name: "Iron Resolve",
        flavor: "The Vanguard endures where others falter.",
        description: `Reduces incoming attack damage by ${percent}%${breakdown} after Defense. Small hits can round to the same damage.`,
        damageReduction: rate,
      } as const;
    }
    case "ranged": {
      const { rate, percent, breakdown } = effectiveRate(
        "piercing_shot_penetration_bonus",
        gear,
      );
      return {
        id: "piercing-shot",
        name: "Piercing Shot",
        flavor: "Every opening is an opportunity.",
        description: `Ignores ${percent}%${breakdown} of the target's Defense on every attack.`,
        penetration: rate,
      } as const;
    }
    case "caster": {
      const { rate, percent, breakdown } = effectiveRate(
        "arcane_surge_chance_bonus",
        gear,
      );
      return {
        id: "arcane-surge",
        name: "Arcane Surge",
        flavor:
          "Even the smallest fracture in reality can unleash tremendous power.",
        description: `Each hit has a ${percent}% chance${breakdown} to deal ${arcaneSurgeDamagePercent}% additional damage.`,
        chance: rate,
        damageBonus: arcaneSurgeDamagePercent / 100,
      } as const;
    }
    case "unaligned":
      return undefined;
  }
}

export type ClassPassive = NonNullable<ReturnType<typeof getClassPassive>>;
