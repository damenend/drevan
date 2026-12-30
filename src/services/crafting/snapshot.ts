import { isDeepStrictEqual } from "node:util";
import {
  normalizeEquipmentModifiers,
  type EquipmentModifier,
} from "../inventory/equipment-stats";
import type { getRecipePreview } from "./recipes";

type Preview = NonNullable<ReturnType<typeof getRecipePreview>>;

export type CraftingSnapshot = {
  version: 1;
  recipeKey: string;
  goldCost: number;
  ingredients: SnapshotItem[];
  output: SnapshotItem;
  // A balance patch can change what the player gets without changing its ID.
  outputTerms: {
    type: string;
    level: number | null;
    requiredClass: string | null;
    modifiers: EquipmentModifier[];
  };
  gold: number;
  ingredientSaleValue: number;
};

type SnapshotItem = {
  itemId: number;
  name: string;
  quantity: number;
  owned: number;
};

const isSnapshotItem = (value: unknown): value is SnapshotItem => {
  if (value === null || typeof value !== "object") {
    return false;
  }

  if (!("itemId" in value)) {
    return false;
  }

  if (
    typeof value.itemId !== "number" ||
    !Number.isSafeInteger(value.itemId) ||
    value.itemId <= 0
  ) {
    return false;
  }

  if (
    !("name" in value) ||
    typeof value.name !== "string" ||
    value.name.trim() === ""
  ) {
    return false;
  }

  if (
    !("quantity" in value) ||
    typeof value.quantity !== "number" ||
    !Number.isSafeInteger(value.quantity) ||
    value.quantity <= 0
  ) {
    return false;
  }

  if (
    !("owned" in value) ||
    typeof value.owned !== "number" ||
    !Number.isSafeInteger(value.owned) ||
    value.owned < 0
  ) {
    return false;
  }

  return Object.keys(value).length === 4;
};

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function isOutputTerms(
  value: unknown,
): value is CraftingSnapshot["outputTerms"] {
  if (
    !value ||
    typeof value !== "object" ||
    !("type" in value) ||
    typeof value.type !== "string" ||
    !value.type ||
    !("level" in value) ||
    !(value.level === null || isCount(value.level)) ||
    !("requiredClass" in value) ||
    !(
      value.requiredClass === null || typeof value.requiredClass === "string"
    ) ||
    !("modifiers" in value) ||
    !Array.isArray(value.modifiers) ||
    Object.keys(value).length !== 4
  )
    return false;

  try {
    const normalized = normalizeEquipmentModifiers({
      equipmentModifiers: value.modifiers,
    });
    return isDeepStrictEqual(value.modifiers, normalized);
  } catch {
    return false;
  }
}

/** Validate both the saved shape and the arithmetic promised by the review. */
function isCraftingSnapshot(value: unknown): value is CraftingSnapshot {
  if (
    !value ||
    typeof value !== "object" ||
    !("version" in value) ||
    value.version !== 1 ||
    !("recipeKey" in value) ||
    typeof value.recipeKey !== "string" ||
    !value.recipeKey.trim() ||
    Object.keys(value).length !== 8
  )
    return false;

  if (
    !("gold" in value) ||
    !isCount(value.gold) ||
    !("goldCost" in value) ||
    !isCount(value.goldCost) ||
    value.goldCost > value.gold ||
    !("ingredientSaleValue" in value) ||
    !isCount(value.ingredientSaleValue) ||
    !isCount(value.goldCost + value.ingredientSaleValue)
  )
    return false;

  if (
    !("output" in value) ||
    !isSnapshotItem(value.output) ||
    !isCount(value.output.owned + value.output.quantity) ||
    !("outputTerms" in value) ||
    !isOutputTerms(value.outputTerms)
  )
    return false;

  if (
    !("ingredients" in value) ||
    !Array.isArray(value.ingredients) ||
    !value.ingredients.length ||
    !value.ingredients.every(isSnapshotItem)
  )
    return false;

  // Each stack has one role, so no two lines can spend the same starting balance.
  const seen = new Set([value.output.itemId]);
  for (const input of value.ingredients) {
    if (seen.has(input.itemId) || input.quantity > input.owned) return false;
    seen.add(input.itemId);
  }
  return true;
}

export const snapshotLimit = 65536;

export function readSnapshot(text: string) {
  if (typeof text !== "string" || Buffer.byteLength(text) > snapshotLimit)
    return;
  try {
    const value: unknown = JSON.parse(text);
    if (isCraftingSnapshot(value)) return value;
  } catch {
    // A damaged review cannot authorize a craft.
    return;
  }
}

/** Use the same projection for a new review and its final comparison. */
export function snapshotFromPreview(
  recipeKey: string,
  preview: Preview | null,
) {
  if (!preview) return "unavailable";
  if (preview.inExpedition) return "in-expedition";
  if (preview.ingredients.some((input) => input.isProtected))
    return "protected";
  if (preview.ingredients.some((input) => input.missing > 0))
    return "missing-ingredients";
  if (preview.missingGold > 0) return "insufficient-gold";
  if (!preview.output.hasCapacity) return "full";
  if (!preview.canCraft) return "unavailable";

  const { item, quantity, owned } = preview.output;
  const snapshot: CraftingSnapshot = {
    version: 1,
    recipeKey,
    gold: preview.gold,
    goldCost: preview.goldCost,
    ingredientSaleValue: preview.ingredientSaleValue,
    ingredients: preview.ingredients.map(
      ({ itemId, name, required, owned }) => ({
        itemId,
        name,
        quantity: required,
        owned,
      }),
    ),
    output: { itemId: item.id, name: item.name, quantity, owned },
    outputTerms: {
      type: item.type,
      level: item.level,
      requiredClass: item.requiredClass,
      modifiers: normalizeEquipmentModifiers(item),
    },
  };
  return isCraftingSnapshot(snapshot) ? snapshot : "unavailable";
}
