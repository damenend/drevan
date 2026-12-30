import {
  type Recipe,
  type Ingredient,
  ingredientClues,
} from "../../db/crafting-catalog";

type InventoryStack = {
  owned: number;
  isProtected: boolean;
};

export type CraftingInventory = Partial<Record<Ingredient, InventoryStack>>;

export const getMissingQuantity = (required: number, usable: number) => {
  return Math.max(0, required - usable);
};

export const getUsableQuantity = (owned: number, isProtected: boolean) => {
  if (isProtected) {
    return 0;
  }
  return owned;
};

export const evaluateRecipe = (
  recipe: Recipe,
  inventory: CraftingInventory,
  gold: number,
  hasOutputCapacity: boolean,
) => {
  const { goldCost, ingredients } = recipe;
  const hasEnoughGold = gold >= goldCost;

  const evaluatedIngredients = Object.entries(ingredients).map(
    ([name, required]) => {
      const stack = inventory[name as Ingredient] ?? {
        owned: 0,
        isProtected: false,
      };

      const usable = getUsableQuantity(stack.owned, stack.isProtected);
      const missing = getMissingQuantity(required, usable);

      return {
        name,
        required,
        usable,
        missing,
        owned: stack.owned,
        isProtected: stack.isProtected,
      };
    },
  );

  const hasEnoughIngredients = evaluatedIngredients.every(
    ({ missing }) => missing === 0,
  );
  const canCraft = hasEnoughGold && hasEnoughIngredients && hasOutputCapacity;
  const previewIngredients = evaluatedIngredients.map((ingredient) => ({
    ...ingredient,
    remaining: canCraft ? ingredient.owned - ingredient.required : null,
  }));

  return {
    canCraft,
    ingredients: previewIngredients,
    missingGold: getMissingQuantity(goldCost, gold),
    gold,
    goldCost,
    remainingGold: canCraft ? gold - goldCost : null,
  };
};

type EvaluatedIngredients = ReturnType<typeof evaluateRecipe>["ingredients"];

export const getRecipeClues = (
  ingredients: EvaluatedIngredients,
  knownSources = new Map<string, string>(),
) => {
  const missingIngredients = ingredients.filter(
    ({ owned, required }) => owned < required,
  );
  const clues = missingIngredients.map(
    ({ name }) => knownSources.get(name) ?? ingredientClues[name as Ingredient],
  );

  return [...new Set(clues)];
};
