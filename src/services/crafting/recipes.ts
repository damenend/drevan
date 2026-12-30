import type { db } from "../../db";
import { fishKeys, recipes, type Ingredient } from "../../db/crafting-catalog";
import {
  evaluateRecipe,
  type CraftingInventory,
  getRecipeClues,
} from "./preview";
import { and, eq, inArray, or } from "drizzle-orm";
import {
  fishingCatchObservations,
  ruinsBossVictories,
  inventory,
  items,
  users,
} from "../../db/schema";
import { fishingHabitats } from "../../db/fishing-content";
import { getInventoryQuantity } from "../../services/inventory/inventory";

// Only evidence from this character can replace a general clue with a past discovery.
function knownSources(
  database: Pick<typeof db, "select">,
  userId: number,
  names: string[],
) {
  const sources = new Map<string, string>();
  if (
    names.includes("Architect's Core") &&
    database
      .select({ id: ruinsBossVictories.bossId })
      .from(ruinsBossVictories)
      .where(
        and(
          eq(ruinsBossVictories.userId, userId),
          eq(ruinsBossVictories.bossId, "containment-architect"),
        ),
      )
      .get()
  ) {
    sources.set(
      "Architect's Core",
      "You defeated the Containment Architect on Floor 2. Return there for another Core.",
    );
  }
  const species = names.flatMap((name) => fishKeys.get(name) ?? []);
  if (!species.length) return sources;
  const catches = database
    .select({
      fish: fishingCatchObservations.creatureId,
      habitat: fishingCatchObservations.habitatId,
    })
    .from(fishingCatchObservations)
    .where(
      and(
        eq(fishingCatchObservations.userId, userId),
        inArray(fishingCatchObservations.creatureId, species),
      ),
    )
    .all();
  for (const name of names) {
    const fish = fishKeys.get(name);
    const habitat = fishingHabitats.find((h) =>
      catches.some((c) => c.fish === fish && c.habitat === h.id),
    );
    if (habitat)
      sources.set(
        name,
        "You caught " +
          name +
          " in " +
          habitat.name +
          "." +
          (fish === "decay-spine" ? " Use Rot Shrimp as bait." : ""),
      );
  }
  return sources;
}

export const getRecipePreview = (
  database: Pick<typeof db, "select">,
  userId: number,
  recipeKey: string,
  tracked = false,
) => {
  const recipe = recipes.find(({ key }) => key === recipeKey);

  if (!recipe) {
    return null;
  }

  const ingredientNames = Object.keys(recipe.ingredients);
  const materialNames = ingredientNames.filter((name) => !fishKeys.has(name));
  const species = ingredientNames.flatMap((name) => fishKeys.get(name) ?? []);
  const catalogIngredients = database
    .select({
      id: items.id,
      name: items.name,
      sellPrice: items.sellPrice,
      fishingKey: items.fishingKey,
      owned: inventory.quantity,
      isProtected: inventory.protected,
    })
    .from(items)
    .leftJoin(
      inventory,
      and(eq(inventory.itemId, items.id), eq(inventory.userId, userId)),
    )
    .where(
      or(
        and(eq(items.type, "material"), inArray(items.name, materialNames)),
        and(eq(items.type, "fish"), inArray(items.fishingKey, species)),
      ),
    )
    .all();

  if (ingredientNames.length !== catalogIngredients.length) {
    return null;
  }

  const craftingInventory: CraftingInventory = {};

  const byName = new Map(catalogIngredients.map((item) => [item.name, item]));

  for (const ingredient of catalogIngredients) {
    if (
      !Object.hasOwn(recipe.ingredients, ingredient.name) ||
      (fishKeys.get(ingredient.name) ?? null) !== ingredient.fishingKey
    )
      return null;
    craftingInventory[ingredient.name as Ingredient] = {
      owned: ingredient.owned ?? 0,
      isProtected: ingredient.isProtected ?? false,
    };
  }

  const player = database
    .select({
      gold: users.gold,
      ruinsTile: users.ruinsTile,
    })
    .from(users)
    .where(eq(users.id, userId))
    .get();

  if (!player) {
    return null;
  }

  const outputItem = database
    .select()
    .from(items)
    .where(
      recipe.output.fishingKey
        ? and(
            eq(items.fishingKey, recipe.output.fishingKey),
            eq(items.type, "fishing-bait"),
          )
        : eq(items.name, recipe.output.name),
    )
    .get();

  if (!outputItem) {
    return null;
  }

  const outputOwned = getInventoryQuantity(database, userId, outputItem.id);
  const hasOutputCapacity =
    outputOwned <= Number.MAX_SAFE_INTEGER - recipe.output.quantity;

  const evaluation = evaluateRecipe(
    recipe,
    craftingInventory,
    player.gold,
    hasOutputCapacity,
  );

  // Keep the catalog ID alongside the recipe quantity for the eventual debit.
  const ingredients = evaluation.ingredients.map((ingredient) => {
    const item = byName.get(ingredient.name);
    if (!item) throw new Error("Missing crafting ingredient");
    return { ...ingredient, itemId: item.id, sellPrice: item.sellPrice ?? 0 };
  });

  const ingredientSaleValue = ingredients.reduce(
    (total, ingredient) => total + ingredient.sellPrice * ingredient.required,
    0,
  );

  if (!Number.isSafeInteger(ingredientSaleValue + evaluation.goldCost))
    return null;
  const clues = getRecipeClues(
    evaluation.ingredients,
    tracked ? knownSources(database, userId, ingredientNames) : undefined,
  );

  return {
    ...evaluation,
    ingredients,
    inExpedition: player.ruinsTile !== null,
    ingredientSaleValue,
    totalEconomicCost: evaluation.goldCost + ingredientSaleValue,
    output: {
      item: outputItem,
      quantity: recipe.output.quantity,
      owned: outputOwned,
      hasCapacity: hasOutputCapacity,
    },
    clues,
  };
};
