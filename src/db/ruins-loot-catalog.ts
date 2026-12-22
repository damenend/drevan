import type { items } from "./schema";

export const LESSER_POTION = "Lesser Potion";
export const WARDEN_SEAL = "Warden Seal";

export const salvagerCharm = {
  name: "Salvager Charm",
  description: "A brass charm threaded with wire stripped from the vaults.",
  type: "accessory",
  effect: "attack_power",
  effectValue: 2,
  level: 2,
  price: null,
  sellPrice: 15,
  rarity: "uncommon",
} as const satisfies typeof items.$inferInsert;

export const architectsSignet = {
  name: "Architect's Signet",
  description:
    "The fractured mechanisms within the signet continue to anticipate movements its wearer has yet to make.",
  type: "accessory",
  effect: "speed",
  effectValue: 2,
  level: 10,
  price: null,
  sellPrice: 50,
  rarity: "rare",
} as const satisfies typeof items.$inferInsert;

const classWeaponStock = {
  type: "weapon",
  level: 3,
  price: 55,
  sellPrice: 27,
  rarity: "uncommon",
} as const;

export const classWeapons = [
  {
    ...classWeaponStock,
    name: "Bulwark Hammer",
    description: "A broad warhammer with a head wide enough to catch a blow.",
    requiredClass: "melee",
    effect: "defense",
    effectValue: 7,
  },
  {
    ...classWeaponStock,
    name: "Patrol Longbow",
    description:
      "Laminated wood and a spare wire string make for a dependable bow.",
    requiredClass: "ranged",
    effect: "attack_power",
    effectValue: 3,
  },
  {
    ...classWeaponStock,
    name: "Resonant Staff",
    description: "An etched ring in the staff hums as its bearer draws breath.",
    requiredClass: "caster",
    effect: "max_hp",
    effectValue: 6,
  },
] as const satisfies readonly (typeof items.$inferInsert)[];

// The seed uses unique catalog names as stable keys across databases.
export const materials = [
  {
    name: "Metal Scraps",
    sellPrice: 2,
    rarity: "common",
  },
  {
    name: "Frayed Circuitry",
    sellPrice: 3,
    rarity: "common",
  },
  {
    name: "Shattered Alloy",
    sellPrice: 4,
    rarity: "common",
  },
  {
    name: "Dormant Microchip",
    sellPrice: 6,
    rarity: "common",
  },
  {
    name: "Enchantment Powder",
    sellPrice: 8,
    rarity: "uncommon",
  },
  {
    name: "Power Cell",
    sellPrice: 10,
    rarity: "uncommon",
  },
  {
    name: "Arcane Residue",
    sellPrice: 12,
    rarity: "uncommon",
  },
  {
    name: "Crystallized Aether",
    sellPrice: 25,
    rarity: "rare",
  },
  {
    name: "Fractured Energy Core",
    sellPrice: 35,
    rarity: "rare",
  },
  {
    name: "Voidstone Fragment",
    sellPrice: 50,
    rarity: "rare",
  },
] as const satisfies readonly Pick<
  typeof items.$inferInsert,
  "name" | "sellPrice" | "image" | "rarity"
>[];

export const specialMaterials = [
  { name: "Phaseglass Shard", sellPrice: 25, rarity: "rare" },
  { name: "Overseer's Ferrite", sellPrice: 25, rarity: "uncommon" },
  { name: "Architect's Core", sellPrice: 50, rarity: "rare" },
] as const satisfies readonly Pick<
  typeof items.$inferInsert,
  "name" | "sellPrice" | "rarity"
>[];

export const ruinsEquipment = [
  {
    name: "Sword +2",
    type: "weapon",
    effect: "attack_power",
    effectValue: 2,
    sellPrice: 15,
    price: 30,
    level: 2,
  },
  {
    name: "Sword +3",
    type: "weapon",
    effect: "attack_power",
    effectValue: 3,
    sellPrice: 25,
    price: 50,
    level: 4,
  },
  {
    name: "Sword +4",
    type: "weapon",
    effect: "attack_power",
    effectValue: 4,
    sellPrice: 40,
    price: 80,
    level: 6,
  },
  {
    name: "Sword +5",
    type: "weapon",
    effect: "attack_power",
    effectValue: 5,
    sellPrice: 60,
    price: 105,
    level: 8,
  },
  {
    name: "Sword +6",
    type: "weapon",
    effect: "attack_power",
    effectValue: 6,
    sellPrice: 90,
    price: 150,
    level: 10,
  },
  {
    name: "Armor +2",
    type: "armor",
    effect: "defense",
    effectValue: 4,
    sellPrice: 15,
    price: 30,
    level: 2,
  },
  {
    name: "Armor +3",
    type: "armor",
    effect: "defense",
    effectValue: 5,
    sellPrice: 25,
    price: 50,
    level: 4,
  },
  {
    name: "Armor +4",
    type: "armor",
    effect: "defense",
    effectValue: 6,
    sellPrice: 40,
    price: 80,
    level: 6,
  },
  {
    name: "Armor +5",
    type: "armor",
    effect: "defense",
    effectValue: 7,
    sellPrice: 60,
    price: 105,
    level: 8,
  },
  {
    name: "Armor +6",
    type: "armor",
    effect: "defense",
    effectValue: 8,
    sellPrice: 90,
    price: 150,
    level: 10,
  },
] as const satisfies readonly Omit<typeof items.$inferInsert, "description">[];
