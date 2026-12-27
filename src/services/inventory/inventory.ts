import {
  readExpedition,
  expeditionFields,
  unsafeExpeditionAction,
  validRuinsStats,
} from "../ruins/state";
import { and, asc, eq, gt, inArray, lte, sql } from "drizzle-orm";
import { db } from "../../db";
import { getFishingGearSlot } from "../../db/fishing-catalog";
import { shovel } from "../../db/ruins-mining-catalog";
import { LESSER_POTION } from "../../db/ruins-loot-catalog";
import { inventory, items, users } from "../../db/schema";
import {
  equipmentPlayerFields,
  getEffectiveLoadout,
  reconcileEquipment,
} from "./equipment";
import {
  equipmentSlots,
  getEquipmentColumn,
  getEquipmentRequirement,
} from "./equipment-rules";
import { isEmporiumBuybackItem } from "./item-rules";
import {
  getAptitudeEffects,
  getPotionCapacity,
} from "../character/aptitude-effects";
import { aptitudeRankFields } from "../character/aptitudes";
import { applyItemEffect } from "./items";
import { addSummaryItem, emptyRuinsStats } from "../ruins/summary";
import { getProgression } from "../character/progression";

/** Reads the starter potions used in aptitude and equipment previews. */
export function getExampleHealingPotions() {
  return db
    .select({ name: items.name, capacity: items.effectValue })
    .from(items)
    .where(
      and(
        eq(items.type, "consumable"),
        eq(items.effect, "heal"),
        inArray(items.name, [LESSER_POTION, "Potion"]),
      ),
    )
    .orderBy(asc(items.effectValue))
    .all();
}

/** Share one catalog read across a page, only if a preview affects healing. */
export function createLesserPotionLookup() {
  let capacity: number | null | undefined;
  return () => {
    if (capacity === undefined) {
      capacity =
        getExampleHealingPotions().find((item) => item.name === LESSER_POTION)
          ?.capacity ?? null;
    }
    return capacity;
  };
}

/** Lists stacks by item name. Quantities include equipped copies. */
export function getPlayerInventory(userId: number) {
  return db
    .select({
      id: items.id,
      name: items.name,
      description: items.description,
      image: items.image,
      fishingKey: items.fishingKey,
      sellPrice: items.sellPrice,
      type: items.type,
      quantity: inventory.quantity,
      protected: inventory.protected,
      effect: items.effect,
      effectValue: items.effectValue,
      equipmentModifiers: items.equipmentModifiers,
      level: items.level,
      requiredClass: items.requiredClass,
      rarity: items.rarity,
    })
    .from(inventory)
    .innerJoin(items, eq(inventory.itemId, items.id))
    .where(and(eq(inventory.userId, userId), gt(inventory.quantity, 0)))
    .orderBy(asc(items.name), asc(items.id))
    .all();
}

function inventoryStack(userId: number, itemId: number) {
  return and(eq(inventory.userId, userId), eq(inventory.itemId, itemId));
}

/** Sets the desired state on one owned stack under the same write lock used by sales. */
export function setInventoryProtection(
  userId: number,
  itemId: number,
  protectedStack: boolean,
  database = db,
) {
  return database.transaction(
    (tx) => {
      const stack = tx
        .select({
          name: items.name,
          type: items.type,
          sellPrice: items.sellPrice,
          ruinsTile: users.ruinsTile,
        })
        .from(inventory)
        .innerJoin(items, eq(items.id, inventory.itemId))
        .innerJoin(users, eq(users.id, inventory.userId))
        .where(and(inventoryStack(userId, itemId), gt(inventory.quantity, 0)))
        .get();
      if (!stack || !isEmporiumBuybackItem(stack))
        return { kind: "unavailable" } as const;
      if (stack.ruinsTile !== null) return { kind: "in-expedition" } as const;
      tx.update(inventory)
        .set({ protected: protectedStack })
        .where(inventoryStack(userId, itemId))
        .run();
      return { kind: "saved", name: stack.name } as const;
    },
    { behavior: "immediate" },
  );
}

export function getInventoryQuantity(
  database: Pick<typeof db, "select">,
  userId: number,
  itemId: number,
) {
  return (
    database
      .select({ quantity: inventory.quantity })
      .from(inventory)
      .where(inventoryStack(userId, itemId))
      .get()?.quantity ?? 0
  );
}

export function isPermanentInventoryItem(type: string) {
  return type === shovel.type || getFishingGearSlot(type) !== null;
}

/** Removes one available unit and clears an empty stack within the caller's transaction. */
export function consumeInventoryUnit(
  database: Pick<typeof db, "select" | "update" | "delete">,
  userId: number,
  itemId: number,
) {
  const item = database
    .select({ type: items.type })
    .from(items)
    .where(eq(items.id, itemId))
    .get();
  if (!item || isPermanentInventoryItem(item.type)) return false;
  const stack = inventoryStack(userId, itemId);
  const consumed = database
    .update(inventory)
    .set({ quantity: sql`${inventory.quantity} - 1` })
    .where(and(stack, gt(inventory.quantity, 0)))
    .returning({ quantity: inventory.quantity })
    .get();
  if (!consumed) return false;

  if (consumed.quantity === 0) {
    const deleted = database
      .delete(inventory)
      .where(and(stack, eq(inventory.quantity, 0)))
      .run();
    if (deleted.changes !== 1)
      throw new Error("Could not remove the empty inventory stack.");
  }
  return true;
}

function findOwnedItem(
  database: Pick<typeof db, "select">,
  userId: number,
  itemId: number,
) {
  return database
    .select({
      id: items.id,
      name: items.name,
      image: items.image,
      type: items.type,
      effect: items.effect,
      effectValue: items.effectValue,
      level: items.level,
      requiredClass: items.requiredClass,
      rarity: items.rarity,
    })
    .from(inventory)
    .innerJoin(items, eq(inventory.itemId, items.id))
    .where(and(inventoryStack(userId, itemId), gt(inventory.quantity, 0)))
    .get();
}

/**
 * Adds a positive whole quantity and returns true only when the full grant
 * was saved. Pass the transaction that is saving the purchase or reward.
 */
export function grantInventoryItem(
  database: Pick<typeof db, "insert">,
  userId: number,
  itemId: number,
  quantity = 1,
) {
  if (!Number.isSafeInteger(quantity) || quantity < 1) {
    throw new RangeError("Inventory grants require a positive whole quantity");
  }

  return (
    database
      .insert(inventory)
      .values({ userId, itemId, quantity })
      .onConflictDoUpdate({
        target: [inventory.userId, inventory.itemId],
        set: { quantity: sql`${inventory.quantity} + ${quantity}` },
        setWhere: lte(inventory.quantity, Number.MAX_SAFE_INTEGER - quantity),
      })
      .run().changes === 1
  );
}

/**
 * Applies a consumable and removes one copy in the same transaction.
 * Returns a message without HP for unsafe expedition totals, or null for no effect.
 */
export function useInventoryItem(userId: number, itemId: number) {
  return db.transaction(
    (tx) => {
      const playerFilter = eq(users.id, userId);
      const row = tx
        .select({
          hp: users.hp,
          ...equipmentPlayerFields,
          ...aptitudeRankFields,
          ...expeditionFields,
        })
        .from(users)
        .where(playerFilter)
        .get();
      if (!row) return null;
      const expedition = readExpedition(row);
      if (expedition.kind === "unsupported") return null;
      const player = { ...row, ...expedition };

      const item = findOwnedItem(tx, userId, itemId);
      if (
        item?.type !== "consumable" ||
        !item.effect ||
        item.effectValue === null
      ) {
        return null;
      }

      const canUseItem =
        item.effect === "heal"
          ? player.hp > 0
          : item.effect === "revive"
            ? player.hp === 0
            : player.ruinsTile === null;
      if (!canUseItem) return null;

      const {
        stats: { maxHp },
        aptitudeGear,
      } = getEffectiveLoadout(player, tx);
      const capacity =
        item.effect === "heal"
          ? getPotionCapacity(
              item.effectValue,
              getAptitudeEffects(player, aptitudeGear),
            )
          : item.effectValue;
      const result = applyItemEffect(
        { hp: player.hp, maxHp },
        item.effect,
        capacity,
      );
      if (!result) return null;

      const ruinsStats =
        player.ruinsTile === null
          ? undefined
          : {
              ...(player.ruinsStats ?? emptyRuinsStats()),
              consumablesUsed: addSummaryItem(
                player.ruinsStats?.consumablesUsed ?? [],
                {
                  id: item.id,
                  name: item.name,
                  image: item.image,
                  quantity: 1,
                },
              ),
            };
      if (ruinsStats && !validRuinsStats(ruinsStats))
        return { message: unsafeExpeditionAction };
      if (!consumeInventoryUnit(tx, userId, itemId)) return null;
      tx.update(users)
        .set({ hp: result.hp, ...(ruinsStats && { ruinsStats }) })
        .where(playerFilter)
        .run();
      return result;
    },
    { behavior: "immediate" },
  );
}

/** Reserves a copy of owned gear outside The Ruins. */
export function equipInventoryItem(userId: number, itemId: number) {
  return db.transaction(
    (tx) => {
      const item = findOwnedItem(tx, userId, itemId);
      if (!item) return "missing";

      const column = getEquipmentColumn(item.type);
      if (!column) return "unsupported";

      const player = tx
        .select({
          ...equipmentPlayerFields,
          hp: users.hp,
          ruinsTile: users.ruinsTile,
        })
        .from(users)
        .where(eq(users.id, userId))
        .get();
      if (!player) return "missing";
      if (player.ruinsTile !== null) return "in-expedition";
      const requirement = getEquipmentRequirement(
        item,
        getProgression(player.exp).level,
        player.characterClass,
      );
      if (requirement) return requirement;

      const changes = { [column]: itemId };
      tx.update(users)
        .set({
          ...changes,
          ...reconcileEquipment({ ...player, ...changes }, tx),
        })
        .where(eq(users.id, userId))
        .run();
      return "equipped";
    },
    { behavior: "immediate" },
  );
}

/** Clears only the requested current slot and caps HP in the same transaction. */
export function unequipInventoryItem(userId: number, itemId: number) {
  return db.transaction(
    (tx) => {
      const filter = eq(users.id, userId);
      const player = tx
        .select({
          ...equipmentPlayerFields,
          hp: users.hp,
          ruinsTile: users.ruinsTile,
        })
        .from(users)
        .where(filter)
        .get();
      if (!player) return "missing";
      if (player.ruinsTile !== null) return "changed";

      const column = Object.values(equipmentSlots).find(
        (key) => player[key] === itemId,
      );
      if (!column) return "missing";
      const changes = { [column]: null };
      tx.update(users)
        .set({
          ...changes,
          ...reconcileEquipment({ ...player, ...changes }, tx),
        })
        .where(filter)
        .run();
      return "unequipped";
    },
    { behavior: "immediate" },
  );
}
