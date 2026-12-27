import { createHash, createHmac, randomBytes } from "node:crypto";
import { and, desc, eq, gt, lte } from "drizzle-orm";
import { getSessionSecret } from "../../config/runtime";
import { db } from "../../db";
import { commerceOrders as orders } from "../../db/schema";
import type { pricePurchase, BulkQuote, ManualQuote } from "./emporium";
import { isSaleCategory } from "../inventory/item-rules";

const reviewWindow = 30 * 60_000;
const retention = 7 * 24 * 60 * 60_000;
type Row = typeof orders.$inferSelect;
type Snapshot = Exclude<ReturnType<typeof pricePurchase>, string>;
type Reader = Pick<typeof db, "select">;
type Writer = Pick<typeof db, "select" | "update" | "delete" | "insert">;
export type Buyer = { userId: number; signIn: string };
type Identity = Pick<Row, "id" | "completedAt" | "status">;
export type Purchase = Snapshot & Identity & { operation: "buy" };
export type BulkSale = BulkQuote & Identity & { operation: "bulk-sale" };
export type ManualSale = ManualQuote & Identity & { operation: "manual-sale" };
export type Order = Purchase | BulkSale | ManualSale;

export function purchaseBuyer(userId: number, sessionId: string): Buyer {
  return {
    userId,
    signIn: createHash("sha256").update(sessionId).digest("hex"),
  };
}

function signature(buyer: Buyer, value: string, scope = "purchase") {
  return createHmac("sha256", getSessionSecret())
    .update(`${scope}:${buyer.userId}:${buyer.signIn}:${value}`)
    .digest("hex");
}

/** A form can start a review only while its signed issue time is fresh.
 * Even the earliest cleanup happens after that window, so an old POST
 * cannot recreate a purged order. Existing orders keep their own deadlines.
 */
export function reviewForm(
  buyer: Buyer,
  scope: string,
  id = randomBytes(16).toString("hex"),
) {
  const value = id + "." + Date.now();
  return value + "." + signature(buyer, value, scope);
}

type Quotes = {
  buy: Snapshot;
  "bulk-sale": BulkQuote;
  "manual-sale": ManualQuote;
};
function validSnapshot<K extends keyof Quotes>(
  value: unknown,
  operation: K,
): value is Quotes[K] {
  const bulk = operation === "bulk-sale";
  const sale = operation !== "buy";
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
    Object.keys(value).length !== (bulk ? 4 : 3) ||
    (bulk && (!("category" in value) || !isSaleCategory(value.category)))
  )
    return false;
  const stacks = new Set<number>();
  let previous = 0;
  let total = 0;
  let units = 0;
  for (const line of value.lines) {
    if (
      !line ||
      typeof line !== "object" ||
      Object.keys(line).length !== (sale ? 5 : 4) ||
      (sale &&
        (!Number.isSafeInteger(line.stackId) ||
          line.stackId <= 0 ||
          stacks.has(line.stackId) ||
          line.price <= 0)) ||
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
    if (sale) stacks.add(line.stackId);
    previous = line.itemId;
    total += line.quantity * line.price;
    units += line.quantity;
  }
  return Number.isSafeInteger(units) && total === value.total;
}

function decode(row: Row): Order | undefined {
  const { id, status, completedAt, reviewedAt, expiresAt, snapshot } = row;
  if (
    row.isolated ||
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
    const identity = { id, status, completedAt };
    const { operation } = row;
    if (operation === "buy" && validSnapshot(data, operation))
      return { ...data, ...identity, operation };
    if (operation === "bulk-sale" && validSnapshot(data, operation))
      return { ...data, ...identity, operation };
    if (operation === "manual-sale" && validSnapshot(data, operation))
      return { ...data, ...identity, operation };
  } catch {
    return;
  }
}

function owned(userId: number, operation: Order["operation"]) {
  return and(eq(orders.userId, userId), eq(orders.operation, operation));
}

export function readOrder(
  tx: Reader,
  buyer: Buyer,
  id: string,
  now: number,
  operation: Order["operation"],
) {
  const row = tx
    .select()
    .from(orders)
    .where(and(owned(buyer.userId, operation), eq(orders.id, id)))
    .get();
  if (
    !row ||
    row.expiresAt <= now ||
    (row.status !== "completed" && row.signIn !== buyer.signIn)
  )
    return;
  return decode(row);
}

export function recentTransactions(userId: number, page: number) {
  return db
    .select()
    .from(orders)
    .where(
      and(
        eq(orders.userId, userId),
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
    .where(and(eq(orders.isolated, false), lte(orders.expiresAt, now)))
    .orderBy(orders.expiresAt)
    .limit(16)
    .all()) {
    const match = eq(orders.id, row.id);
    if (decode(row)) tx.delete(orders).where(match).run();
    else tx.update(orders).set({ isolated: true }).where(match).run();
  }
}

export function readForm(buyer: Buyer, token: string, scope: string) {
  if (!/^[a-f0-9]{32}\.\d{1,16}\.[a-f0-9]{64}$/.test(token)) return;
  const [id, issued, mac] = token.split(".");
  if (signature(buyer, id + "." + issued, scope) === mac)
    return { id, issued: Number(issued) };
}

export function pendingOrders(buyer: Buyer, operation: Order["operation"]) {
  return db
    .select()
    .from(orders)
    .where(
      and(
        owned(buyer.userId, operation),
        eq(orders.signIn, buyer.signIn),
        eq(orders.status, "pending"),
        gt(orders.expiresAt, Date.now()),
      ),
    )
    .orderBy(desc(orders.reviewedAt), desc(orders.id))
    .limit(operation === "buy" ? 5 : -1)
    .all()
    .flatMap((row) => decode(row) ?? []);
}

/** Reopening a saved editor always addresses the same replacement. */
export function replacementId(buyer: Buyer, source: string) {
  return signature(buyer, "edit:" + source).slice(0, 32);
}

export function saleReplacementId(buyer: Buyer, source: string) {
  return signature(buyer, "edit:" + source, "manual-sale").slice(0, 32);
}

/** Resolve duplicates before checking the initiation deadline. A retained
 * unreadable or terminal row must never be overwritten by the same request. */
export function startReview(
  tx: Writer,
  buyer: Buyer,
  request: { id: string; issued: number },
  operation: Order["operation"],
  now: number,
) {
  const { id, issued } = request;
  cleanup(tx, now);
  const existing = readOrder(tx, buyer, id, now, operation);
  if (existing)
    return existing.status === "completed" || existing.status === "pending"
      ? existing
      : "invalid";
  if (
    issued > now ||
    tx.select({ id: orders.id }).from(orders).where(eq(orders.id, id)).get()
  )
    return "invalid";
  if (now - issued >= reviewWindow) return "expired";
}

export function saveReview(
  tx: Writer,
  buyer: Buyer,
  id: string,
  now: number,
  ...[operation, quote]:
    ["buy", Snapshot] | ["bulk-sale", BulkQuote] | ["manual-sale", ManualQuote]
) {
  const snapshot = JSON.stringify(quote);
  if (!validSnapshot(quote, operation) || Buffer.byteLength(snapshot) > 65536)
    return;
  const row = tx
    .insert(orders)
    .values({
      ...buyer,
      id,
      operation,
      status: "pending",
      reviewedAt: now,
      expiresAt: now + reviewWindow,
      snapshot,
    })
    .returning()
    .get();
  if (!row) throw new Error("Review was not saved");
  const saved = decode(row);
  if (!saved) throw new Error("Review could not be read");
  return saved;
}

export function transition(
  tx: Writer,
  buyer: Buyer,
  order: Order,
  now: number,
  status: "completed" | "cancelled" | "rejected",
) {
  const { id, operation } = order;
  const result = tx
    .update(orders)
    .set(
      status === "completed"
        ? { status, completedAt: now, expiresAt: now + retention }
        : { status },
    )
    .where(
      and(
        owned(buyer.userId, operation),
        eq(orders.id, id),
        eq(orders.status, "pending"),
        eq(orders.signIn, buyer.signIn),
        gt(orders.expiresAt, now),
      ),
    )
    .run();
  if (result.changes !== 1) throw new Error("Order status was not saved");
}
