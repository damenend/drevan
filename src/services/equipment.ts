import { and, eq, gt, or } from "drizzle-orm";
import { db } from "../db";
import { inventory, items, users } from "../db/schema";
import { getNaturalStats, MAX_ATTACK_POWER } from "./character-stats";

export const equipmentSlots = {
  weapon: "equippedWeaponId",
  armor: "equippedArmorId",
} as const;

type EquipmentSlot = keyof typeof equipmentSlots;
export type EquipmentOwner = Pick<
  typeof users.$inferSelect,
  (typeof equipmentSlots)[EquipmentSlot]
>;

type EquippedPlayer = EquipmentOwner &
  Pick<typeof users.$inferSelect, "id" | "exp">;

function isEquipmentSlot(type: string): type is EquipmentSlot {
  return Object.hasOwn(equipmentSlots, type);
}

/** Maps a catalog item type to its player equipment column. */
export function getEquipmentColumn(type: string) {
  return isEquipmentSlot(type) ? equipmentSlots[type] : null;
}

/** Clears a slot when its catalog item requires a higher level. */
export function getEquipmentLevelChanges(
  owner: EquipmentOwner,
  level: number,
  requirements: ReadonlyMap<number, number | null>,
) {
  const changes: Partial<EquipmentOwner> = {};
  for (const column of Object.values(equipmentSlots)) {
    const id = owner[column];
    const requiredLevel = id === null ? null : requirements.get(id);
    if (requiredLevel != null && level < requiredLevel) changes[column] = null;
  }
  return changes;
}

/** Identifies the equipped copy and counts the remaining copies in an owned stack. */
export function getStackAvailability(
  player: EquipmentOwner,
  item: Pick<typeof items.$inferSelect, "id" | "type"> & { quantity: number },
) {
  const { id, type, quantity } = item;
  const equippedSlot =
    isEquipmentSlot(type) && id === player[equipmentSlots[type]] ? type : null;
  return { equippedSlot, available: quantity - Number(equippedSlot !== null) };
}

/**
 * Loads owned gear bonuses for the equipped slots and returns combat stats.
 * Each slot contributes once, regardless of quantity. Pass the current
 * transaction to read equipment alongside other combat state.
 */
export function getEffectiveStats(
  player: EquippedPlayer,
  database: Pick<typeof db, "select"> = db,
) {
  const { equippedWeaponId, equippedArmorId } = player;

  if (equippedWeaponId === null && equippedArmorId === null) {
    return applyEquipmentBonuses(player.exp, []);
  }

  const equipment = database
    .select({ effect: items.effect, effectValue: items.effectValue })
    .from(inventory)
    .innerJoin(items, eq(inventory.itemId, items.id))
    .where(
      and(
        eq(inventory.userId, player.id),
        gt(inventory.quantity, 0),
        or(
          equippedWeaponId === null
            ? undefined
            : and(eq(items.id, equippedWeaponId), eq(items.type, "weapon")),
          equippedArmorId === null
            ? undefined
            : and(eq(items.id, equippedArmorId), eq(items.type, "armor")),
        ),
      ),
    )
    .all();

  return applyEquipmentBonuses(player.exp, equipment);
}

/**
 * Adds bonuses from confirmed equipment to Attack Power and Defense.
 * Invalid catalog data stops the action before it can save a result.
 */
export function applyEquipmentBonuses(
  exp: number,
  equipment: Pick<typeof items.$inferSelect, "effect" | "effectValue">[],
) {
  const stats = getNaturalStats(exp);
  for (const { effect, effectValue } of equipment) {
    if (effect !== "attack_power" && effect !== "defense") continue;
    if (
      effectValue === null ||
      !Number.isSafeInteger(effectValue) ||
      effectValue < 0
    ) {
      throw new RangeError("Invalid equipped item modifier");
    }
    const stat = effect === "attack_power" ? "attackPower" : effect;
    const limit =
      stat === "attackPower" ? MAX_ATTACK_POWER : Number.MAX_SAFE_INTEGER;
    stats[stat] += Math.min(effectValue, limit - stats[stat]);
  }
  return stats;
}
