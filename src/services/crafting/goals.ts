import { eq } from "drizzle-orm";
import type { db } from "../../db/";
import { craftingGoals, users } from "../../db/schema";
import { recipes } from "../../db/crafting-catalog";

const validateTrackingPlayer = (
  database: Pick<typeof db, "select">,
  userId: number,
) => {
  const player = database
    .select({
      ruinsTile: users.ruinsTile,
    })
    .from(users)
    .where(eq(users.id, userId))
    .get();

  if (!player) {
    return { kind: "player-missing" } as const;
  }

  if (player.ruinsTile !== null) {
    return { kind: "in-expedition" } as const;
  }

  return null;
};

export const getTrackedRecipeKey = (
  database: Pick<typeof db, "select">,
  userId: number,
) => {
  const goal = database
    .select({
      recipeKey: craftingGoals.recipeKey,
    })
    .from(craftingGoals)
    .where(eq(craftingGoals.userId, userId))
    .get();

  if (!goal) {
    return null;
  }

  const isValidRecipe = recipes.some(({ key }) => key === goal.recipeKey);
  return isValidRecipe ? goal.recipeKey : null;
};

export const clearTrackedRecipeKey = (
  database: Pick<typeof db, "transaction">,
  userId: number,
) => {
  return database.transaction(
    (tx) => {
      const error = validateTrackingPlayer(tx, userId);

      if (error) {
        return error;
      }

      tx.delete(craftingGoals).where(eq(craftingGoals.userId, userId)).run();

      return { kind: "cleared" } as const;
    },
    { behavior: "immediate" },
  );
};

export const trackRecipe = (
  database: Pick<typeof db, "transaction">,
  userId: number,
  recipeKey: string,
) => {
  const isValidRecipe = recipes.some(({ key }) => key === recipeKey);

  if (!isValidRecipe) {
    return { kind: "invalid-recipe" } as const;
  }

  return database.transaction(
    (tx) => {
      const error = validateTrackingPlayer(tx, userId);

      if (error) {
        return error;
      }

      tx.insert(craftingGoals)
        .values({
          userId,
          recipeKey,
        })
        .onConflictDoUpdate({
          target: craftingGoals.userId,
          set: {
            recipeKey,
          },
        })
        .run();

      return { kind: "saved" } as const;
    },
    { behavior: "immediate" },
  );
};
