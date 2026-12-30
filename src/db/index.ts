import { isDeepStrictEqual } from "node:util";
import Database from "better-sqlite3";
import { inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { getGameDatabasePath } from "../config/database";
import { validateProductionFishingCatalog } from "../services/fishing/catalog";
import { normalizeEquipmentModifiers } from "../services/inventory/equipment-stats";
import { fishingSpecies } from "../services/fishing/legacy";
import { RECALL_BEACON } from "../services/ruins/map";
import {
  fishingAbundance,
  fishingCatchObservations,
  fishingObservations,
  commerceOrders,
  fishingState,
  inventory,
  items,
  ruinsFloorUnlocks,
  ruinsBossVictories,
  users,
  craftingGoals,
  craftingReviews,
} from "./schema";
import { architectsSignet, specialMaterials } from "./ruins-loot-catalog";
import { namedEquipment } from "./ruins-equipment-catalog";
import { mineralDeposits, shovel } from "./ruins-mining-catalog";
import { starterSupplies } from "./starter-supplies";
import { craftedEquipment, validateCraftingCatalog } from "./crafting-catalog";

function openGameDatabase() {
  const file = getGameDatabasePath();
  try {
    return new Database(file, {
      fileMustExist: process.env.NODE_ENV === "production",
    });
  } catch (cause) {
    throw new Error(
      "Could not open DATABASE_URL. Check the path and permissions, then run yarn db:migrate.",
      { cause },
    );
  }
}

const sqlite = openGameDatabase();
sqlite.pragma("foreign_keys = ON");

export const db = drizzle(sqlite);

/** Verifies every runtime column against the migrated game database without reading rows. */
export function verifyGameSchema() {
  try {
    for (const table of [
      users,
      items,
      inventory,
      ruinsFloorUnlocks,
      ruinsBossVictories,
      commerceOrders,
      craftingGoals,
      craftingReviews,
      fishingState,
      fishingAbundance,
      fishingCatchObservations,
      fishingObservations,
    ]) {
      db.select().from(table).limit(0).prepare();
    }
  } catch (cause) {
    throw new Error(
      "Game database schema is unavailable. Run yarn db:migrate against DATABASE_URL.",
      { cause },
    );
  }
}

const requiredCatalogItems = [
  ...starterSupplies.map(({ name, effect }) => ({
    name,
    type: "consumable",
    effect,
  })),
  ...Object.values(fishingSpecies).map((name) => ({
    name,
    type: "fish",
    effect: null,
  })),
  { name: RECALL_BEACON, type: "utility", effect: null },
  ...specialMaterials.map(({ name }) => ({
    name,
    type: "material",
    effect: null,
  })),
  architectsSignet,
  ...namedEquipment,
  ...craftedEquipment,
  { name: shovel.name, type: shovel.type, effect: null },
  ...Object.values(mineralDeposits).map(({ material }) => ({
    name: material.name,
    type: "material",
    effect: null,
  })),
];

/** Verifies the catalog entries required for starter supplies, fishing, and Ruins rewards. */
export function verifyGameCatalog() {
  const catalog = db
    .select()
    .from(items)
    .where(
      inArray(
        items.name,
        requiredCatalogItems.map(({ name }) => name),
      ),
    )
    .all();
  const byName = new Map(catalog.map((item) => [item.name, item]));
  const unavailable = requiredCatalogItems.filter((definition) => {
    const { name, type } = definition;
    const item = byName.get(name);
    if (!item || item.type !== type) return true;
    if ("equipmentModifiers" in definition) {
      return (
        item.effect !== null ||
        item.effectValue !== null ||
        item.level !== definition.level ||
        item.requiredClass !== (definition.requiredClass ?? null) ||
        item.rarity !== definition.rarity ||
        item.price !== definition.price ||
        item.sellPrice !== definition.sellPrice ||
        !isDeepStrictEqual(
          item.equipmentModifiers,
          definition.equipmentModifiers,
        )
      );
    }
    const { effect } = definition;
    if (type === architectsSignet.type) {
      return !normalizeEquipmentModifiers(item).some(
        (modifier) => modifier.effect === effect,
      );
    }
    return (
      item.equipmentModifiers !== null ||
      item.effect !== effect ||
      (effect === "heal" &&
        (item.effectValue === null || item.effectValue <= 0)) ||
      (effect === "revive" && item.effectValue !== 1)
    );
  });
  if (unavailable.length > 0) {
    const names = unavailable.map(({ name }) => name).join(", ");
    throw new Error(
      `Required game catalog items are missing or invalid (${names}). Run yarn db:seed against DATABASE_URL.`,
    );
  }
  validateCraftingCatalog(
    db
      .select({
        name: items.name,
        type: items.type,
        fishingKey: items.fishingKey,
        sellPrice: items.sellPrice,
      })
      .from(items)
      .all(),
  );
  try {
    validateProductionFishingCatalog(db);
  } catch (cause) {
    throw new Error(
      "Fishing content catalog is unavailable. Run yarn db:seed against DATABASE_URL.",
      { cause },
    );
  }
}
