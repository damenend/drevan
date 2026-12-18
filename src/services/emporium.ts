import {
  and,
  asc,
  eq,
  gt,
  gte,
  inArray,
  isNull,
  ne,
  notInArray,
  or,
  sql,
} from "drizzle-orm";
import { db } from "../db";
import {
  fishingGearTypes,
  starterHookKey,
  starterRodKey,
} from "../db/fishing-v2-catalog";
import { inventory, items, users } from "../db/schema";
import {
  equipmentOwnerFields,
  equipmentSlots,
  getStackAvailability,
  getFishingEquipmentSelection,
  type EquipmentOwner,
} from "./equipment";
import { grantInventoryItem } from "./inventory";

export type ItemSelection = { itemId: number; quantity: number };

type Seller = EquipmentOwner & { id: number; gold: number };

const purchaseStock = and(gte(items.price, 0), ne(items.type, "material"));
const buybackStock = and(
  gt(items.sellPrice, 0),
  or(
    isNull(items.fishingKey),
    notInArray(items.fishingKey, [starterRodKey, starterHookKey]),
  ),
  inArray(items.type, [
    ...Object.keys(equipmentSlots),
    ...fishingGearTypes,
    "fish",
    "material",
  ]),
);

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
  level: items.level,
};

function getBuybackItems(
  database: Pick<typeof db, "select">,
  player: Seller,
  selectedIds?: number[],
) {
  const fishing = getFishingEquipmentSelection(database, player.id);
  return database
    .select({
      stackId: inventory.id,
      ...itemDetails,
      sellPrice: items.sellPrice,
      quantity: inventory.quantity,
    })
    .from(inventory)
    .innerJoin(items, eq(items.id, inventory.itemId))
    .where(
      and(
        eq(inventory.userId, player.id),
        gt(inventory.quantity, 0),
        buybackStock,
        selectedIds && inArray(inventory.itemId, selectedIds),
      ),
    )
    .orderBy(asc(items.name), asc(items.id))
    .all()
    .map((item) => ({
      ...item,
      ...getStackAvailability(player, item, fishing),
    }));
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
export function getEmporiumPurchaseItems(database = db) {
  return database
    .select({
      ...itemDetails,
      price: items.price,
    })
    .from(items)
    .where(purchaseStock)
    .orderBy(
      asc(sql`case when ${items.fishingKey} is null then 0 else 1 end`),
      asc(items.level),
      asc(items.price),
      asc(items.id),
    )
    .all()
    .flatMap(({ price, ...item }) =>
      price === null ? [] : [{ ...item, price }],
    );
}

/** Lists owned buyback stock and previews a sale of all eligible spare copies. */
export function getEmporiumSalePreview(player: Seller, database = db) {
  const sellableItems = getBuybackItems(database, player).flatMap(
    ({ sellPrice, ...item }) =>
      sellPrice === null ? [] : [{ ...item, sellPrice }],
  );
  const sellAllTotal = sellableItems.reduce(
    (total, item) => total + item.available * item.sellPrice,
    0,
  );
  return {
    sellableItems,
    hasSellableCopies: sellableItems.some((item) => item.available > 0),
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
 * require distinct item IDs and positive safe-integer quantities. An "all"
 * sale uses every spare copy eligible for buyback at the time of the transaction.
 */
export function sellEmporiumItems(
  userId: number,
  selection: readonly ItemSelection[] | "all",
  database = db,
) {
  if (selection !== "all" && !validSelection(selection)) return "unavailable";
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
        selection === "all" ? undefined : selection.map(({ itemId }) => itemId),
      );
      const stacksByItemId = new Map(stacks.map((stack) => [stack.id, stack]));

      const selectedItems =
        selection === "all"
          ? stacks
              .filter(({ available }) => available > 0)
              .map(({ id, available }) => ({ itemId: id, quantity: available }))
          : selection;

      if (selectedItems.length === 0) {
        return "empty";
      }

      let totalPayout = 0;
      const remainingStacks: { id: number; quantity: number }[] = [];
      for (const { itemId, quantity } of selectedItems) {
        const stack = stacksByItemId.get(itemId);

        if (
          !stack ||
          stack.sellPrice === null ||
          !Number.isSafeInteger(stack.sellPrice) ||
          !Number.isSafeInteger(stack.quantity) ||
          stack.quantity < quantity
        ) {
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
