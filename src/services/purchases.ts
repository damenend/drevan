import { createHash, createHmac, randomBytes } from "node:crypto";
import { and, desc, eq, gt, gte, lte, sql } from "drizzle-orm";
import { getSessionSecret } from "../config/runtime";
import { db } from "../db";
import { commerceOrders as orders, users } from "../db/schema";
import { pricePurchase, type ItemSelection } from "./emporium";
import { grantInventoryItem } from "./inventory";

const reviewWindow = 30 * 60_000;
const retention = 7 * 24 * 60 * 60_000;
type Row = typeof orders.$inferSelect;
type Snapshot = Exclude<ReturnType<typeof pricePurchase>, string>;
type Reader = Pick<typeof db, "select">;
type Writer = Pick<typeof db, "select" | "update" | "delete">;
export type Buyer = { userId: number; signIn: string };
export type Purchase = Snapshot & Pick<Row, "id" | "completedAt" | "status">;

export function purchaseBuyer(userId: number, sessionId: string): Buyer {
  return {
    userId,
    signIn: createHash("sha256").update(sessionId).digest("hex"),
  };
}

function signature(buyer: Buyer, value: string) {
  return createHmac("sha256", getSessionSecret())
    .update(`purchase:${buyer.userId}:${buyer.signIn}:${value}`)
    .digest("hex");
}

/** Reopening a saved editor always addresses the same replacement. */
export function replacementId(buyer: Buyer, source: string) {
  return signature(buyer, "edit:" + source).slice(0, 32);
}

/** A form can start a review only while its signed issue time is fresh.
 * Even the earliest cleanup happens after that window, so an old POST
 * cannot recreate a purged order. Existing orders keep their own deadlines.
 */
export function purchaseForm(buyer: Buyer, source?: string) {
  const id = source
    ? replacementId(buyer, source)
    : randomBytes(16).toString("hex");
  const value = id + "." + Date.now();
  return value + "." + signature(buyer, value);
}

function validSnapshot(value: unknown): value is Snapshot {
  if (
    !value ||
    typeof value !== "object" ||
    !("version" in value) ||
    value.version !== 1 ||
    !("lines" in value) ||
    !Array.isArray(value.lines) ||
    !value.lines.length ||
    value.lines.length > 256 ||
    !("total" in value) ||
    !Number.isSafeInteger(value.total) ||
    Object.keys(value).length !== 3
  )
    return false;
  let previous = 0;
  let total = 0;
  let units = 0;
  for (const line of value.lines) {
    if (
      !line ||
      typeof line !== "object" ||
      Object.keys(line).length !== 4 ||
      !Number.isSafeInteger(line.itemId) ||
      line.itemId <= previous ||
      !Number.isSafeInteger(line.quantity) ||
      line.quantity <= 0 ||
      !Number.isSafeInteger(line.price) ||
      line.price < 0 ||
      typeof line.name !== "string" ||
      !line.name.trim() ||
      line.name.length > 256
    )
      return false;
    previous = line.itemId;
    total += line.quantity * line.price;
    units += line.quantity;
  }
  return Number.isSafeInteger(units) && total === value.total;
}

function decode(row: Row): Purchase | undefined {
  const { id, status, completedAt, reviewedAt, expiresAt, snapshot } = row;
  if (
    row.isolated ||
    row.operation !== "buy" ||
    !/^[a-f0-9]{32}$/.test(id) ||
    !/^[a-f0-9]{64}$/.test(row.signIn) ||
    !Number.isSafeInteger(reviewedAt) ||
    reviewedAt < 0 ||
    !Number.isSafeInteger(expiresAt) ||
    expiresAt > 8640000000000000 ||
    (status === "completed"
      ? completedAt === null ||
        !Number.isSafeInteger(completedAt) ||
        completedAt < reviewedAt ||
        completedAt >= reviewedAt + reviewWindow ||
        expiresAt !== completedAt + retention
      : !["pending", "cancelled", "rejected"].includes(status) ||
        completedAt !== null ||
        expiresAt !== reviewedAt + reviewWindow) ||
    typeof snapshot !== "string" ||
    Buffer.byteLength(snapshot) > 65536
  )
    return;
  try {
    const data: unknown = JSON.parse(snapshot);
    if (validSnapshot(data)) return { ...data, id, status, completedAt };
  } catch {
    return;
  }
}

function owned(userId: number) {
  return and(eq(orders.userId, userId), eq(orders.operation, "buy"));
}

function read(tx: Reader, buyer: Buyer, id: string, now: number) {
  const row = tx
    .select()
    .from(orders)
    .where(and(owned(buyer.userId), eq(orders.id, id)))
    .get();
  if (
    !row ||
    row.expiresAt <= now ||
    (row.status !== "completed" && row.signIn !== buyer.signIn)
  )
    return;
  return decode(row);
}

export function getPurchase(buyer: Buyer, id: string) {
  return read(db, buyer, id, Date.now());
}

export function recentPurchases(userId: number, page: number) {
  return db
    .select()
    .from(orders)
    .where(
      and(
        owned(userId),
        eq(orders.status, "completed"),
        gt(orders.expiresAt, Date.now()),
      ),
    )
    .orderBy(desc(orders.completedAt), desc(orders.id))
    .limit(11)
    .offset((page - 1) * 10)
    .all()
    .map(decode);
}

// Quarantine unreadable rows so they can't monopolize every cleanup batch.
function cleanup(tx: Writer, now: number) {
  for (const row of tx
    .select()
    .from(orders)
    .where(
      and(
        eq(orders.operation, "buy"),
        eq(orders.isolated, false),
        lte(orders.expiresAt, now),
      ),
    )
    .orderBy(orders.expiresAt)
    .limit(16)
    .all()) {
    const match = eq(orders.id, row.id);
    if (decode(row)) tx.delete(orders).where(match).run();
    else tx.update(orders).set({ isolated: true }).where(match).run();
  }
}

export function readPurchaseForm(buyer: Buyer, token: string) {
  if (!/^[a-f0-9]{32}\.\d{1,16}\.[a-f0-9]{64}$/.test(token)) return;
  const [id, issued, mac] = token.split(".");
  if (signature(buyer, id + "." + issued) === mac)
    return { id, issued: Number(issued) };
}

export function pendingPurchases(buyer: Buyer) {
  return db
    .select()
    .from(orders)
    .where(
      and(
        owned(buyer.userId),
        eq(orders.signIn, buyer.signIn),
        eq(orders.status, "pending"),
        gt(orders.expiresAt, Date.now()),
      ),
    )
    .orderBy(desc(orders.reviewedAt))
    .limit(5)
    .all()
    .flatMap((row) => decode(row) ?? []);
}

export function reviewPurchase(
  buyer: Buyer,
  token: string,
  items: readonly ItemSelection[],
  database = db,
) {
  const request = readPurchaseForm(buyer, token);
  if (!request || items.length > 256) return "invalid";
  const { id, issued } = request;
  const selection = [...items].sort((a, b) => a.itemId - b.itemId);
  return database.transaction(
    (tx) => {
      const now = Date.now();
      cleanup(tx, now);
      const existing = read(tx, buyer, id, now);
      if (existing) {
        if (
          (existing.status !== "pending" && existing.status !== "completed") ||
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
      if (
        issued > now ||
        tx.select({ id: orders.id }).from(orders).where(eq(orders.id, id)).get()
      )
        return "invalid";
      if (now - issued >= reviewWindow) return "expired";
      const quote = pricePurchase(tx, buyer.userId, selection);
      if (typeof quote === "string") return quote;
      const snapshot = JSON.stringify(quote);
      if (!validSnapshot(quote) || Buffer.byteLength(snapshot) > 65536)
        return "invalid";
      const row = tx
        .insert(orders)
        .values({
          ...buyer,
          id,
          operation: "buy",
          status: "pending",
          reviewedAt: now,
          expiresAt: now + reviewWindow,
          snapshot,
        })
        .returning()
        .get();
      if (!row) throw new Error("Purchase review was not saved");
      return decode(row) ?? "invalid";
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
      const order = read(tx, buyer, id, now);
      if (!order) return "unavailable";
      if (order.status === "completed") return "success";
      if (order.status !== "pending") return "unavailable";
      function transition(status: "completed" | "cancelled" | "rejected") {
        const result = tx
          .update(orders)
          .set(
            status === "completed"
              ? { status, completedAt: now, expiresAt: now + retention }
              : { status },
          )
          .where(
            and(
              owned(buyer.userId),
              eq(orders.id, id),
              eq(orders.status, "pending"),
              eq(orders.signIn, buyer.signIn),
              gt(orders.expiresAt, now),
            ),
          )
          .run();
        if (result.changes !== 1)
          throw new Error("Purchase status was not saved");
      }
      if (action !== "confirm") {
        transition("cancelled");
        return action;
      }
      const quote = pricePurchase(tx, buyer.userId, order.lines);
      if (
        typeof quote === "string" ||
        quote.lines.some((line, i) => line.price !== order.lines[i].price)
      ) {
        transition("rejected");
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
      transition("completed");
      return "success";
    },
    { behavior: "immediate" },
  );
}
