import { inArray, isNotNull, or } from "drizzle-orm";
import type { db } from "../db";
import {
  fishingBaitType,
  fishingCapabilities,
  fishingGearTypes,
  fishingItems,
  getFishingGearSlot,
  starterHookKey,
  starterRodKey,
  type FishingItemDefinition,
} from "../db/fishing-v2-catalog";
import { items } from "../db/schema";
import type { FishingCastCatalog } from "./fishing-v2-cast";
import type { FishingCastInput, FishingEcology } from "./fishing-ecology";

type CatalogDatabase = Pick<typeof db, "select">;
type CatalogRow = typeof items.$inferSelect;
type BoundItem = { item: CatalogRow; definition: FishingItemDefinition };

const ecologicalKey = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;

function validMult(value: number) {
  return Number.isFinite(value) && value >= 0.01 && value <= 100;
}

function validEffects(definition: FishingItemDefinition) {
  const effects: FishingCastInput["rod"] = definition.effects;
  const {
    biteMultiplier = 1,
    affinity,
    capabilities = [],
    baitPreservationChance = 0,
  } = effects;
  return (
    validMult(biteMultiplier) &&
    (affinity === undefined ||
      (affinity !== null &&
        affinity.kind === "tag" &&
        ecologicalKey.test(affinity.id) &&
        validMult(affinity.multiplier))) &&
    capabilities.every((id) =>
      fishingCapabilities.some((capability) => capability === id),
    ) &&
    new Set(capabilities).size === capabilities.length &&
    Number.isFinite(baitPreservationChance) &&
    baitPreservationChance >= 0 &&
    baitPreservationChance <= 1 &&
    (getFishingGearSlot(definition.type) !== null ||
      (capabilities.length === 0 && baitPreservationChance === 0)) &&
    (!("combat" in definition) ||
      definition.combat === undefined ||
      (definition.type === "fishing-rod" &&
        definition.combat.scope === "aquatic" &&
        Number.isSafeInteger(definition.combat.attackPower) &&
        definition.combat.attackPower > 0 &&
        definition.combat.attackPower <= 100))
  );
}

/** Validates every supplied stock and bait binding, before any loadout is selected. */
export function loadFishingInventoryCatalog(
  database: CatalogDatabase,
  {
    allowUnseeded = false,
    definitions = fishingItems,
  }: {
    allowUnseeded?: boolean;
    definitions?: readonly FishingItemDefinition[];
  } = {},
) {
  const rows = database
    .select()
    .from(items)
    .where(
      or(
        isNotNull(items.fishingKey),
        inArray(items.type, [...fishingGearTypes, fishingBaitType]),
      ),
    )
    .all();
  const byKey = new Map<string, CatalogRow>();
  for (const item of rows) {
    if (!item.fishingKey || byKey.has(item.fishingKey)) {
      throw new Error("Missing or duplicate fishing item key.");
    }
    byKey.set(item.fishingKey, item);
  }
  if (allowUnseeded && rows.length === 0) return new Map<string, BoundItem>();

  const catalog = new Map<string, BoundItem>();
  const keys = new Set<string>();
  for (const definition of definitions) {
    const { key, type } = definition;
    if (!ecologicalKey.test(key) || keys.has(key))
      throw new Error(`Invalid or duplicate fishing definition: ${key}.`);
    keys.add(key);
    if (!validEffects(definition))
      throw new Error(`Invalid fishing effects for ${key}.`);
    const item = byKey.get(key);
    if (!item) {
      if (definition.type === "fish" && !definition.required) continue;
      throw new Error(`Missing fishing item for ${key}.`);
    }
    if (
      !Number.isSafeInteger(item.id) ||
      item.id < 1 ||
      item.type !== type ||
      item.level !== null ||
      item.requiredClass !== null ||
      item.effect !== null ||
      item.effectValue !== null
    ) {
      throw new Error(`Invalid fishing item category or scope for ${key}.`);
    }
    if (definition.type !== "fish") {
      const { price, sellPrice } = item;
      const noBuyback =
        definition.type === fishingBaitType ||
        key === starterRodKey ||
        key === starterHookKey;
      const rarity = definition.rarity ?? null;
      if (
        item.rarity !== rarity ||
        price === null ||
        !Number.isSafeInteger(price) ||
        price < 1 ||
        price !== definition.price ||
        sellPrice !== definition.sellPrice ||
        (sellPrice !== null &&
          (noBuyback ||
            !Number.isSafeInteger(sellPrice) ||
            sellPrice < 1 ||
            sellPrice >= price))
      )
        throw new Error(`Invalid fishing acquisition price for ${key}.`);
    }
    catalog.set(key, { item, definition });
  }
  for (const key of byKey.keys()) {
    if (!keys.has(key)) throw new Error(`Unknown fishing item key: ${key}.`);
  }
  return catalog;
}

/** Binds the real inventory catalog to the caller's reviewed ecology, or to F2.3 fixtures. */
export function bindFishingCastCatalog(
  database: CatalogDatabase,
  ecology: Omit<FishingEcology, "baits">,
  catches: FishingCastCatalog["catches"],
): FishingCastCatalog {
  const stock = loadFishingInventoryCatalog(database);
  const rods = new Map<
    string,
    { itemId: number; effects: FishingCastInput["rod"] }
  >();
  const hooks = new Map<
    string,
    { itemId: number; effects: FishingCastInput["hook"] }
  >();
  const baitItems = new Map<string, number>();
  const baits: FishingEcology["baits"][number][] = [];
  for (const [key, { item, definition }] of stock) {
    const gear = { itemId: item.id, effects: definition.effects };
    if (definition.type === "fishing-rod") rods.set(key, gear);
    else if (definition.type === "fishing-hook") hooks.set(key, gear);
    else {
      baitItems.set(key, item.id);
      baits.push({ id: key, ...definition.effects });
    }
  }

  const ordinary = new Set(
    ecology.creatures
      .filter(({ kind }) => kind === "ordinary")
      .map(({ id }) => id),
  );
  const rewardItemIds = [...catches.values()].map(({ itemId }) => itemId);
  const maxBiteFactor = (definitions: Iterable<{ biteMultiplier?: number }>) =>
    Math.max(
      1,
      ...Array.from(definitions, ({ biteMultiplier }) => biteMultiplier ?? 1),
    );
  const strongestBiteFactor =
    maxBiteFactor(Array.from(rods.values(), ({ effects }) => effects)) *
    maxBiteFactor(Array.from(hooks.values(), ({ effects }) => effects)) *
    maxBiteFactor(baits);
  for (const habitat of ecology.habitats) {
    const halfDepleted = (1 + habitat.abundance.minimumMultiplier) / 2;
    if (habitat.baseBiteChance * strongestBiteFactor * halfDepleted >= 1) {
      throw new Error(
        `Fishing setup can saturate bite chance at half depletion in ${habitat.id}.`,
      );
    }
  }

  // An ordinary creature needs exactly one reward item. If also registered as
  // direct-use bait, it must refer to that same fish stack.
  const fishRows = rewardItemIds.length
    ? database
        .select({ id: items.id, type: items.type })
        .from(items)
        .where(inArray(items.id, rewardItemIds))
        .all()
    : [];
  const fishTypes = new Map(fishRows.map(({ id, type }) => [id, type]));
  if (ordinary.size !== catches.size || fishTypes.size !== catches.size)
    throw new Error("Incomplete or duplicate fishing rewards.");
  const baitKeys = new Map(
    Array.from(baitItems, ([key, itemId]) => [itemId, key]),
  );
  for (const [creatureId, { itemId, xp }] of catches) {
    const baitItem = baitItems.get(creatureId);
    const baitKey = baitKeys.get(itemId);
    if (
      !Number.isSafeInteger(itemId) ||
      itemId < 1 ||
      !ordinary.has(creatureId) ||
      fishTypes.get(itemId) !== "fish" ||
      !Number.isSafeInteger(xp) ||
      xp < 0 ||
      (baitItem !== undefined && baitItem !== itemId) ||
      (baitKey !== undefined && baitKey !== creatureId)
    ) {
      throw new Error(`Invalid fishing reward binding for ${creatureId}.`);
    }
  }

  return { ecology: { ...ecology, baits }, rods, hooks, baitItems, catches };
}
