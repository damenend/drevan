import { db } from "../../db";
import {
  type Buyer,
  type BulkSale,
  pendingOrders,
  readOrder,
  reviewForm,
  readForm,
  startReview,
  saveReview,
  transition,
} from "./orders";
import { quoteBulkSale, applyBulkSale } from "./emporium";
import { isSaleCategory, type SaleCategory } from "../inventory/item-rules";

const scope = (category: SaleCategory) => "bulk-sale:" + category;
export function bulkSaleForm(buyer: Buyer, category: SaleCategory) {
  return reviewForm(buyer, scope(category));
}

export function getBulkSale(buyer: Buyer, id: string) {
  const order = readOrder(db, buyer, id, Date.now(), "bulk-sale");
  return order?.operation === "bulk-sale" ? order : undefined;
}

export function pendingSales(buyer: Buyer) {
  return pendingOrders(buyer, "bulk-sale").filter(
    (order): order is BulkSale => order.operation === "bulk-sale",
  );
}

export function reviewBulkSale(
  buyer: Buyer,
  category: SaleCategory,
  token: string,
  database = db,
) {
  if (!isSaleCategory(category)) return "invalid";
  const request = readForm(buyer, token, scope(category));
  if (!request) return "invalid";
  return database.transaction(
    (tx) => {
      const now = Date.now();
      const existing = startReview(tx, buyer, request, "bulk-sale", now);
      if (typeof existing === "string") return existing;
      if (existing)
        return existing.operation === "bulk-sale" &&
          existing.category === category
          ? existing
          : "invalid";
      const current = quoteBulkSale(tx, buyer.userId, category);
      if (typeof current === "string") return current;
      const saved = saveReview(
        tx,
        buyer,
        request.id,
        now,
        "bulk-sale",
        current.quote,
      );
      return saved?.operation === "bulk-sale" ? saved : "large";
    },
    { behavior: "immediate" },
  );
}

/** Resolve a completed order before reading live stock. Only a business
 * refusal is terminal. A thrown write failure rolls back the entire attempt. */
export function finishBulkSale(
  buyer: Buyer,
  id: string,
  category: SaleCategory,
  action: "confirm" | "cancel",
  database = db,
) {
  return database.transaction(
    (tx) => {
      const now = Date.now();
      const order = readOrder(tx, buyer, id, now, "bulk-sale");
      if (order?.operation !== "bulk-sale" || order.category !== category)
        return "invalid";
      if (order.status === "completed") return "success";
      if (order.status !== "pending") return "invalid";
      if (action === "cancel") {
        transition(tx, buyer, order, now, "cancelled");
        return "cancelled";
      }
      const result = applyBulkSale(tx, buyer.userId, order);
      if (result !== "sold") {
        transition(tx, buyer, order, now, "rejected");
        return result === "overflow" || result === "empty" ? result : "changed";
      }
      transition(tx, buyer, order, now, "completed");
      return "success";
    },
    { behavior: "immediate" },
  );
}
