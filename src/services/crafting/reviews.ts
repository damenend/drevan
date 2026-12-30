import { and, desc, eq, gt, inArray, lte } from "drizzle-orm";
import { type Buyer, reviewForm, readForm } from "../commerce/orders";
import { db } from "../../db";
import { recipes } from "../../db/crafting-catalog";
import { craftingReviews } from "../../db/schema";
import { getRecipePreview } from "./recipes";
import { readSnapshot, snapshotFromPreview, snapshotLimit } from "./snapshot";

export { purchaseBuyer } from "../commerce/orders";

const reviewWindow = 30 * 60_000;
const receiptRetention = 7 * 24 * 60 * 60_000;
type Row = typeof craftingReviews.$inferSelect;
type Reader = Pick<typeof db, "select">;

const scope = (recipeKey: string) => "crafting:" + recipeKey;

export const craftingReviewForm = (buyer: Buyer, recipeKey: string) => {
  return reviewForm(buyer, scope(recipeKey));
};

// Only a pending review or a completed receipt can be reopened.
function decodeReview(row: Row, buyer: Buyer, now: number) {
  if (
    row.userId !== buyer.userId ||
    row.signIn !== buyer.signIn ||
    !/^[a-f0-9]{32}$/.test(row.id) ||
    !/^[a-f0-9]{64}$/.test(row.signIn)
  )
    return;
  if (
    !Number.isSafeInteger(row.reviewedAt) ||
    row.reviewedAt < 0 ||
    row.reviewedAt > now ||
    !Number.isSafeInteger(row.expiresAt) ||
    row.expiresAt <= now
  )
    return;

  const { id, status, completedAt } = row;
  const deadline = row.reviewedAt + reviewWindow;
  if (status === "completed") {
    if (
      completedAt === null ||
      !Number.isSafeInteger(completedAt) ||
      completedAt < row.reviewedAt ||
      completedAt >= deadline ||
      completedAt > now ||
      row.expiresAt !== completedAt + receiptRetention
    )
      return;
  } else if (
    status !== "pending" ||
    completedAt !== null ||
    row.expiresAt !== deadline
  ) {
    return;
  }

  const snapshot = readSnapshot(row.snapshot);
  if (snapshot) return { id, status, completedAt, snapshot };
}

/** A receipt is the original immutable snapshot plus its completion time. */
export function getCraftingReview(
  buyer: Buyer,
  id: string,
  database: Reader = db,
  now = Date.now(),
) {
  const row = database
    .select()
    .from(craftingReviews)
    .where(eq(craftingReviews.id, id))
    .get();
  return row && decodeReview(row, buyer, now);
}

export type CraftingReview = NonNullable<ReturnType<typeof getCraftingReview>>;

/** A lost tab can be recovered within the same sign-in. */
export function latestCraftingReceipt(buyer: Buyer, database: Reader = db) {
  const now = Date.now();
  const row = database
    .select()
    .from(craftingReviews)
    .where(
      and(
        eq(craftingReviews.userId, buyer.userId),
        eq(craftingReviews.signIn, buyer.signIn),
        eq(craftingReviews.status, "completed"),
        gt(craftingReviews.expiresAt, now),
      ),
    )
    .orderBy(desc(craftingReviews.completedAt), desc(craftingReviews.id))
    .limit(1)
    .get();
  return row && decodeReview(row, buyer, now)?.id;
}

// Keep cleanup bounded. Even a cancelled ID must outlive its original form.
function cleanup(tx: Pick<typeof db, "select" | "delete">, now: number) {
  const expired = tx
    .select({ id: craftingReviews.id })
    .from(craftingReviews)
    .where(
      and(
        lte(craftingReviews.expiresAt, now),
        lte(craftingReviews.reviewedAt, now - reviewWindow),
      ),
    )
    .orderBy(craftingReviews.expiresAt)
    .limit(16)
    .all();
  if (expired.length) {
    tx.delete(craftingReviews)
      .where(
        inArray(
          craftingReviews.id,
          expired.map((row) => row.id),
        ),
      )
      .run();
  }
}

export const reviewCraft = (
  buyer: Buyer,
  recipeKey: string,
  token: string,
  database = db,
) => {
  const recipe = recipes.find(({ key }) => key === recipeKey);

  if (!recipe) {
    return "invalid";
  }

  const request = readForm(buyer, token, scope(recipeKey));

  if (!request) {
    return "invalid";
  }

  return database.transaction(
    (tx) => {
      const now = Date.now();
      cleanup(tx, now);
      const existing = tx
        .select()
        .from(craftingReviews)
        .where(eq(craftingReviews.id, request.id))
        .get();

      if (existing) {
        const review = decodeReview(existing, buyer, now);
        return review?.snapshot.recipeKey === recipe.key ? review : "invalid";
      }

      // A token starts one review. A retry above uses that review's own deadline.
      if (!Number.isSafeInteger(request.issued) || request.issued > now)
        return "invalid";
      if (now - request.issued >= reviewWindow) return "expired";

      const preview = getRecipePreview(tx, buyer.userId, recipe.key);
      const snapshot = snapshotFromPreview(recipe.key, preview);
      if (typeof snapshot === "string") return snapshot;
      const text = JSON.stringify(snapshot);
      if (Buffer.byteLength(text) > snapshotLimit) return "unavailable";

      const saved = tx
        .insert(craftingReviews)
        .values({
          id: request.id,
          userId: buyer.userId,
          signIn: buyer.signIn,
          status: "pending",
          reviewedAt: now,
          expiresAt: now + reviewWindow,
          snapshot: text,
        })
        .returning()
        .get();
      const review = saved && decodeReview(saved, buyer, now);
      if (!review) throw new Error("Crafting review was not saved");
      return review;
    },
    { behavior: "immediate" },
  );
};

/** Complete the transition inside the same transaction as any inventory writes. */
export function closeReview(
  tx: Pick<typeof db, "update">,
  buyer: Buyer,
  id: string,
  status: "completed" | "cancelled" | "rejected",
  now: number,
) {
  const saved = tx
    .update(craftingReviews)
    .set(
      status === "completed"
        ? { status, completedAt: now, expiresAt: now + receiptRetention }
        : { status },
    )
    .where(
      and(
        eq(craftingReviews.id, id),
        eq(craftingReviews.userId, buyer.userId),
        eq(craftingReviews.signIn, buyer.signIn),
        eq(craftingReviews.status, "pending"),
        gt(craftingReviews.expiresAt, now),
      ),
    )
    .run();
  if (saved.changes !== 1)
    throw new Error("Crafting review status was not saved");
}
