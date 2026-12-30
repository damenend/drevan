import { isDeepStrictEqual } from "node:util";
import { and, eq, gte, isNull, sql } from "drizzle-orm";
import { db } from "../../db";
import { inventory, users } from "../../db/schema";
import type { Buyer } from "../commerce/orders";
import { grantInventoryItem } from "../inventory/inventory";
import { getRecipePreview } from "./recipes";
import { closeReview, getCraftingReview } from "./reviews";
import { type CraftingSnapshot, snapshotFromPreview } from "./snapshot";

function spendAndGrant(
  tx: Pick<typeof db, "update" | "delete" | "insert">,
  userId: number,
  snapshot: CraftingSnapshot,
) {
  const debit = tx
    .update(users)
    .set({ gold: sql`${users.gold} - ${snapshot.goldCost}` })
    .where(
      and(
        eq(users.id, userId),
        isNull(users.ruinsTile),
        eq(users.gold, snapshot.gold),
        gte(users.gold, snapshot.goldCost),
      ),
    )
    .run();
  if (debit.changes !== 1) throw new Error("Crafting fee was not saved");

  // Unlike using bait, crafting may never consume a protected stack.
  for (const { itemId, quantity, owned } of snapshot.ingredients) {
    const stack = and(
      eq(inventory.userId, userId),
      eq(inventory.itemId, itemId),
      eq(inventory.protected, false),
      eq(inventory.quantity, owned),
      gte(inventory.quantity, quantity),
    );
    const consumed =
      owned === quantity
        ? tx.delete(inventory).where(stack).run()
        : tx
            .update(inventory)
            .set({ quantity: owned - quantity })
            .where(stack)
            .run();
    if (consumed.changes !== 1)
      throw new Error("Crafting ingredient was not consumed");
  }

  const { itemId, quantity } = snapshot.output;
  if (!grantInventoryItem(tx, userId, itemId, quantity)) {
    throw new Error("Crafted item was not granted");
  }
}

/**
 * Serialize cancellation and confirmation. A refusal only closes the review.
 * A failed write must throw so SQLite also rolls back every earlier write.
 */
export function finishCraft(
  buyer: Buyer,
  id: string,
  action: "confirm" | "cancel",
  database = db,
) {
  return database.transaction(
    (tx) => {
      const now = Date.now();
      const review = getCraftingReview(buyer, id, tx, now);
      if (!review) return "unavailable";
      if (review.status === "completed") return review;
      if (action === "cancel") {
        closeReview(tx, buyer, id, "cancelled", now);
        return "cancelled";
      }
      if (action !== "confirm") return "invalid";

      const { snapshot } = review;
      const preview = getRecipePreview(tx, buyer.userId, snapshot.recipeKey);
      const current = snapshotFromPreview(snapshot.recipeKey, preview);
      if (
        typeof current === "string" ||
        !isDeepStrictEqual(current, snapshot)
      ) {
        closeReview(tx, buyer, id, "rejected", now);
        return typeof current === "string" ? current : "changed";
      }

      spendAndGrant(tx, buyer.userId, snapshot);
      closeReview(tx, buyer, id, "completed", now);
      return { id, status: "completed", completedAt: now, snapshot } as const;
    },
    { behavior: "immediate" },
  );
}
