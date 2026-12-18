import { and, eq, gt, inArray } from "drizzle-orm";
import { db } from "../db";
import { getFishingGearSlot } from "../db/fishing-v2-catalog";
import {
  fishingState,
  inventory,
  items,
  users,
  type CharacterClass,
} from "../db/schema";
import { clampCurrentHp } from "./character-stats";
import {
  applyEquipmentBonuses,
  calculateEquipmentLoadout,
  collectAptitudeGear,
} from "./equipment-stats";
export {
  aptitudeEquipmentEffects,
  isAptitudeEquipmentEffect,
  isDirectModifier,
  type DirectModifier,
} from "./equipment-stats";
import { getProgression } from "./progression";

export const equipmentSlots = {
  weapon: "equippedWeaponId",
  armor: "equippedArmorId",
  accessory: "equippedAccessoryId",
} as const;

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

type EquipmentSlot = keyof typeof equipmentSlots;
export type EquipmentOwner = Pick<
  typeof users.$inferSelect,
  keyof typeof equipmentOwnerFields
>;
type EquippedPlayer = Pick<
  typeof users.$inferSelect,
  keyof typeof equipmentPlayerFields
>;
type Gear = Pick<
  typeof items.$inferSelect,
  "id" | "type" | "effect" | "effectValue" | "requiredClass" | "level"
>;
type EquipmentDatabase = Pick<typeof db, "select">;

/** Maps a catalog item type to its player equipment column. */
export function getEquipmentColumn(type: string) {
  return Object.hasOwn(equipmentSlots, type)
    ? equipmentSlots[type as EquipmentSlot]
    : null;
}

/** Evaluates each applicable gear requirement independently for the current character. */
export function getEquipmentRequirements(
  item: Pick<Gear, "type" | "level" | "requiredClass">,
  level: number,
  characterClass: CharacterClass,
) {
  const requirements: (
    | { kind: "level"; value: number; met: boolean }
    | { kind: "class"; value: CharacterClass; met: boolean }
  )[] = [];
  if (!getEquipmentColumn(item.type)) return requirements;
  if (item.level !== null) {
    requirements.push({
      kind: "level",
      value: item.level,
      met: level >= item.level,
    });
  }
  if (item.requiredClass !== null) {
    requirements.push({
      kind: "class",
      value: item.requiredClass,
      met: characterClass === item.requiredClass,
    });
  }
  return requirements;
}

/** Reports the first unmet requirement for the server's equip feedback. */
export function getEquipmentRequirement(
  item: Pick<Gear, "type" | "level" | "requiredClass">,
  level: number,
  characterClass: CharacterClass,
) {
  return (
    getEquipmentRequirements(item, level, characterClass).find(
      ({ met }) => !met,
    )?.kind ?? null
  );
}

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
  item: Pick<Gear, "id" | "type"> & {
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
      ? (item.type as EquipmentSlot)
      : fishingSlot && fishingKey && fishingKey === item.fishingKey
        ? item.type
        : null;
  return {
    equippedSlot,
    available: item.quantity - Number(equippedSlot !== null),
  };
}

/** Reads equipped, owned and eligible items using the caller's transaction when supplied. */
function getEquippedItems(player: EquippedPlayer, database: EquipmentDatabase) {
  const equippedIds = Object.values(equipmentSlots)
    .map((column) => player[column])
    .filter((id) => id !== null);
  if (equippedIds.length === 0) return [];

  const level = getProgression(player.exp).level;
  return database
    .select({
      id: items.id,
      type: items.type,
      effect: items.effect,
      effectValue: items.effectValue,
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
  return applyEquipmentBonuses(player.exp, getEquippedItems(player, database));
}

export function getEquippedAptitudeBonuses(
  player: EquippedPlayer,
  database: EquipmentDatabase = db,
) {
  return collectAptitudeGear(getEquippedItems(player, database));
}

export function getEffectiveLoadout(
  player: EquippedPlayer,
  database: EquipmentDatabase,
) {
  const gear = getEquippedItems(player, database);
  return calculateEquipmentLoadout(player.exp, gear);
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
  const { maxHp } = applyEquipmentBonuses(player.exp, equipped);
  return { ...changes, hp: clampCurrentHp(player.hp, maxHp) };
}
