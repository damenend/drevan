import { and, eq, gt, inArray } from "drizzle-orm";
import { db } from "../../db";
import { getFishingGearSlot } from "../../db/fishing-catalog";
import { fishingState, inventory, items, users } from "../../db/schema";
import { clampCurrentHp } from "../character/stats";
import { calculateEquipmentLoadout } from "./equipment-stats";
import { getProgression } from "../character/progression";
import {
  equipmentSlots,
  getEquipmentColumn,
  getEquipmentRequirement,
} from "./equipment-rules";

// Preserve the entry points used by catalog seeding and the balance playtest.
export { getEquipmentColumn, getEquipmentRequirement };

export const equipmentOwnerFields = {
  equippedWeaponId: users.equippedWeaponId,
  equippedArmorId: users.equippedArmorId,
  equippedAccessoryId: users.equippedAccessoryId,
};
export const equipmentPlayerFields = {
  ...equipmentOwnerFields,
  id: users.id,
  exp: users.exp,
  characterClass: users.characterClass,
};

export type EquipmentOwner = Pick<
  typeof users.$inferSelect,
  keyof typeof equipmentOwnerFields
>;
type EquippedPlayer = Pick<
  typeof users.$inferSelect,
  keyof typeof equipmentPlayerFields
>;
type EquipmentDatabase = Pick<typeof db, "select">;

export function getFishingEquipmentSelection(
  database: EquipmentDatabase,
  userId: number,
) {
  return database
    .select({ rodId: fishingState.rodId, hookId: fishingState.hookId })
    .from(fishingState)
    .where(eq(fishingState.userId, userId))
    .get();
}

/** Identifies the equipped copy and counts the remaining copies in an owned stack. */
export function getStackAvailability(
  player: EquipmentOwner | null,
  item: Pick<typeof items.$inferSelect, "id" | "type"> & {
    quantity: number;
    fishingKey?: string | null;
  },
  fishing?: ReturnType<typeof getFishingEquipmentSelection>,
) {
  const column = getEquipmentColumn(item.type);
  const fishingSlot = getFishingGearSlot(item.type);
  const fishingKey = fishingSlot === "rod" ? fishing?.rodId : fishing?.hookId;
  const equippedSlot =
    column && item.id === player?.[column]
      ? item.type
      : fishingSlot && fishingKey && fishingKey === item.fishingKey
        ? item.type
        : null;
  return {
    equippedSlot,
    available: item.quantity - Number(equippedSlot !== null),
  };
}

/** Reads equipped, owned and eligible items using the caller's transaction when supplied. */
export function getEquippedItems(
  player: EquippedPlayer,
  database: EquipmentDatabase,
) {
  const equippedIds = Object.values(equipmentSlots)
    .map((column) => player[column])
    .filter((id) => id !== null);
  if (equippedIds.length === 0) return [];

  const level = getProgression(player.exp).level;
  return database
    .select({
      id: items.id,
      name: items.name,
      type: items.type,
      effect: items.effect,
      effectValue: items.effectValue,
      equipmentModifiers: items.equipmentModifiers,
      level: items.level,
      requiredClass: items.requiredClass,
    })
    .from(inventory)
    .innerJoin(items, eq(inventory.itemId, items.id))
    .where(
      and(
        eq(inventory.userId, player.id),
        gt(inventory.quantity, 0),
        inArray(items.id, equippedIds),
      ),
    )
    .all()
    .filter((item) => {
      const column = getEquipmentColumn(item.type);
      return (
        column !== null &&
        player[column] === item.id &&
        getEquipmentRequirement(item, level, player.characterClass) === null
      );
    });
}

export function getEffectiveStats(
  player: EquippedPlayer,
  database: EquipmentDatabase = db,
) {
  return getEffectiveLoadout(player, database).stats;
}

export function getEquippedAptitudeBonuses(
  player: EquippedPlayer,
  database: EquipmentDatabase = db,
) {
  return getEffectiveLoadout(player, database).aptitudeGear;
}

export function getEffectiveLoadout(
  player: EquippedPlayer,
  database: EquipmentDatabase = db,
) {
  const gear = getEquippedItems(player, database);
  return calculateEquipmentLoadout(player.exp, gear, player.characterClass);
}

/**
 * Calculates a slot and HP patch for a prospective class, level, or loadout.
 * Save the returned fields together with the action that changed eligibility.
 */
export function reconcileEquipment(
  player: EquippedPlayer & { hp: number },
  database: EquipmentDatabase,
) {
  const equipped = getEquippedItems(player, database);
  const changes: Partial<EquipmentOwner> = {};
  for (const [slot, column] of Object.entries(equipmentSlots)) {
    if (player[column] !== null && !equipped.some((item) => item.type === slot))
      changes[column] = null;
  }
  const {
    stats: { maxHp },
  } = calculateEquipmentLoadout(player.exp, equipped, player.characterClass);
  return { ...changes, hp: clampCurrentHp(player.hp, maxHp) };
}
