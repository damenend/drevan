import { getFishingGearSlot, fishingBaitType } from "../db/fishing-v2-catalog";
import type { ItemRarity } from "../db/schema";
import {
  getAptitudeEffects,
  getPotionCapacity,
} from "../services/aptitude-effects";
import { getEquipmentColumn } from "../services/equipment";
import {
  normalizeEquipmentModifiers,
  type EquipmentEffects,
} from "../services/equipment-stats";
import { formatNumber } from "../utils/format-number";
import {
  describeEquipmentModifier,
  type PresentedItemEffect,
} from "./equipment-modifiers";

export const inventoryCategories = {
  all: "All items",
  equipment: "Equipment",
  weapon: "Weapons",
  armor: "Armor",
  accessory: "Accessories",
  consumables: "Consumables",
  "fishing-gear": "Fishing gear",
  "fishing-bait": "Fishing bait",
  fish: "Fish",
  materials: "Materials",
  other: "Other",
} as const;

export type ItemCategory = keyof typeof inventoryCategories;

/** Resolves the requested category against the filters available on this page. */
export function getInventoryCategory(
  value: unknown,
  categories: Partial<Record<ItemCategory, string>> = inventoryCategories,
): ItemCategory {
  return typeof value === "string" && Object.hasOwn(categories, value)
    ? (value as keyof typeof inventoryCategories)
    : "all";
}

/** Groups supported gear slots under Equipment and unrecognized types under Other. */
function getItemCategory(type: string) {
  if (getEquipmentColumn(type)) return "equipment";
  if (getFishingGearSlot(type)) return "fishing-gear";
  if (type === fishingBaitType) return "fishing-bait";
  if (type === "consumable") return "consumables";
  if (type === "fish") return "fish";
  if (type === "material") return "materials";
  return "other";
}

/** Checks both grouped categories and individual equipment slots. */
export function matchesItemCategory(type: string, category: ItemCategory) {
  return (
    category === "all" ||
    category === type ||
    getItemCategory(type) === category
  );
}

export function withHealingCapacity<
  T extends { effect: string | null; effectValue: number | null },
>(item: T, effects: ReturnType<typeof getAptitudeEffects>) {
  return {
    ...item,
    healingCapacity:
      item.effect === "heal" && item.effectValue !== null
        ? getPotionCapacity(item.effectValue, effects)
        : undefined,
  };
}

export function formatHealingCapacity(
  base: number,
  capacity: number,
  label = "HP capacity",
) {
  const bonus = capacity - base;
  const total = `${formatNumber(capacity)} ${label}`;
  return bonus > 0
    ? `${total} (${formatNumber(base)} base + ${formatNumber(bonus)} bonus)`
    : total;
}

function describeConsumableEffect(
  effect: string | null | undefined,
  value: number | null | undefined,
  healingCapacity?: number,
) {
  if (value == null) return null;
  if (effect === "heal") {
    return {
      text:
        healingCapacity === undefined
          ? `${formatNumber(value)} HP base capacity`
          : formatHealingCapacity(value, healingCapacity),
      modifier: 0,
    };
  }
  if (effect === "revive" && value === 1) {
    return { text: "Revives with 1 HP (requires 0 HP)", modifier: 0 };
  }
  return null;
}

/** Describes validated equipment modifiers or the item's single consumable effect. */
export function describeItemEffects(
  item: EquipmentEffects & { type?: string; healingCapacity?: number },
): PresentedItemEffect[] {
  if (item.type && getEquipmentColumn(item.type)) {
    return normalizeEquipmentModifiers(item).map(describeEquipmentModifier);
  }
  const effect = describeConsumableEffect(
    item.effect,
    item.effectValue,
    item.healingCapacity,
  );
  return effect ? [effect] : [];
}

export const itemRarityLabels = {
  common: "Common",
  uncommon: "Uncommon",
  rare: "Rare",
  epic: "Epic",
  legendary: "Legendary",
} satisfies Record<ItemRarity, string>;
