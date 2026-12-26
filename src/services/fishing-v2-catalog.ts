import { fishingJournalNotes } from "../db/fishing-journal-content";
import { statSync } from "node:fs";
import { join } from "node:path";
import { inArray, isNotNull, or } from "drizzle-orm";
import type { db } from "../db";
import {
  fishingBaitType,
  fishingCapabilities,
  fishingGearTypes,
  fishingItems,
  getFishingGearSlot,
  isFishingBait,
  starterHookKey,
  starterRodKey,
  type FishingItemDefinition,
} from "../db/fishing-v2-catalog";
import {
  aetherWhaleXp,
  aquaticProfiles,
  aquaticSignatures,
} from "../db/fishing-v2-encounters";
import type { AquaticProfile, PeacefulProfile } from "./fishing-v2-encounters";
import { items } from "../db/schema";
import {
  fishingCatchXp,
  fishingCreatures,
  fishingHabitats,
  getFishImage,
  ordinaryFish,
} from "../db/fishing-v2-content";
import type { FishingCastCatalog, FishingGear } from "./fishing-v2-cast";
import {
  getFishingCastProbabilities,
  type FishingCastInput,
  type FishingEcology,
} from "./fishing-ecology";
import { isEmporiumBuybackItem } from "./item-rules";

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
    (!("enemyAttackMultiplier" in definition) ||
      (definition.type === fishingBaitType &&
        Number.isFinite(definition.enemyAttackMultiplier) &&
        definition.enemyAttackMultiplier! > 1 &&
        definition.enemyAttackMultiplier! <= 2)) &&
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
  const signatureKeys = new Set<string>(
    aquaticSignatures.map(({ key }) => key),
  );
  const byKey = new Map<string, CatalogRow>();
  for (const item of rows) {
    if (item.fishingKey && signatureKeys.has(item.fishingKey)) continue;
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
    if (!item) throw new Error(`Missing fishing item for ${key}.`);
    if (
      !Number.isSafeInteger(item.id) ||
      item.id < 1 ||
      item.type !== type ||
      item.level !== null ||
      item.requiredClass !== null ||
      item.effect !== null ||
      item.effectValue !== null ||
      item.equipmentModifiers !== null
    ) {
      throw new Error(`Invalid fishing item category or scope for ${key}.`);
    }
    const { price, sellPrice } = item;
    const noBuyback =
      definition.type === fishingBaitType ||
      key === starterRodKey ||
      key === starterHookKey;
    if (
      price !== definition.price ||
      sellPrice !== definition.sellPrice ||
      (price === null
        ? type !== "fish"
        : !Number.isSafeInteger(price) || price < 1) ||
      (sellPrice === null
        ? type === "fish"
        : noBuyback ||
          !Number.isSafeInteger(sellPrice) ||
          sellPrice < 1 ||
          (price !== null && sellPrice >= price))
    )
      throw new Error(`Invalid fishing acquisition price for ${key}.`);
    if (
      item.rarity !== (definition.rarity ?? null) ||
      item.image !== definition.image ||
      item.name !== definition.name ||
      item.description !== definition.description
    )
      throw new Error(`Invalid fishing item metadata for ${key}.`);
    catalog.set(key, { item, definition });
  }
  for (const key of byKey.keys()) {
    if (!keys.has(key)) throw new Error(`Unknown fishing item key: ${key}.`);
  }
  return catalog;
}

/** Binds the reviewed ecology to numeric IDs in this database. */
export function bindFishingCastCatalog(
  database: CatalogDatabase,
  ecology: Omit<FishingEcology, "baits">,
  catches: FishingCastCatalog["catches"],
): FishingCastCatalog {
  return bindCatalog(
    database,
    loadFishingInventoryCatalog(database),
    ecology,
    catches,
  );
}

function bindCatalog(
  database: CatalogDatabase,
  stock: ReadonlyMap<string, BoundItem>,
  ecology: Omit<FishingEcology, "baits">,
  catches: FishingCastCatalog["catches"],
): FishingCastCatalog {
  const rods = new Map<string, FishingGear>();
  const hooks = new Map(rods);
  const baitItems = new Map<string, number>();
  const enemyAttackMultipliers = new Map<string, number>();
  const baits: FishingEcology["baits"][number][] = [];
  for (const [key, { item, definition }] of stock) {
    const gear = {
      itemId: item.id,
      effects: definition.effects,
      combat: "combat" in definition ? definition.combat : undefined,
    };
    if (definition.type === "fishing-rod") rods.set(key, gear);
    else if (definition.type === "fishing-hook") hooks.set(key, gear);
    else if (isFishingBait(definition)) {
      baitItems.set(key, item.id);
      baits.push({ id: key, ...definition.effects });
      if (
        "enemyAttackMultiplier" in definition &&
        definition.enemyAttackMultiplier !== undefined
      )
        enemyAttackMultipliers.set(key, definition.enemyAttackMultiplier);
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
        .select({ id: items.id, type: items.type, key: items.fishingKey })
        .from(items)
        .where(inArray(items.id, rewardItemIds))
        .all()
    : [];
  const fishById = new Map(fishRows.map((row) => [row.id, row]));
  if (ordinary.size !== catches.size || fishById.size !== catches.size)
    throw new Error("Incomplete or duplicate fishing rewards.");
  const baitKeys = new Map(
    Array.from(baitItems, ([key, itemId]) => [itemId, key]),
  );
  for (const [creatureId, { itemId, xp }] of catches) {
    const baitItem = baitItems.get(creatureId);
    const baitKey = baitKeys.get(itemId);
    const fish = fishById.get(itemId);
    const binding = stock.get(creatureId);
    if (
      !Number.isSafeInteger(itemId) ||
      itemId < 1 ||
      !ordinary.has(creatureId) ||
      fish?.type !== "fish" ||
      (fish.key !== null && fish.key !== creatureId) ||
      (binding !== undefined && binding.item.id !== itemId) ||
      !Number.isSafeInteger(xp) ||
      xp < 0 ||
      (baitItem !== undefined && baitItem !== itemId) ||
      (baitKey !== undefined && baitKey !== creatureId)
    ) {
      throw new Error(`Invalid fishing reward binding for ${creatureId}.`);
    }
  }

  return {
    ecology: { ...ecology, baits },
    rods,
    hooks,
    baitItems,
    catches,
    enemyAttackMultipliers,
  };
}

/** Loads production cast definitions for the transaction's current inventory catalog. */
export function loadProductionFishingCatalog(database: CatalogDatabase) {
  const stock = loadFishingInventoryCatalog(database);
  const catches = new Map(
    ordinaryFish.map(({ id, rarity }) => [
      id,
      { itemId: stock.get(id)!.item.id, xp: fishingCatchXp[rarity] },
    ]),
  );
  const catalog = bindCatalog(
    database,
    stock,
    {
      habitats: fishingHabitats,
      creatures: fishingCreatures,
      capabilities: fishingCapabilities,
    },
    catches,
  );
  const hostiles = new Map<string, AquaticProfile>();
  const peaceful = new Map<string, PeacefulProfile>();
  for (const {
    id,
    kind,
    name,
    image,
    description,
    rarity,
  } of fishingCreatures) {
    const content = { name, image, description, rarity };
    if (kind === "hostile") {
      const profile = aquaticProfiles[id as keyof typeof aquaticProfiles];
      if (!profile) throw new Error(`Missing aquatic profile for ${id}.`);
      const signature = aquaticSignatures.find(
        ({ creatureId }) => creatureId === id,
      );
      hostiles.set(id, {
        ...content,
        ...profile,
        enemy: { ...profile.enemy, name },
        drop: signature && { key: signature.key, chance: signature.chance },
      });
    } else if (kind === "peaceful" && id === "aether-whale") {
      peaceful.set(id, { ...content, ...aetherWhaleXp });
    }
  }
  return { ...catalog, hostiles, peaceful };
}

const minimumProbability = 1e-12;

function validateContentText({
  id,
  name,
  description,
}: {
  id: string;
  name: string;
  description: string;
}) {
  if (
    !name.trim() ||
    !description.trim() ||
    name !== name.trim() ||
    description !== description.trim()
  ) {
    throw new Error(`Invalid fishing content text for ${id}.`);
  }
}

function verifyImage(image: string) {
  if (
    !/^\/images\/[a-z0-9-]+\.webp$/u.test(image) ||
    !statSync(join(__dirname, "../../public", image), {
      throwIfNoEntry: false,
    })?.isFile()
  ) {
    throw new Error(`Missing or invalid fishing catalog image: ${image}.`);
  }
}

/** Checks the shipped content and all valid gear combinations at seed and production startup. */
export function validateProductionFishingCatalog(database: CatalogDatabase) {
  const catalog = loadProductionFishingCatalog(database);
  const { ecology, rods, hooks, catches } = catalog;
  if (
    ecology.habitats.length !== 4 ||
    catches.size !== 15 ||
    ecology.creatures.filter(({ kind }) => kind === "hostile").length !== 8 ||
    ecology.creatures.filter(({ kind }) => kind === "peaceful").length !== 1
  )
    throw new Error("Incorrect initial fishing catalog counts.");

  if (
    catalog.hostiles.size !== Object.keys(aquaticProfiles).length ||
    catalog.peaceful.size !== 1
  )
    throw new Error("Invalid aquatic profile counts.");
  for (const [id, { level, enemy, xp, gold, firstWinXp }] of catalog.hostiles) {
    if (
      ![
        level,
        enemy.hp,
        enemy.attackPower,
        enemy.speed,
        xp,
        gold,
        firstWinXp,
      ].every(
        (value) => Number.isSafeInteger(value) && value > 0 && value <= 10_000,
      ) ||
      !Number.isSafeInteger(enemy.defense) ||
      enemy.defense < 0 ||
      enemy.defense > 100 ||
      !Number.isFinite(enemy.criticalChanceBonus) ||
      (enemy.criticalChanceBonus ?? 0) < 0 ||
      (enemy.criticalChanceBonus ?? 0) > 0.2
    )
      throw new Error(`Invalid combat profile for ${id}.`);
  }
  const signatureStock = database
    .select()
    .from(items)
    .where(
      inArray(
        items.fishingKey,
        aquaticSignatures.map(({ key }) => key),
      ),
    )
    .all();
  if (
    signatureStock.length !== aquaticSignatures.length ||
    new Set(aquaticSignatures.map(({ creatureId }) => creatureId)).size !==
      aquaticSignatures.length
  )
    throw new Error("Incomplete aquatic signature equipment.");
  for (const { key, chance, creatureId, ...definition } of aquaticSignatures) {
    const item = signatureStock.find(({ fishingKey }) => fishingKey === key);
    if (
      !item ||
      !ecologicalKey.test(key) ||
      !catalog.hostiles.has(creatureId) ||
      !(chance > 0 && chance < 1) ||
      item.price !== null ||
      !isEmporiumBuybackItem(item) ||
      item.requiredClass !== null ||
      // An explicit list would take precedence over the approved legacy effect.
      item.equipmentModifiers !== null ||
      Object.entries(definition).some(
        ([field, expected]) => item[field as keyof CatalogRow] !== expected,
      )
    )
      throw new Error(`Invalid aquatic signature equipment for ${key}.`);
    verifyImage(definition.image);
  }

  const stockedFish = ordinaryFish
    .filter(({ price }) => price !== null)
    .map(({ id }) => id)
    .sort();
  const baitFish = ordinaryFish
    .filter(({ id }) => catalog.baitItems.has(id))
    .map(({ id }) => id)
    .sort();
  if (
    stockedFish.join() !== "bog-shrimp,frost-goby,glassscale,murkfin" ||
    baitFish.join() !== stockedFish.join()
  ) {
    throw new Error(
      "Incorrect initial merchant stock or direct-use bait fish.",
    );
  }

  const creatures = new Map(
    fishingCreatures.map((creature) => [creature.id, creature]),
  );
  if (Object.keys(fishingJournalNotes).length !== fishingCreatures.length)
    throw new Error("Incomplete Fishing Journal content.");
  for (const creature of fishingCreatures) {
    validateContentText(creature);
    const notes = fishingJournalNotes[creature.id];
    if (!notes?.ecology.trim() || !notes.targeting.trim())
      throw new Error(`Missing Fishing Journal notes for ${creature.id}.`);
    verifyImage(creature.image);
    const { id, kind, rarity } = creature;
    const ordinary = kind === "ordinary";
    const xp = fishingCatchXp[rarity];
    if (
      !Number.isSafeInteger(xp) ||
      (creature.benefitsFromLuck ?? false) !==
        (ordinary && rarity !== "common" && rarity !== "uncommon") ||
      (ordinary
        ? catches.get(id)?.xp !== xp || creature.image !== getFishImage(rarity)
        : catches.has(id)) ||
      (creature.tags?.includes("poisonous") && catalog.baitItems.has(id))
    )
      throw new Error(
        `Invalid fishing rewards, rarity, Luck, or bait for ${id}.`,
      );
  }
  for (const { image } of fishingItems) verifyImage(image);

  const used = new Set<string>();
  const usefulAffinities = new Set<string>();
  for (const habitat of fishingHabitats) {
    validateContentText(habitat);
    const starter = getFishingCastProbabilities(ecology, {
      habitatId: habitat.id,
      rod: rods.get(starterRodKey)!.effects,
      hook: hooks.get(starterHookKey)!.effects,
      baitId: null,
      ordinaryCatches: 0,
      luckBonus: 0,
    });
    if (!starter.outcomes.some(({ kind }) => kind === "ordinary")) {
      throw new Error(`No ordinary starter catches in ${habitat.id}.`);
    }
    const reachable = new Set<string>();
    for (const [rodKey, { effects: rod }] of rods) {
      for (const [hookKey, { effects: hook }] of hooks) {
        for (const bait of [null, ...ecology.baits]) {
          // Each conditional share is monotone in the single Luck multiplier.
          // Bite chance is lowest at the safe-integer catch limit.
          for (const luckBonus of [0, Number.MAX_VALUE]) {
            const odds = getFishingCastProbabilities(ecology, {
              habitatId: habitat.id,
              rod,
              hook,
              baitId: bait?.id ?? null,
              ordinaryCatches: Number.MAX_SAFE_INTEGER,
              luckBonus,
            });
            const setup = `${habitat.id}/${rodKey}/${hookKey}/${bait?.id ?? "unbaited"} (Luck ${luckBonus})`;
            if (odds.biteProbability < minimumProbability) {
              throw new Error(
                `Bite probability below numerical safety limit for ${setup}.`,
              );
            }
            let cutoff = 0;
            for (const outcome of odds.outcomes) {
              if (
                outcome.conditionalProbability < minimumProbability ||
                outcome.selectionCutoff - cutoff < minimumProbability
              ) {
                throw new Error(
                  `Unsafe selection interval for ${outcome.creatureId} in ${setup}.`,
                );
              }
              cutoff = outcome.selectionCutoff;
              reachable.add(outcome.creatureId);
            }
            if (cutoff !== 1)
              throw new Error(`Incomplete selection intervals for ${setup}.`);
            for (const [key, affinity] of [
              [rodKey, rod.affinity],
              [hookKey, hook.affinity],
              [bait?.id, bait?.affinity],
            ] as const) {
              if (
                !key ||
                !affinity ||
                affinity.multiplier === 1 ||
                usefulAffinities.has(key)
              )
                continue;
              const matches = odds.outcomes.filter(({ creatureId }) =>
                affinity.kind === "creature"
                  ? creatureId === affinity.id
                  : creatures.get(creatureId)?.tags?.includes(affinity.id),
              );
              if (matches.length > 0 && matches.length < odds.outcomes.length)
                usefulAffinities.add(key);
            }
          }
        }
      }
    }
    for (const { creatureId } of habitat.population) {
      if (!reachable.has(creatureId))
        throw new Error(`Unreachable creature ${creatureId} in ${habitat.id}.`);
      used.add(creatureId);
    }
  }
  for (const { id } of fishingCreatures) {
    if (!used.has(id)) throw new Error(`Creature has no habitat: ${id}.`);
  }
  for (const { key, effects } of fishingItems) {
    if ("affinity" in effects && effects.affinity && !usefulAffinities.has(key))
      throw new Error(`No useful affinity setup for ${key}.`);
  }
}
