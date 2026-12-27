import type { RuinsEnemyId } from "./encounters";
import { getRareDropChance } from "../character/aptitude-effects";
import {
  architectsSignet,
  classWeapons,
  LESSER_POTION,
  salvagerCharm,
  WARDEN_SEAL,
  type materials,
  type ruinsEquipment,
  type specialMaterials,
} from "../../db/ruins-loot-catalog";

import { namedEquipment } from "../../db/ruins-equipment-catalog";

type LootItem =
  | typeof LESSER_POTION
  | typeof WARDEN_SEAL
  | typeof architectsSignet.name
  | typeof salvagerCharm.name
  | (typeof classWeapons)[number]["name"]
  | (typeof materials)[number]["name"]
  | (typeof specialMaterials)[number]["name"]
  | (typeof ruinsEquipment)[number]["name"]
  | (typeof namedEquipment)[number]["name"];
type LootEntry = {
  item: LootItem;
  chance: number;
  quantity: number | readonly [min: number, max: number];
};

const luckEligibleItems = new Set<LootItem>([
  "Crystallized Aether",
  "Fractured Energy Core",
  "Voidstone Fragment",
  architectsSignet.name,
]);

const WARDEN_AETHER_CHANCE = 0.03;

const lootTables: Record<RuinsEnemyId, readonly LootEntry[]> = {
  "vault-scavenger": [
    { item: LESSER_POTION, chance: 0.2, quantity: 1 },
    { item: "Metal Scraps", chance: 0.3, quantity: 1 },
    { item: "Frayed Circuitry", chance: 0.25, quantity: 1 },
    { item: "Shattered Alloy", chance: 0.15, quantity: 1 },
    { item: "Dormant Microchip", chance: 0.1, quantity: 1 },
    { item: "Enchantment Powder", chance: 0.08, quantity: 1 },
    { item: "Power Cell", chance: 0.05, quantity: 1 },
    { item: "Arcane Residue", chance: 0.04, quantity: 1 },
    { item: "Crystallized Aether", chance: 0.01, quantity: 1 },
    { item: "Sword +2", chance: 0.05, quantity: 1 },
    { item: "Armor +2", chance: 0.05, quantity: 1 },
    { item: "Sword +3", chance: 0.01, quantity: 1 },
    { item: "Armor +3", chance: 0.01, quantity: 1 },
    { item: salvagerCharm.name, chance: 0.06, quantity: 1 },
  ],
  "fractured-sentinel": classWeapons.map(({ name }) => ({
    item: name,
    chance: 0.04,
    quantity: 1,
  })),
  "alloy-warden": [
    { item: "Metal Scraps", chance: 0.4, quantity: 1 },
    { item: "Frayed Circuitry", chance: 0.25, quantity: 1 },
    { item: "Shattered Alloy", chance: 0.3, quantity: 1 },
    { item: "Dormant Microchip", chance: 0.2, quantity: 1 },
    { item: "Enchantment Powder", chance: 0.1, quantity: 1 },
    { item: "Power Cell", chance: 0.15, quantity: 1 },
    { item: "Arcane Residue", chance: 0.08, quantity: 1 },
    { item: "Crystallized Aether", chance: WARDEN_AETHER_CHANCE, quantity: 1 },
    { item: "Fractured Energy Core", chance: 0.02, quantity: 1 },
    { item: "Voidstone Fragment", chance: 0.01, quantity: 1 },
    { item: "Sword +3", chance: 0.05, quantity: 1 },
    { item: "Armor +3", chance: 0.05, quantity: 1 },
    { item: "Sword +4", chance: 0.02, quantity: 1 },
    { item: "Armor +4", chance: 0.02, quantity: 1 },
    { item: WARDEN_SEAL, chance: 0.12, quantity: 1 },
  ],
  "resonance-drone": [{ item: "Frayed Circuitry", chance: 0.3, quantity: 1 }],
  "corrupted-researcher": [
    { item: "Dormant Microchip", chance: 0.3, quantity: 1 },
  ],
  "ferrite-sentinel": [{ item: "Shattered Alloy", chance: 0.3, quantity: 1 }],
  "ruptured-specimen": [{ item: "Metal Scraps", chance: 0.3, quantity: 1 }],
  "containment-wraith": [
    { item: "Frayed Circuitry", chance: 0.3, quantity: 1 },
  ],
  hemovore: [{ item: "Metal Scraps", chance: 0.3, quantity: 1 }],
  "phasebound-wraith": [{ item: "Phaseglass Shard", chance: 1, quantity: 1 }],
  "ferrite-overseer": [
    { item: "Overseer's Ferrite", chance: 0.5, quantity: 1 },
  ],
  "containment-architect": [
    { item: "Architect's Core", chance: 1, quantity: 1 },
    { item: architectsSignet.name, chance: 0.15, quantity: 1 },
  ],
};

for (const { name, drop } of namedEquipment) {
  if (!drop) continue;
  const entries = lootTables[drop.enemyId];
  if (!entries || entries.some(({ item }) => item === name)) {
    throw new Error(`Invalid Ruins loot source for ${name}`);
  }
  lootTables[drop.enemyId] = [
    ...entries,
    { item: name, chance: drop.chance, quantity: 1 },
  ];
}

for (const entries of Object.values(lootTables)) {
  for (const { item, chance, quantity } of entries) {
    const [min, max] =
      typeof quantity === "number" ? [quantity, quantity] : quantity;
    if (
      !(chance >= 0 && chance <= 1) ||
      !Number.isSafeInteger(min) ||
      !Number.isSafeInteger(max) ||
      min < 1 ||
      max < min
    ) {
      throw new Error(`Invalid Ruins loot entry for ${item}`);
    }
  }
}

export function getWardenAetherChance(luckBonus: number) {
  return getRareDropChance(WARDEN_AETHER_CHANCE, luckBonus);
}

export type RuinsLoot = { item: LootItem; quantity: number };

/** Rolls each entry independently. The random source returns values in [0, 1). */
export function rollRuinsLoot(
  enemyId: RuinsEnemyId,
  random = Math.random,
  luckBonus = 0,
): RuinsLoot[] {
  const drops: RuinsLoot[] = [];
  for (const { item, chance, quantity } of lootTables[enemyId]) {
    const threshold = luckEligibleItems.has(item)
      ? getRareDropChance(chance, luckBonus)
      : chance;
    if (random() >= threshold) continue;
    const [min, max] =
      typeof quantity === "number" ? [quantity, quantity] : quantity;
    drops.push({
      item,
      quantity:
        min === max ? min : min + Math.floor(random() * (max - min + 1)),
    });
  }
  return drops;
}
