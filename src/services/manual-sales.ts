import { db } from "../db";
import {
  type Buyer,
  type ManualSale,
  pendingOrders,
  readOrder,
  reviewForm,
  readForm,
  startReview,
  saveReview,
  transition,
  saleReplacementId,
} from "./commerce-orders";
import {
  prepareManualSale,
  applyManualSale,
  type ItemSelection,
} from "./emporium";

const operation = "manual-sale";

export function manualSaleForm(buyer: Buyer, source?: string) {
  return reviewForm(
    buyer,
    operation,
    source ? saleReplacementId(buyer, source) : undefined,
  );
}

export function getManualSale(buyer: Buyer, id: string) {
  const order = readOrder(db, buyer, id, Date.now(), operation);
  return order?.operation === operation ? order : undefined;
}

export function pendingManualSales(buyer: Buyer) {
  return pendingOrders(buyer, operation).filter(
    (order): order is ManualSale => order.operation === operation,
  );
}

/** A repeated request resolves the saved quantities before checking stock.
 * Only a new request can review a different selection. */
export function reviewManualSale(
  buyer: Buyer,
  token: string,
  items: readonly ItemSelection[],
  database = db,
) {
  const request = readForm(buyer, token, operation);
  if (!request || !Array.isArray(items) || !items.length) return "invalid";
  if (items.length > 256) return "large";
  const selection = [...items].sort((a, b) => a.itemId - b.itemId);
  return database.transaction(
    (tx) => {
      const now = Date.now();
      const existing = startReview(tx, buyer, request, operation, now);
      if (typeof existing === "string") return existing;
      if (existing) {
        if (
          existing.operation !== operation ||
          existing.lines.length !== selection.length ||
          existing.lines.some(
            (line, i) =>
              line.itemId !== selection[i].itemId ||
              line.quantity !== selection[i].quantity,
          )
        )
          return "invalid";
        return existing;
      }
      const sale = prepareManualSale(tx, buyer.userId, selection);
      if (typeof sale === "string") return sale;
      const saved = saveReview(
        tx,
        buyer,
        request.id,
        now,
        operation,
        sale.quote,
      );
      return saved?.operation === operation ? saved : "large";
    },
    { behavior: "immediate" },
  );
}

export function finishManualSale(
  buyer: Buyer,
  id: string,
  action: "confirm" | "cancel" | "edit",
  database = db,
) {
  return database.transaction(
    (tx) => {
      const now = Date.now();
      const order = readOrder(tx, buyer, id, now, operation);
      if (order?.operation !== operation) return "invalid";
      if (order.status === "completed") return "success";
      if (order.status !== "pending") return "invalid";
      if (action !== "confirm") {
        transition(tx, buyer, order, now, "cancelled");
        return action;
      }
      const result = applyManualSale(tx, buyer.userId, order);
      if (result !== "sold") {
        transition(tx, buyer, order, now, "rejected");
        return result;
      }
      transition(tx, buyer, order, now, "completed");
      return "success";
    },
    { behavior: "immediate" },
  );
}
