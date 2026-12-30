import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getMissingQuantity,
  getUsableQuantity,
  evaluateRecipe,
  getRecipeClues,
} from "../src/services/crafting/preview";
import { ingredientClues, recipes } from "../src/db/crafting-catalog";

const getRecipe = (recipeKey: string) => {
  const recipe = recipes.find(({ key }) => key === recipeKey);
  assert.ok(recipe, `Recipe "${recipeKey}" not found`);
  return recipe;
};

test("reports two missing ingredient when two are required and zero are available", () => {
  const required = 2;
  const usable = 0;

  const missing = getMissingQuantity(required, usable);

  assert.equal(missing, 2);
});

test("reports one missing ingredient when two are required and one is available", () => {
  const required = 2;
  const usable = 1;

  const missing = getMissingQuantity(required, usable);

  assert.equal(missing, 1);
});

test("reports zero missing ingredient when two are required and two ares available", () => {
  const required = 2;
  const usable = 2;

  const missing = getMissingQuantity(required, usable);

  assert.equal(missing, 0);
});

test("reports zero missing ingredient when two are required and five is available", () => {
  const required = 2;
  const usable = 5;

  const missing = getMissingQuantity(required, usable);

  assert.equal(missing, 0);
});

test("reports zero usable when zero owned and unprotected", () => {
  const usable = getUsableQuantity(0, false);
  assert.equal(usable, 0);
});

test("reports two usable when two owned and unprotected", () => {
  const usable = getUsableQuantity(2, false);
  assert.equal(usable, 2);
});

test("reports five usable when five owned and unprotected", () => {
  const usable = getUsableQuantity(5, false);
  assert.equal(usable, 5);
});

test("reports zero usable when five owned and protected", () => {
  const usable = getUsableQuantity(5, true);
  assert.equal(usable, 0);
});

test("cannot craft Gatelatch when Ferrite Ore is protected", () => {
  const inventory = {
    "Copper Ore": {
      owned: 2,
      isProtected: false,
    },
    "Ferrite Ore": {
      owned: 2,
      isProtected: true,
    },
  };
  const recipe = getRecipe("gatelatch");
  const result = evaluateRecipe(recipe, inventory, 15, true);
  assert.equal(result.canCraft, false);
  const ferrite = result.ingredients.find(({ name }) => name === "Ferrite Ore");
  assert.ok(ferrite);
  assert.equal(ferrite.owned, 2);
  assert.equal(ferrite.isProtected, true);
  assert.equal(ferrite.usable, 0);
  assert.equal(ferrite.missing, 2);
  assert.ok(result.ingredients.every(({ remaining }) => remaining === null));
  assert.equal(result.gold, 15);
  assert.equal(result.goldCost, 15);
  assert.equal(result.remainingGold, null);
});

test("cannot craft Gatelatch when player doesnt have enough gold", () => {
  const inventory = {
    "Copper Ore": {
      owned: 2,
      isProtected: false,
    },
    "Ferrite Ore": {
      owned: 2,
      isProtected: false,
    },
  };
  const recipe = getRecipe("gatelatch");
  const result = evaluateRecipe(recipe, inventory, 14, true);
  assert.equal(result.canCraft, false);
  assert.equal(result.missingGold, 1);
  assert.ok(result.ingredients.every(({ missing }) => missing === 0));
  assert.equal(result.gold, 14);
  assert.equal(result.goldCost, 15);
  assert.equal(result.remainingGold, null);
});

test("can craft Gatelatch with exact resources", () => {
  const inventory = {
    "Copper Ore": {
      owned: 2,
      isProtected: false,
    },
    "Ferrite Ore": {
      owned: 2,
      isProtected: false,
    },
  };
  const recipe = getRecipe("gatelatch");
  const result = evaluateRecipe(recipe, inventory, 15, true);
  assert.equal(result.canCraft, true);
  assert.equal(result.missingGold, 0);
  assert.ok(result.ingredients.every(({ missing }) => missing === 0));
  assert.ok(result.ingredients.every(({ remaining }) => remaining === 0));
  assert.equal(result.gold, 15);
  assert.equal(result.goldCost, 15);
  assert.equal(result.remainingGold, 0);
});

test("can craft Gatelatch with excess resources", () => {
  const inventory = {
    "Copper Ore": {
      owned: 3,
      isProtected: false,
    },
    "Ferrite Ore": {
      owned: 5,
      isProtected: false,
    },
  };
  const recipe = getRecipe("gatelatch");
  const result = evaluateRecipe(recipe, inventory, 20, true);
  assert.equal(result.canCraft, true);
  assert.equal(result.missingGold, 0);
  assert.ok(result.ingredients.every(({ missing }) => missing === 0));
  const copper = result.ingredients.find(({ name }) => name === "Copper Ore");
  const ferrite = result.ingredients.find(({ name }) => name === "Ferrite Ore");
  assert.ok(copper);
  assert.ok(ferrite);
  assert.equal(copper.remaining, 1);
  assert.equal(ferrite.remaining, 3);
  assert.equal(result.gold, 20);
  assert.equal(result.goldCost, 15);
  assert.equal(result.remainingGold, 5);
});

test("cannot craft Gatelatch when player has no ferrite", () => {
  const inventory = {
    "Copper Ore": {
      owned: 3,
      isProtected: false,
    },
  };
  const recipe = getRecipe("gatelatch");
  const result = evaluateRecipe(recipe, inventory, 20, true);
  assert.equal(result.canCraft, false);
  assert.equal(result.missingGold, 0);
  const ferrite = result.ingredients.find(({ name }) => name === "Ferrite Ore");
  assert.ok(ferrite);
  assert.equal(ferrite.missing, 2);
  assert.equal(ferrite.isProtected, false);
  assert.equal(result.gold, 20);
  assert.equal(result.goldCost, 15);
  assert.equal(result.remainingGold, null);
});

test("cannot craft Gatelatch when the output stack is full", () => {
  const inventory = {
    "Copper Ore": {
      owned: 2,
      isProtected: false,
    },
    "Ferrite Ore": {
      owned: 2,
      isProtected: false,
    },
  };
  const recipe = getRecipe("gatelatch");
  const result = evaluateRecipe(recipe, inventory, 15, false);
  assert.equal(result.canCraft, false);
  assert.equal(result.missingGold, 0);
  assert.equal(result.remainingGold, null);
  assert.ok(result.ingredients.every(({ missing }) => missing === 0));
  assert.ok(result.ingredients.every(({ remaining }) => remaining === null));
});

test("returns a single clue when both missing ingredients share a source", () => {
  const recipe = getRecipe("gatelatch");
  const result = evaluateRecipe(recipe, {}, 15, true);
  const clues = getRecipeClues(result.ingredients);
  assert.deepEqual(clues, [ingredientClues["Copper Ore"]]);
});

test("returns no clues when sufficient ingredients are protected", () => {
  const inventory = {
    "Copper Ore": {
      owned: 2,
      isProtected: false,
    },
    "Ferrite Ore": {
      owned: 2,
      isProtected: true,
    },
  };
  const recipe = getRecipe("gatelatch");
  const result = evaluateRecipe(recipe, inventory, 15, true);
  const clues = getRecipeClues(result.ingredients);
  assert.deepEqual(clues, []);
  assert.equal(result.canCraft, false);
});

test("returns distinct clues for missing ingredients from different floors", () => {
  const recipe = {
    ...getRecipe("gatelatch"),
    ingredients: {
      "Copper Ore": 2,
      "Ferrite Ore": 2,
      "Primal Cobalt": 1,
    },
  };
  const result = evaluateRecipe(recipe, {}, 15, true);
  const clues = getRecipeClues(result.ingredients);
  assert.deepEqual(clues, [
    ingredientClues["Copper Ore"],
    ingredientClues["Primal Cobalt"],
  ]);
});
