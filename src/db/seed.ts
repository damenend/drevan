import { eq, sql } from "drizzle-orm";
import { db } from "./index";
import { fishingSpecies } from "../services/fishing";
import { getProgression } from "../services/progression";
import { RECALL_BEACON } from "../services/ruins-map";
import { LESSER_POTION, materials, ruinsEquipment } from "./ruins-loot-catalog";
import { items, users } from "./schema";
import { REVIVAL_POTION } from "./starter-supplies";

const itemDescriptions = {
  weapon: "A standard Emporium sword.",
  armor: "A standard Emporium armor set.",
  consumable: "A standard potion.",
  fish: "A fish from The Driftwater.",
  material: "A material from The Ruins.",
  utility: "A reusable tool for returning from The Ruins.",
} as const;

type CatalogItem = Omit<typeof items.$inferInsert, "description" | "type"> & {
  type: keyof typeof itemDescriptions;
};

const starterEquipmentPrices = { price: 20, sellPrice: 10 };

const equipmentImages = {
  weapon: "/images/rusted-sword.webp",
  armor: "/images/worn-leather-armor.webp",
} as const;

// The level-10 +6 pair starts at +6 Attack Power, +8 Defense,
// 180 gold to buy, and 90 gold to sell. Each step adds a fixed increment.
const baselineEquipment = Array.from({ length: 9 }, (_, index) => {
  const tier = index + 1;
  const stock = {
    level: 10 + 10 * tier,
    price: 180 + 120 * tier,
    sellPrice: 90 + 60 * tier,
  };
  return [
    {
      ...stock,
      name: `Sword +${tier + 6}`,
      type: "weapon",
      effect: "attack_power",
      effectValue: 6 + 3 * tier,
      image: equipmentImages.weapon,
    },
    {
      ...stock,
      name: `Armor +${tier + 6}`,
      type: "armor",
      effect: "defense",
      effectValue: 8 + 2 * tier,
      image: equipmentImages.armor,
    },
  ] satisfies CatalogItem[];
}).flat();

/**
 * Inserts catalog items and updates matching names while preserving their IDs
 * and any inventory rows that refer to them.
 */
function seed() {
  const potions: CatalogItem[] = [
    {
      name: LESSER_POTION,
      price: 5,
      type: "consumable",
      effect: "heal",
      effectValue: 10,
      image: "/images/lesser-potion.webp",
    },
    {
      name: "Potion",
      price: 25,
      type: "consumable",
      effect: "heal",
      effectValue: 50,
      image: "/images/potion.webp",
    },
    {
      name: "Greater Potion",
      price: 50,
      type: "consumable",
      effect: "heal",
      effectValue: 100,
      image: "/images/greater-potion.webp",
    },
    {
      name: REVIVAL_POTION,
      price: 25,
      type: "consumable",
      effect: "revive",
      effectValue: 1,
      image: "/images/potion.webp",
    },
  ];

  const largerPotions: CatalogItem[] = [
    {
      name: "Superior Potion",
      price: 90,
      type: "consumable",
      effect: "heal",
      effectValue: 180,
      image: "/images/greater-potion.webp",
    },
    {
      name: "Supreme Potion",
      price: 150,
      type: "consumable",
      effect: "heal",
      effectValue: 300,
      image: "/images/greater-potion.webp",
    },
  ];

  const weapons: CatalogItem[] = [
    {
      name: "Sword +1",
      ...starterEquipmentPrices,
      type: "weapon",
      effect: "attack_power",
      effectValue: 1,
      image: equipmentImages.weapon,
      level: 1,
    },
  ];

  const armor: CatalogItem[] = [
    {
      name: "Armor +1",
      ...starterEquipmentPrices,
      type: "armor",
      effect: "defense",
      effectValue: 3,
      image: equipmentImages.armor,
      level: 1,
    },
  ];

  const fish: CatalogItem[] = [
    {
      name: fishingSpecies.murkfin,
      image: "/images/murkfin.webp",
      price: null,
      sellPrice: 1,
      type: "fish",
      effect: null,
      effectValue: null,
    },
    {
      name: fishingSpecies.glassscale,
      image: "/images/glassscale.webp",
      price: null,
      sellPrice: 3,
      type: "fish",
      effect: null,
      effectValue: null,
    },
    {
      name: fishingSpecies.astralKoi,
      image: "/images/astral-koi.webp",
      price: null,
      sellPrice: 10,
      type: "fish",
      effect: null,
      effectValue: null,
    },
  ];

  const catalog: CatalogItem[] = [
    ...potions,
    ...weapons,
    ...armor,
    ...ruinsEquipment.map((item) => ({
      image: equipmentImages[item.type],
      ...item,
    })),
    ...fish,
    ...materials.map<CatalogItem>((material) => ({
      type: "material",
      price: null,
      effect: null,
      effectValue: null,
      image: "/images/material-placeholder.webp",
      ...material,
    })),
    {
      name: RECALL_BEACON,
      type: "utility",
      image: "/images/recall-beacon.webp",
    },
    ...baselineEquipment,
    ...largerPotions,
  ];

  db.transaction((tx) => {
    tx.insert(items)
      .values(
        catalog.map((item) => ({
          ...item,
          description: itemDescriptions[item.type],
        })),
      )
      .onConflictDoUpdate({
        target: items.name,
        set: {
          description: sql`excluded.description`,
          price: sql`excluded.price`,
          sellPrice: sql`excluded.sell_price`,
          type: sql`excluded.type`,
          effect: sql`excluded.effect`,
          effectValue: sql`excluded.effect_value`,
          image: sql`excluded.image`,
          level: sql`excluded.level`,
        },
      })
      .run();

    const equipmentLevels = new Map(
      tx
        .select({ id: items.id, level: items.level })
        .from(items)
        .all()
        .map((item) => [item.id, item.level]),
    );
    const players = tx
      .select({
        id: users.id,
        exp: users.exp,
        equippedWeaponId: users.equippedWeaponId,
        equippedArmorId: users.equippedArmorId,
      })
      .from(users)
      .all();

    for (const player of players) {
      const level = getProgression(player.exp).level;
      const weaponLevel =
        player.equippedWeaponId === null
          ? null
          : equipmentLevels.get(player.equippedWeaponId);
      const armorLevel =
        player.equippedArmorId === null
          ? null
          : equipmentLevels.get(player.equippedArmorId);
      const equipmentChanges = {
        ...(weaponLevel !== null &&
          weaponLevel !== undefined &&
          level < weaponLevel && { equippedWeaponId: null }),
        ...(armorLevel !== null &&
          armorLevel !== undefined &&
          level < armorLevel && { equippedArmorId: null }),
      };

      if (Object.keys(equipmentChanges).length > 0) {
        tx.update(users)
          .set(equipmentChanges)
          .where(eq(users.id, player.id))
          .run();
      }
    }
  });

  console.log("Database seeded!");
}

seed();
