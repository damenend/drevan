import type { CharacterClass, items } from "../../db/schema";

export const equipmentSlots = {
  weapon: "equippedWeaponId",
  armor: "equippedArmorId",
  accessory: "equippedAccessoryId",
} as const;

export type EquipmentSlot = keyof typeof equipmentSlots;
type GearRequirements = Pick<
  typeof items.$inferSelect,
  "type" | "level" | "requiredClass"
>;

/** Maps a catalog item type to its player equipment column. */
export function getEquipmentColumn(type: string) {
  return Object.hasOwn(equipmentSlots, type)
    ? equipmentSlots[type as EquipmentSlot]
    : null;
}

/** Evaluates each applicable gear requirement independently for the current character. */
export function getEquipmentRequirements(
  item: GearRequirements,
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
  item: GearRequirements,
  level: number,
  characterClass: CharacterClass,
) {
  return (
    getEquipmentRequirements(item, level, characterClass).find(
      ({ met }) => !met,
    )?.kind ?? null
  );
}
