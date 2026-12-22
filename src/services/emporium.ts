import { and, asc, eq, gt, gte, inArray, ne, sql } from "drizzle-orm";
import { db } from "../db";
import { inventory, items, users } from "../db/schema";
import {
  equipmentOwnerFields,
  getStackAvailability,
  type EquipmentOwner,
} from "./equipment";
import {
  inventoryCategories,
  matchesItemCategory,
  type ItemCategory,
} from "../presentation/items";
import {
  grantInventoryItem,
  isEmporiumBuybackItem,
  isPermanentInventoryItem,
} from "./inventory";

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
      if (
        sellPrice === null ||
        !isEmporiumBuybackItem(item) ||
        !Number.isSafeInteger(item.quantity)
      )
        return [];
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
  return Number.isSafeInteger(payout) && Number.isSafeInteger(total)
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
  category: ItemCategory,
  database = db,
) {
  const stacks = getBuybackItems(database, player);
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
    protectedItemIds: stacks
      .filter((item) => item.protected)
      .map((item) => item.id),
    hasSellableCopies: scopedItems.length > 0,
    sellAllTotal,
    sellAllExceedsGoldLimit:
      getGoldAfterSale(player.gold, sellAllTotal) === null,
  };
}

/**
 * Prices the cart and updates gold and inventory together. The selection
 * contains distinct item IDs and positive whole quantities from the form.
 */
export function buyEmporiumItems(
  userId: number,
  selectedItems: readonly ItemSelection[],
  database = db,
) {
  if (!validSelection(selectedItems)) return "invalid";
  return database.transaction(
    (tx) => {
      let totalCost = 0;

      const catalog = tx
        .select({
          id: items.id,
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
              selectedItems.map(({ itemId }) => itemId),
            ),
          ),
        )
        .all();
      const catalogById = new Map(catalog.map((item) => [item.id, item]));

      for (const purchase of selectedItems) {
        const item = catalogById.get(purchase.itemId);

        if (
          !item ||
          item.price === null ||
          !Number.isSafeInteger(item.price) ||
          item.price < 0 ||
          !Number.isSafeInteger((item.owned ?? 0) + purchase.quantity)
        ) {
          return "invalid";
        }

        if (isPermanentInventoryItem(item.type)) {
          if ((item.owned ?? 0) > 0) return "owned";
          if (purchase.quantity !== 1) return "invalid";
        }

        totalCost += item.price * purchase.quantity;
      }

      if (!Number.isSafeInteger(totalCost)) {
        return "invalid";
      }

      const deduction = tx
        .update(users)
        .set({
          gold: sql`${users.gold} - ${totalCost}`,
        })
        .where(and(eq(users.id, userId), gte(users.gold, totalCost)))
        .run();

      if (deduction.changes !== 1) {
        return "gold";
      }

      for (const { itemId, quantity } of selectedItems) {
        if (!grantInventoryItem(tx, userId, itemId, quantity)) {
          throw new Error("Purchased inventory stack could not be updated");
        }
      }

      return "success";
    },
    // Reserve write access before reading prices and quantities.
    { behavior: "immediate" },
  );
}

/**
 * Checks ownership and equipped copies before applying any sale. Credits gold
 * and updates all selected stacks in the same transaction. Manual sales
 * require distinct item IDs and positive safe-integer quantities. A category
 * sale uses every eligible spare copy in that category at transaction time.
 */
export function sellEmporiumItems(
  userId: number,
  selection: readonly ItemSelection[] | ItemCategory,
  database = db,
) {
  if (
    typeof selection === "string"
      ? !Object.hasOwn(inventoryCategories, selection)
      : !validSelection(selection)
  )
    return "unavailable";
  const playerFilter = eq(users.id, userId);
  return database.transaction(
    (tx) => {
      const player = tx
        .select({
          id: users.id,
          gold: users.gold,
          ...equipmentOwnerFields,
        })
        .from(users)
        .where(playerFilter)
        .get();
      if (!player) {
        return "unavailable";
      }

      const stacks = getBuybackItems(
        tx,
        player,
        typeof selection === "string"
          ? undefined
          : selection.map(({ itemId }) => itemId),
      );
      const stacksByItemId = new Map(stacks.map((stack) => [stack.id, stack]));

      const selectedItems =
        typeof selection === "string"
          ? stacks
              .filter(
                ({ available, type }) =>
                  available > 0 && matchesItemCategory(type, selection),
              )
              .map(({ id, available }) => ({ itemId: id, quantity: available }))
          : selection;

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

      if (
        tx.update(users).set({ gold }).where(playerFilter).run().changes !== 1
      ) {
        throw new Error("Sale proceeds could not be credited");
      }
      return "sold";
    },
    // Lock writes before checking inventory, equipment, and gold.
    { behavior: "immediate" },
  );
}
