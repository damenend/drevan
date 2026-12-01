import type { items } from "./schema";

export const LESSER_POTION = "Lesser Potion";

// The seed uses unique catalog names as stable keys across databases.
export const materials = [
  {
    name: "Metal Scraps",
    sellPrice: 2,
  },
  {
    name: "Frayed Circuitry",
    sellPrice: 3,
  },
  {
    name: "Shattered Alloy",
    sellPrice: 4,
  },
  {
    name: "Dormant Microchip",
    sellPrice: 5,
  },
  {
    name: "Enchantment Powder",
    sellPrice: 8,
  },
  {
    name: "Power Cell",
    sellPrice: 10,
  },
  {
    name: "Arcane Residue",
    sellPrice: 12,
  },
  {
    name: "Crystallized Aether",
    sellPrice: 25,
  },
  {
    name: "Fractured Energy Core",
    sellPrice: 35,
  },
  {
    name: "Voidstone Fragment",
    sellPrice: 50,
  },
] as const satisfies readonly Pick<
  typeof items.$inferInsert,
  "name" | "sellPrice" | "image"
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
    price: 120,
    level: 8,
  },
  {
    name: "Sword +6",
    type: "weapon",
    effect: "attack_power",
    effectValue: 6,
    sellPrice: 90,
    price: 180,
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
    price: 120,
    level: 8,
  },
  {
    name: "Armor +6",
    type: "armor",
    effect: "defense",
    effectValue: 8,
    sellPrice: 90,
    price: 180,
    level: 10,
  },
] as const satisfies readonly Omit<typeof items.$inferInsert, "description">[];
