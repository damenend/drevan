import { mineralDeposits } from "./ruins-mining-catalog";
import { fishingItems } from "./fishing-catalog";
import { ordinaryFish } from "./fishing-content";
import { materials, specialMaterials } from "./ruins-loot-catalog";
import type { EquipmentModifier } from "../services/inventory/equipment-stats";
import type { EquipmentSlot } from "../services/inventory/equipment-rules";
import type { ItemRarity, items } from "./schema";

export const ingredientClues = {
  "Copper Ore": "Take a Shovel to Floor 1. Look for two different seams.",
  "Ferrite Ore": "Take a Shovel to Floor 1. Look for two different seams.",
  "Primal Cobalt": "Search Floor 2 for blue metal and humming stone.",
  "Resonant Quartz": "Search Floor 2 for blue metal and humming stone.",
  "Crystallized Aether": "Look for a glint among the salvage on Floor 1.",
  "Architect's Core": "Seek the keeper of the chamber on Floor 2.",
  "Emerald Catfish": "Try a plain hook in Nexaris Spring.",
  Glassscale: "Try a plain hook in Nexaris Spring.",
  "Plague Shrimp": "Cast without bait in Kinetic Reservoir.",
  "Bog Shrimp": "Cast without bait in Kinetic Reservoir.",
  "Decay Spine": "Put Rot Shrimp on the line in Kinetic Reservoir.",
};
export type Ingredient = keyof typeof ingredientClues;

// Inventory and observations share the fishing catalog's stable species IDs.
export const fishKeys = new Map(
  ordinaryFish.map((fish) => [fish.name, fish.id]),
);
const bait = fishingItems.find((item) => item.key === "rot-shrimp");
if (!bait || bait.type !== "fishing-bait")
  throw new Error("Missing Rot Shrimp definition");

export type Recipe = {
  key: string;
  ingredients: Partial<Record<Ingredient, number>>;
  goldCost: number;
  output: { name: string; quantity: number; fishingKey?: string };
};

const modifier = (
  effect: EquipmentModifier["effect"],
  value: number,
): EquipmentModifier => ({ effect, value });

type CraftedEquipment = {
  name: string;
  description: string;
  type: EquipmentSlot;
  rarity: ItemRarity;
  level: number;
  price: null;
  sellPrice: number;
  equipmentModifiers: EquipmentModifier[];
  requiredClass: null;
};

export const gatelatch = {
  name: "Gatelatch",
  description:
    "A strip of ferrite folded around a copper spring. It still snaps shut hard enough to bruise a thumb.",
  type: "accessory",
  rarity: "common",
  level: 2,
  price: null,
  sellPrice: 12,
  equipmentModifiers: [modifier("attack_power", 1), modifier("max_hp", 3)],
  requiredClass: null,
} satisfies CraftedEquipment;

export const craftedEquipment: CraftedEquipment[] = [
  gatelatch,
  {
    name: "Springglass Pendant",
    description:
      "A pair of translucent scales frame a green stone from a catfish's belly.",
    type: "accessory",
    rarity: "uncommon",
    level: 2,
    price: null,
    sellPrice: 10,
    requiredClass: null,
    equipmentModifiers: [modifier("luck_rank", 2), modifier("max_hp", 3)],
  },
  {
    name: "Aetherweave",
    description:
      "Thin copper threads carry a blue spark from one ferrite plate to the next.",
    type: "armor",
    rarity: "rare",
    level: 10,
    price: null,
    sellPrice: 45,
    requiredClass: null,
    equipmentModifiers: [modifier("defense", 5), modifier("attack_power", 2)],
  },
  {
    name: "Containment Regulator",
    description:
      "Three broken rings turn inside a cobalt housing. When one catches, the other two hold it steady.",
    type: "accessory",
    rarity: "rare",
    level: 10,
    price: null,
    sellPrice: 75,
    requiredClass: null,
    equipmentModifiers: [modifier("defense", 2), modifier("max_hp", 7)],
  },
  {
    name: "Spinewheel",
    description:
      "A serrated disc spins on a cobalt axle. A row of hooked spines folds flat on the return stroke.",
    type: "weapon",
    rarity: "rare",
    level: 10,
    price: null,
    sellPrice: 60,
    requiredClass: null,
    equipmentModifiers: [modifier("attack_power", 5), modifier("speed", 1)],
  },
];

// Catch repeated lines before a conversion to a record could silently overwrite one.
export function ingredients(
  ...lines: [Ingredient, number][]
): Recipe["ingredients"] {
  const result: Recipe["ingredients"] = {};
  for (const [name, quantity] of lines) {
    if (
      !Object.hasOwn(ingredientClues, name) ||
      Object.hasOwn(result, name) ||
      !Number.isSafeInteger(quantity) ||
      quantity < 1
    )
      throw new Error("Invalid crafting ingredient: " + name);
    result[name] = quantity;
  }
  return result;
}

export const recipes: Recipe[] = [
  {
    key: "gatelatch",
    ingredients: ingredients(["Copper Ore", 2], ["Ferrite Ore", 2]),
    goldCost: 15,
    output: { name: gatelatch.name, quantity: 1 },
  },
  {
    key: "springglass-pendant",
    ingredients: ingredients(["Emerald Catfish", 1], ["Glassscale", 2]),
    goldCost: 15,
    output: { name: "Springglass Pendant", quantity: 1 },
  },
  {
    key: "rot-shrimp",
    ingredients: ingredients(["Plague Shrimp", 1], ["Bog Shrimp", 1]),
    goldCost: 2,
    output: { name: bait.name, quantity: 4, fishingKey: bait.key },
  },
  {
    key: "aetherweave",
    ingredients: ingredients(
      ["Crystallized Aether", 1],
      ["Ferrite Ore", 4],
      ["Copper Ore", 2],
    ),
    goldCost: 75,
    output: { name: "Aetherweave", quantity: 1 },
  },
  {
    key: "containment-regulator",
    ingredients: ingredients(
      ["Architect's Core", 3],
      ["Primal Cobalt", 4],
      ["Resonant Quartz", 2],
    ),
    goldCost: 80,
    output: { name: "Containment Regulator", quantity: 1 },
  },
  {
    key: "spinewheel",
    ingredients: ingredients(
      ["Architect's Core", 2],
      ["Decay Spine", 1],
      ["Primal Cobalt", 2],
    ),
    goldCost: 65,
    output: { name: "Spinewheel", quantity: 1 },
  },
];

const materialNames = new Set<string>([
  ...Object.values(mineralDeposits).map(({ material }) => material.name),
  ...[...materials, ...specialMaterials].map((item) => item.name),
]);

type CatalogRow = Pick<
  typeof items.$inferSelect,
  "name" | "type" | "sellPrice" | "fishingKey"
>;

/** Run against seeded rows, including ingredients the shop never stocks. */
export function validateCraftingCatalog(
  rows: CatalogRow[],
  definitions = recipes,
) {
  const catalog = new Map(rows.map((item) => [item.name, item]));
  const keys = new Set<string>();
  const outputs = new Set<string>();
  for (const { key, ingredients, output, goldCost } of definitions) {
    const result = catalog.get(output.name);
    const gear = craftedEquipment.find((item) => item.name === output.name);
    if (
      !key.trim() ||
      keys.has(key) ||
      outputs.has(output.name) ||
      !result ||
      (gear
        ? result.type !== gear.type ||
          output.fishingKey !== undefined ||
          result.fishingKey !== null
        : result.type !== "fishing-bait" ||
          output.fishingKey !== "rot-shrimp" ||
          result.fishingKey !== output.fishingKey) ||
      !Number.isSafeInteger(output.quantity) ||
      output.quantity < 1 ||
      !Number.isSafeInteger(goldCost) ||
      goldCost < 0 ||
      !Object.keys(ingredients).length
    )
      throw new Error("Invalid crafting recipe: " + key);
    keys.add(key);
    outputs.add(output.name);
    let total = goldCost;
    for (const [name, count] of Object.entries(ingredients)) {
      const input = catalog.get(name);
      const fish = fishKeys.get(name);
      if (
        !input ||
        !Object.hasOwn(ingredientClues, name) ||
        name === output.name ||
        (fish
          ? input.type !== "fish" || input.fishingKey !== fish
          : !materialNames.has(name) || input.type !== "material") ||
        !Number.isSafeInteger(count) ||
        count < 1 ||
        input.sellPrice === null ||
        !Number.isSafeInteger(input.sellPrice) ||
        input.sellPrice < 0
      )
        throw new Error("Invalid crafting input: " + name);
      total += count * input.sellPrice;
    }
    if (!Number.isSafeInteger(total))
      throw new Error("Unsafe crafting total: " + key);
  }
}
