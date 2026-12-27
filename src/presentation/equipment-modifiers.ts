import type { EquipmentModifier } from "../services/inventory/equipment-stats";
import { formatNumber } from "../utils/format-number";

type ModifierDisplay = { label: string } & (
  { kind: "flat" } | { kind: "additive" | "relative"; explanation: string }
);

export const equipmentModifierDisplay = {
  attack_power: { label: "Attack Power", kind: "flat" },
  defense: { label: "Defense", kind: "flat" },
  speed: { label: "Speed", kind: "flat" },
  max_hp: { label: "Max HP", kind: "flat" },
  luck_rank: { label: "Luck", kind: "flat" },
  dexterity_rank: { label: "Dexterity", kind: "flat" },
  endurance_rank: { label: "Endurance", kind: "flat" },
  rare_reward_bonus: {
    label: "Rare Find",
    kind: "relative",
    explanation:
      "of base drop chance or selection weight for eligible rare rewards",
  },
  critical_chance_bonus: {
    label: "Critical Chance",
    kind: "additive",
    explanation: "to critical-hit chance",
  },
  potion_healing_bonus: {
    label: "Potion Healing",
    kind: "relative",
    explanation: "of base healing potion capacity",
  },
  iron_resolve_mitigation_bonus: {
    label: "Iron Resolve",
    kind: "additive",
    explanation: "to damage reduction from Iron Resolve for Vanguards",
  },
  piercing_shot_penetration_bonus: {
    label: "Armor Penetration",
    kind: "additive",
    explanation: "to the share of Defense ignored by Piercing Shot for Rangers",
  },
  arcane_surge_chance_bonus: {
    label: "Surge Chance",
    kind: "additive",
    explanation: "to Arcane Surge activation chance for Arcanists",
  },
} as const satisfies Record<EquipmentModifier["effect"], ModifierDisplay>;

export type PresentedItemEffect = {
  text: string;
  modifier: number;
  accessibleText?: string;
};

/** Formats catalog bonuses compactly and expands percent units for assistive technology. */
export function describeEquipmentModifier({
  effect,
  value,
}: EquipmentModifier): PresentedItemEffect {
  const display = equipmentModifierDisplay[effect];
  const flat = display.kind === "flat";
  const amount = flat ? value : value / 100;
  const signedAmount = `${value > 0 || !flat ? "+" : ""}${formatNumber(amount)}`;
  const unit =
    display.kind === "additive"
      ? amount === 1
        ? "percentage point"
        : "percentage points"
      : "percent";
  return {
    text: `${signedAmount}${flat ? "" : "%"} ${display.label}`,
    modifier: value,
    accessibleText: flat
      ? undefined
      : `${display.label}: ${signedAmount} ${unit} ${display.explanation}`,
  };
}
