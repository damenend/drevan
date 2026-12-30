import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "./index";
import { fishingItems } from "./fishing-catalog";
import { aquaticSignatures } from "./fishing-encounters";
import { backfillPendingAquaticEncounters } from "../services/fishing/encounters";
import {
  loadProductionFishingCatalog,
  validateProductionFishingCatalog,
} from "../services/fishing/catalog";
import {
  equipmentPlayerFields,
  getEquipmentColumn,
  reconcileEquipment,
} from "../services/inventory/equipment";
import { normalizeEquipmentModifiers } from "../services/inventory/equipment-stats";
import { RECALL_BEACON } from "../services/ruins/map";
import {
  architectsSignet,
  classWeapons,
  LESSER_POTION,
  materials,
  ruinsEquipment,
  salvagerCharm,
  specialMaterials,
  WARDEN_SEAL,
} from "./ruins-loot-catalog";
import { namedEquipment } from "./ruins-equipment-catalog";
import { mineralDeposits, shovel } from "./ruins-mining-catalog";
import { items, users } from "./schema";
import { REVIVAL_POTION } from "./starter-supplies";
import { craftedEquipment, validateCraftingCatalog } from "./crafting-catalog";

const itemDescriptions = {
  weapon: "A standard Emporium sword.",
  armor: "A standard Emporium armor set.",
  accessory: "",
  consumable: "A standard potion.",
  material: "A material from The Ruins.",
  "gathering-tool": "A tool for gathering materials.",
  utility: "A reusable tool for returning from The Ruins.",
} as const;

type CatalogItem = Omit<typeof items.$inferInsert, "description" | "type"> & {
  type: keyof typeof itemDescriptions;
  description?: string;
};

const starterEquipmentPrices = { price: 20, sellPrice: 10 };

const equipmentImages = {
  weapon: "/images/rusted-sword.webp",
  armor: "/images/worn-leather-armor.webp",
  accessory: "/images/accessory-placeholder.webp",
} as const;

// Keep the established level-20 through level-100 schedule independent of
// changes to the early catalog. Each step adds a fixed increment.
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

  const catalog: CatalogItem[] = [
    ...potions,
    ...weapons,
    ...armor,
    {
      name: "Wayfarer Band",
      description: "An inscribed band that helps travelers endure the road.",
      type: "accessory",
      effect: "max_hp",
      effectValue: 5,
      level: 1,
      price: 35,
      sellPrice: 17,
      rarity: "common",
    },
    {
      name: WARDEN_SEAL,
      description: "A heavy seal taken from a Warden's armor.",
      type: "accessory",
      effect: "max_hp",
      effectValue: 8,
      level: 3,
      requiredClass: "melee",
      sellPrice: 30,
      rarity: "uncommon",
    },
    ...ruinsEquipment.map((item) => ({
      image: equipmentImages[item.type],
      ...item,
    })),
    ...classWeapons.map((item) => ({
      ...item,
      image: equipmentImages.weapon,
    })),
    salvagerCharm,
    architectsSignet,
    ...[...materials, ...specialMaterials].map<CatalogItem>((material) => ({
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
    ...namedEquipment.map(({ drop: _drop, ...item }) => ({
      ...item,
      image: equipmentImages[item.type],
    })),
    ...craftedEquipment.map((item) => ({
      ...item,
      image: equipmentImages[item.type],
    })),
    shovel,
    ...Object.values(mineralDeposits).map<CatalogItem>(({ material }) => ({
      ...material,
      type: "material",
    })),
  ];

  for (const item of catalog) {
    if (getEquipmentColumn(item.type)) {
      normalizeEquipmentModifiers(item);
    } else if (item.equipmentModifiers != null) {
      throw new RangeError(
        "Equipment modifiers require a combat equipment slot",
      );
    }
  }

  db.transaction((tx) => {
    tx.insert(items)
      .values(
        catalog.map((item) => ({
          ...item,
          description: item.description ?? itemDescriptions[item.type],
          image:
            item.image ??
            (item.type === "accessory" ? equipmentImages.accessory : null),
          rarity:
            item.rarity ?? (getEquipmentColumn(item.type) ? "common" : null),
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
          equipmentModifiers: sql`excluded.equipment_modifiers`,
          image: sql`excluded.image`,
          level: sql`excluded.level`,
          requiredClass: sql`excluded.required_class`,
          rarity: sql`excluded.rarity`,
        },
      })
      .run();

    for (const definition of fishingItems) {
      // Only the three legacy fish may acquire a key by their old name.
      // Subsequent refreshes use the fishing key and retain the numeric ID.
      if (definition.type === "fish" && definition.legacyName) {
        tx.update(items)
          .set({ fishingKey: definition.key })
          .where(
            and(
              eq(items.name, definition.legacyName),
              eq(items.type, "fish"),
              isNull(items.fishingKey),
            ),
          )
          .run();
      }
      const {
        key: fishingKey,
        name,
        type,
        description,
        image,
        price,
        sellPrice,
      } = definition;
      const existing = tx
        .select({ type: items.type })
        .from(items)
        .where(eq(items.fishingKey, fishingKey))
        .get();
      if (existing && existing.type !== type) {
        throw new Error(`Conflicting fishing item category for ${fishingKey}.`);
      }
      const rarity = "rarity" in definition ? definition.rarity : null;
      const stock = {
        name,
        type,
        description,
        image,
        price,
        sellPrice,
        rarity,
        effect: null,
        effectValue: null,
        equipmentModifiers: null,
        level: null,
        requiredClass: null,
      };
      tx.insert(items)
        .values({ ...stock, fishingKey })
        .onConflictDoUpdate({ target: items.fishingKey, set: stock })
        .run();
    }
    for (const {
      key: fishingKey,
      chance: _chance,
      creatureId: _creatureId,
      ...definition
    } of aquaticSignatures) {
      const stock = {
        ...definition,
        equipmentModifiers: null,
        price: null,
        requiredClass: null,
      };
      tx.insert(items)
        .values({ ...stock, fishingKey })
        .onConflictDoUpdate({ target: items.fishingKey, set: stock })
        .run();
    }
    validateCraftingCatalog(
      tx
        .select({
          name: items.name,
          type: items.type,
          fishingKey: items.fishingKey,
          sellPrice: items.sellPrice,
        })
        .from(items)
        .all(),
    );
    validateProductionFishingCatalog(tx);
    backfillPendingAquaticEncounters(tx, loadProductionFishingCatalog(tx));

    const players = tx
      .select({
        ...equipmentPlayerFields,
        hp: users.hp,
      })
      .from(users)
      .all();

    for (const player of players) {
      const { hp, ...slots } = reconcileEquipment(player, tx);
      if (hp !== player.hp || Object.keys(slots).length > 0) {
        tx.update(users)
          .set({ ...slots, hp })
          .where(eq(users.id, player.id))
          .run();
      }
    }
  });

  console.log("Database seeded!");
}

seed();
