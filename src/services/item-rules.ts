import { getFishingGearSlot, fishingBaitType } from "../db/fishing-v2-catalog";
import { getEquipmentColumn } from "./equipment-rules";

// Adding a display filter must never authorize a new bulk sale.
const saleCategories = [
  "all",
  "equipment",
  "weapon",
  "armor",
  "accessory",
  "consumables",
  "fishing-gear",
  "fishing-bait",
  "fish",
  "materials",
  "other",
] as const;

export type SaleCategory = (typeof saleCategories)[number];

export function isSaleCategory(value: unknown): value is SaleCategory {
  return saleCategories.some((category) => category === value);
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
export function matchesItemCategory(type: string, category: string) {
  return (
    category === "all" ||
    category === type ||
    getItemCategory(type) === category
  );
}

export function isBuybackType(type: string) {
  return (
    getEquipmentColumn(type) !== null || type === "fish" || type === "material"
  );
}

/** Catalog eligibility for Curious Emporium buyback, independent of stack state. */
export function isEmporiumBuybackItem({
  type,
  sellPrice,
}: {
  type: string;
  sellPrice: number | null;
}) {
  return (
    sellPrice !== null &&
    Number.isSafeInteger(sellPrice) &&
    sellPrice > 0 &&
    isBuybackType(type)
  );
}
