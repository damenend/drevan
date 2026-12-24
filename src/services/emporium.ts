import { and, asc, eq, gt, gte, inArray, ne, sql } from "drizzle-orm";
import { db } from "../db";
import { inventory, items, users } from "../db/schema";
import {
  equipmentOwnerFields,
  getStackAvailability,
  type EquipmentOwner,
} from "./equipment";
import {
  isBuybackType,
  isEmporiumBuybackItem,
  matchesItemCategory,
  type SaleCategory,
} from "./item-rules";
import { isPermanentInventoryItem } from "./inventory";

export type ItemSelection = { itemId: number; quantity: number };

type Seller = EquipmentOwner & { id: number; gold: number };

const purchaseStock = and(gte(items.price, 0), ne(items.type, "material"));

const itemDetails = {
  id: items.id,
  name: items.name,
  type: items.type,
  fishingKey: items.fishingKey,
  image: items.image,
  rarity: items.rarity,
  requiredClass: items.requiredClass,
  description: items.description,
  effect: items.effect,
  effectValue: items.effectValue,
  equipmentModifiers: items.equipmentModifiers,
  level: items.level,
};

function getBuybackItems(
  database: Pick<typeof db, "select">,
  player: Seller,
  selectedIds?: number[],
  onUnsafe?: (type: string) => void,
) {
  return database
    .select({
      stackId: inventory.id,
      ...itemDetails,
      sellPrice: items.sellPrice,
      quantity: inventory.quantity,
      protected: inventory.protected,
    })
    .from(inventory)
    .innerJoin(items, eq(items.id, inventory.itemId))
    .where(
      and(
        eq(inventory.userId, player.id),
        gt(inventory.quantity, 0),
        selectedIds && inArray(inventory.itemId, selectedIds),
      ),
    )
    .orderBy(asc(items.name), asc(items.id))
    .all()
    .flatMap((item) => {
      const { sellPrice } = item;
      if (sellPrice === null) return [];
      if (
        !Number.isSafeInteger(item.quantity) ||
        !Number.isSafeInteger(sellPrice)
      ) {
        if (!item.protected && isBuybackType(item.type)) onUnsafe?.(item.type);
        return [];
      }
      if (!isEmporiumBuybackItem(item)) return [];
      const { available, equippedSlot } = getStackAvailability(player, item);
      return [
        {
          ...item,
          sellPrice,
          available: item.protected ? 0 : available,
          equippedSlot,
        },
      ];
    });
}

function getGoldAfterSale(gold: number, payout: number) {
  const total = gold + payout;
  return Number.isSafeInteger(gold) &&
    gold >= 0 &&
    Number.isSafeInteger(payout) &&
    Number.isSafeInteger(total)
    ? total
    : null;
}

function validSelection(selection: readonly ItemSelection[]) {
  return (
    new Set(selection.map(({ itemId }) => itemId)).size === selection.length &&
    selection.every(
      ({ itemId, quantity }) =>
        Number.isSafeInteger(itemId) &&
        itemId > 0 &&
        Number.isSafeInteger(quantity) &&
        quantity > 0,
    )
  );
}

/** Lists purchase stock by required level, then price and catalog ID. */
export function getEmporiumPurchaseItems(userId: number, database = db) {
  return database
    .select({
      ...itemDetails,
      price: items.price,
      owned: inventory.quantity,
    })
    .from(items)
    .leftJoin(
      inventory,
      and(eq(inventory.itemId, items.id), eq(inventory.userId, userId)),
    )
    .where(purchaseStock)
    .orderBy(
      asc(sql`case when ${items.fishingKey} is null then 0 else 1 end`),
      asc(items.level),
      asc(items.price),
      asc(items.id),
    )
    .all()
    .flatMap(({ price, owned, ...item }) => {
      const permanent = isPermanentInventoryItem(item.type);
      return price === null
        ? []
        : [
            {
              ...item,
              price,
              alreadyOwned: permanent && (owned ?? 0) > 0,
              purchaseLimit: permanent ? 1 : Number.MAX_SAFE_INTEGER,
            },
          ];
    });
}

/** Lists owned buyback stock and previews a sale of all eligible spare copies. */
export function getEmporiumSalePreview(
  player: Seller,
  category: SaleCategory,
  database: Pick<typeof db, "select"> = db,
) {
  let unsafe = false;
  const stacks = getBuybackItems(database, player, undefined, (type) => {
    if (matchesItemCategory(type, category)) unsafe = true;
  });
  const sellableItems = stacks.filter(({ available }) => available > 0);
  const scopedItems = sellableItems.filter(({ type }) =>
    matchesItemCategory(type, category),
  );
  const sellAllTotal = scopedItems.reduce(
    (total, item) => total + item.available * item.sellPrice,
    0,
  );
  return {
    sellableItems,
    scopedItems,
    unsafe,
    protectedItemIds: stacks
      .filter((item) => item.protected)
      .map((item) => item.id),
    hasSellableCopies: scopedItems.length > 0,
    sellAllTotal,
    sellAllExceedsGoldLimit:
      unsafe || getGoldAfterSale(player.gold, sellAllTotal) === null,
  };
}

/** Both review and confirmation read stock under the caller's write lock. */
export function pricePurchase(
  tx: Pick<typeof db, "select">,
  userId: number,
  selection: readonly ItemSelection[],
) {
  if (!selection.length || selection.length > 256 || !validSelection(selection))
    return "invalid";
  const catalog = tx
    .select({
      id: items.id,
      name: items.name,
      price: items.price,
      owned: inventory.quantity,
      type: items.type,
    })
    .from(items)
    .leftJoin(
      inventory,
      and(eq(inventory.itemId, items.id), eq(inventory.userId, userId)),
    )
    .where(
      and(
        purchaseStock,
        inArray(
          items.id,
          selection.map((line) => line.itemId),
        ),
      ),
    )
    .all();
  const byId = new Map(catalog.map((item) => [item.id, item]));
  let total = 0;
  const lines = [];
  for (const { itemId, quantity } of selection) {
    const item = byId.get(itemId);
    if (
      !item ||
      item.price === null ||
      !Number.isSafeInteger(item.price) ||
      item.price < 0 ||
      !Number.isSafeInteger(item.owned ?? 0) ||
      (item.owned ?? 0) < 0 ||
      !Number.isSafeInteger((item.owned ?? 0) + quantity)
    )
      return "invalid";
    if (isPermanentInventoryItem(item.type)) {
      if ((item.owned ?? 0) > 0) return "owned";
      if (quantity !== 1) return "invalid";
    }
    total += item.price * quantity;
    lines.push({ itemId, quantity, name: item.name, price: item.price });
  }
  if (!Number.isSafeInteger(total)) return "invalid";
  const gold = tx
    .select({ gold: users.gold })
    .from(users)
    .where(eq(users.id, userId))
    .get()?.gold;
  if (gold === undefined || !Number.isSafeInteger(gold) || gold < total)
    return "gold";
  return { version: 1, lines, total };
}

type SaleTransaction = Pick<typeof db, "select" | "delete" | "update">;
function seller(tx: SaleTransaction, userId: number) {
  return tx
    .select({ id: users.id, gold: users.gold, ...equipmentOwnerFields })
    .from(users)
    .where(eq(users.id, userId))
    .get();
}

export type BulkQuote = {
  version: 1;
  category: SaleCategory;
  total: number;
  lines: (ItemSelection & { stackId: number; name: string; price: number })[];
};

/** Rebuild the entire category under the order lock, even on page two.
 * Names are historical display text. Only row identity, units and price bind. */
export function quoteBulkSale(
  tx: SaleTransaction,
  userId: number,
  category: SaleCategory,
) {
  const player = seller(tx, userId);
  if (!player) return "invalid" as const;
  const preview = getEmporiumSalePreview(player, category, tx);
  if (preview.unsafe) return "invalid" as const;
  if (!preview.hasSellableCopies) return "empty" as const;
  if (preview.scopedItems.length > 256) return "large" as const;
  if (preview.sellAllExceedsGoldLimit) return "overflow" as const;
  const lines = preview.scopedItems
    .map(({ id, stackId, name, sellPrice, available }) => ({
      itemId: id,
      stackId,
      name,
      price: sellPrice,
      quantity: available,
    }))
    .sort((a, b) => a.itemId - b.itemId);
  const quote: BulkQuote = {
    version: 1,
    category,
    total: preview.sellAllTotal,
    lines,
  };
  return { quote, player, stacks: preview.scopedItems };
}

export function applyBulkSale(
  tx: SaleTransaction,
  userId: number,
  order: BulkQuote,
) {
  const current = quoteBulkSale(tx, userId, order.category);
  if (typeof current === "string") return current;
  const { quote, player, stacks } = current;
  if (
    quote.lines.length !== order.lines.length ||
    quote.lines.some((line, i) => {
      const saved = order.lines[i];
      return (
        line.itemId !== saved.itemId ||
        line.stackId !== saved.stackId ||
        line.quantity !== saved.quantity ||
        line.price !== saved.price
      );
    })
  )
    return "changed";
  return writeSale(tx, player, stacks, quote.lines);
}

/** Manual sales remain one-step. A category cannot enter this path. */
export function sellEmporiumItems(
  userId: number,
  selection: readonly ItemSelection[],
  database = db,
) {
  if (!Array.isArray(selection) || !validSelection(selection))
    return "unavailable";
  return database.transaction(
    (tx) => {
      const player = seller(tx, userId);
      if (!player) return "unavailable";
      return writeSale(
        tx,
        player,
        getBuybackItems(
          tx,
          player,
          selection.map((line) => line.itemId),
        ),
        selection,
      );
    },
    { behavior: "immediate" },
  );
}

function writeSale(
  tx: SaleTransaction,
  player: Seller,
  stacks: ReturnType<typeof getBuybackItems>,
  selectedItems: readonly ItemSelection[],
) {
  const playerFilter = eq(users.id, player.id);
  const stacksByItemId = new Map(stacks.map((stack) => [stack.id, stack]));
  if (selectedItems.length === 0) {
    return "empty";
  }

  let totalPayout = 0;
  const remainingStacks: { id: number; quantity: number }[] = [];
  for (const { itemId, quantity } of selectedItems) {
    const stack = stacksByItemId.get(itemId);

    if (stack?.protected) return "protected";

    if (!stack || stack.quantity < quantity) {
      return "unavailable";
    }

    if (quantity > stack.available) {
      return "equipped";
    }

    totalPayout += stack.sellPrice * quantity;
    remainingStacks.push({
      id: stack.stackId,
      quantity: stack.quantity - quantity,
    });
  }

  const gold = getGoldAfterSale(player.gold, totalPayout);
  if (gold === null) {
    return "overflow";
  }

  for (const stack of remainingStacks) {
    const stackFilter = eq(inventory.id, stack.id);
    const saved =
      stack.quantity === 0
        ? tx.delete(inventory).where(stackFilter).run()
        : tx
            .update(inventory)
            .set({ quantity: stack.quantity })
            .where(stackFilter)
            .run();
    if (saved.changes !== 1)
      throw new Error("Sold inventory stack could not be updated");
  }

  if (tx.update(users).set({ gold }).where(playerFilter).run().changes !== 1) {
    throw new Error("Sale proceeds could not be credited");
  }
  return "sold";
}
