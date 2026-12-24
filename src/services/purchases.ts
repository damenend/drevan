import { and, eq, gte, sql } from "drizzle-orm";
import { db } from "../db";
import { users } from "../db/schema";
import { pricePurchase, type ItemSelection } from "./emporium";
import { grantInventoryItem } from "./inventory";
import {
  type Buyer,
  type Purchase,
  reviewForm,
  readForm,
  readOrder,
  replacementId,
  pendingOrders,
  startReview,
  saveReview,
  transition,
} from "./commerce-orders";
export {
  type Buyer,
  type Purchase,
  purchaseBuyer,
  replacementId,
  recentTransactions as recentPurchases,
} from "./commerce-orders";

export function purchaseForm(buyer: Buyer, source?: string) {
  return reviewForm(
    buyer,
    "purchase",
    source ? replacementId(buyer, source) : undefined,
  );
}
export function readPurchaseForm(buyer: Buyer, token: string) {
  return readForm(buyer, token, "purchase");
}
export function getPurchase(buyer: Buyer, id: string) {
  const order = readOrder(db, buyer, id, Date.now(), "buy");
  return order?.operation === "buy" ? order : undefined;
}
export function pendingPurchases(buyer: Buyer) {
  return pendingOrders(buyer, "buy").filter(
    (order): order is Purchase => order.operation === "buy",
  );
}
export function reviewPurchase(
  buyer: Buyer,
  token: string,
  items: readonly ItemSelection[],
  database = db,
) {
  const request = readPurchaseForm(buyer, token);
  if (!request || items.length > 256) return "invalid";
  const { id } = request;
  const selection = [...items].sort((a, b) => a.itemId - b.itemId);
  return database.transaction(
    (tx) => {
      const now = Date.now();
      const existing = startReview(tx, buyer, request, "buy", now);
      if (typeof existing === "string") return existing;
      if (existing) {
        if (
          existing.operation !== "buy" ||
          existing.lines.length !== selection.length ||
          !existing.lines.every(
            (line, i) =>
              line.itemId === selection[i].itemId &&
              line.quantity === selection[i].quantity,
          )
        )
          return "invalid";
        return existing;
      }
      const quote = pricePurchase(tx, buyer.userId, selection);
      if (typeof quote === "string") return quote;
      const saved = saveReview(tx, buyer, id, now, "buy", quote);
      return saved?.operation === "buy" ? saved : "invalid";
    },
    { behavior: "immediate" },
  );
}

/** The lock serializes confirm, cancel and edit. Rejections commit only the
 * terminal state. Thrown write failures roll everything back for a retry. */
export function finishPurchase(
  buyer: Buyer,
  id: string,
  action: "confirm" | "cancel" | "edit",
  database = db,
) {
  return database.transaction(
    (tx) => {
      const now = Date.now();
      const order = readOrder(tx, buyer, id, now, "buy");
      if (order?.operation !== "buy") return "unavailable";
      if (order.status === "completed") return "success";
      if (order.status !== "pending") return "unavailable";
      if (action !== "confirm") {
        transition(tx, buyer, order, now, "cancelled");
        return action;
      }
      const quote = pricePurchase(tx, buyer.userId, order.lines);
      if (
        typeof quote === "string" ||
        quote.lines.some((line, i) => line.price !== order.lines[i].price)
      ) {
        transition(tx, buyer, order, now, "rejected");
        return typeof quote === "string" ? quote : "changed";
      }
      const debit = tx
        .update(users)
        .set({ gold: sql`${users.gold} - ${order.total}` })
        .where(and(eq(users.id, buyer.userId), gte(users.gold, order.total)))
        .run();
      if (debit.changes !== 1) throw new Error("Purchase debit was not saved");
      for (const { itemId, quantity } of order.lines) {
        if (!grantInventoryItem(tx, buyer.userId, itemId, quantity))
          throw new Error("Purchased inventory stack could not be updated");
      }
      transition(tx, buyer, order, now, "completed");
      return "success";
    },
    { behavior: "immediate" },
  );
}
