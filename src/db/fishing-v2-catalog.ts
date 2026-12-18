import type { ItemRarity } from "./schema";
import { ordinaryFish } from "./fishing-v2-content";
import type { FishingCastInput } from "../services/fishing-ecology";

export const fishingGearTypes = ["fishing-rod", "fishing-hook"] as const;
export type FishingGearType = (typeof fishingGearTypes)[number];
export const fishingBaitType = "fishing-bait";
export const starterRodKey = "simple-fishing-rod";
export const starterHookKey = "iron-hook";
export const fishingCapabilities = ["reinforced"] as const;

type FishingEffects = FishingCastInput["rod"];
type Stock = {
  name: string;
  description: string;
  price: number | null;
  sellPrice: number | null;
  rarity?: ItemRarity;
  image: string;
};
export type FishingItemDefinition = { key: string } & (
  | (Stock & {
      type: FishingGearType;
      effects: FishingEffects;
      combat?: { scope: "aquatic"; attackPower: number };
    })
  | (Stock & {
      type: typeof fishingBaitType;
      effects: Pick<FishingEffects, "biteMultiplier" | "affinity">;
      enemyAttackMultiplier?: number;
    })
  | (Stock & {
      type: "fish";
      legacyName?: string;
      effects: Pick<FishingEffects, "affinity">;
    })
);

function legacyFishImage(key: string) {
  return ordinaryFish.find(({ id }) => id === key)!.image;
}

export const alphaFishImages = {
  murkfin: legacyFishImage("murkfin"),
  glassscale: legacyFishImage("glassscale"),
  astralKoi: legacyFishImage("astral-koi"),
};

const directUseFishAffinity = new Map([
  ["murkfin", "freshwater-predator"],
  ["glassscale", "mechanical-predator"],
  ["bog-shrimp", "scavenger"],
  ["frost-goby", "cold-water-predator"],
]);

export function isFishingBait(definition: FishingItemDefinition) {
  return (
    definition.type === fishingBaitType ||
    (definition.type === "fish" && directUseFishAffinity.has(definition.key))
  );
}

const rodImage = "/images/fishing-rod.webp";
const hookImage = "/images/fishing-hook.webp";
const baitImage = "/images/material-placeholder.webp";

export const fishingItems = [
  {
    key: starterRodKey,
    name: "Simple Fishing Rod",
    type: "fishing-rod",
    rarity: "common",
    price: 10,
    sellPrice: null,
    image: rodImage,
    description: "A general-purpose fishing rod.",
    effects: {},
  },
  {
    key: "merchants-rod",
    name: "Merchant's Rod",
    type: "fishing-rod",
    rarity: "uncommon",
    price: 75,
    sellPrice: 37,
    image: rodImage,
    description: "Commercial fish have 1.5× selection weight.",
    effects: { affinity: { kind: "tag", id: "commercial", multiplier: 1.5 } },
  },
  {
    key: "axe-rod",
    name: "Axe Rod",
    type: "fishing-rod",
    rarity: "uncommon",
    price: 100,
    sellPrice: 50,
    image: rodImage,
    description: "+3 Attack Power during aquatic combat only.",
    effects: {},
    combat: { scope: "aquatic", attackPower: 3 },
  },
  {
    key: "reinforced-rod",
    name: "Reinforced Rod",
    type: "fishing-rod",
    rarity: "uncommon",
    price: 125,
    sellPrice: 62,
    image: rodImage,
    description:
      "Meets the reinforced gear requirement of some aquatic creatures.",
    effects: { capabilities: ["reinforced"] },
  },
  {
    key: starterHookKey,
    name: "Iron Hook",
    type: "fishing-hook",
    rarity: "common",
    price: 5,
    sellPrice: null,
    image: hookImage,
    description: "A standard fishing hook.",
    effects: {},
  },
  {
    key: "barbed-hook",
    name: "Barbed Hook",
    type: "fishing-hook",
    rarity: "uncommon",
    price: 40,
    sellPrice: 20,
    image: hookImage,
    description: "Multiplies bite probability by 1.25, up to 100%.",
    effects: { biteMultiplier: 1.25 },
  },
  {
    key: "retention-hook",
    name: "Retention Hook",
    type: "fishing-hook",
    rarity: "uncommon",
    price: 60,
    sellPrice: 30,
    image: hookImage,
    description: "25% chance to preserve bait on a cast.",
    effects: { baitPreservationChance: 0.25 },
  },
  {
    key: "bread-ball",
    name: "Bread Ball",
    type: "fishing-bait",
    price: 1,
    sellPrice: null,
    image: baitImage,
    description: "Doubles bite probability, up to 100%.",
    effects: { biteMultiplier: 2 },
  },
  {
    key: "magnetic-transistor",
    name: "Magnetic Transistor",
    type: "fishing-bait",
    price: 4,
    sellPrice: null,
    image: baitImage,
    description: "Magnetic bait intended to attract Servo Carp.",
    effects: {},
  },
  {
    key: "rot-shrimp",
    name: "Rot Shrimp",
    type: "fishing-bait",
    price: 3,
    sellPrice: null,
    image: baitImage,
    description: "Rotten bait intended to attract Decay Spine.",
    effects: {},
  },
  {
    key: "elemental-flies",
    name: "Elemental Flies",
    type: "fishing-bait",
    price: 5,
    sellPrice: null,
    image: baitImage,
    description: "Elemental creatures have 2× selection weight when eligible.",
    effects: { affinity: { kind: "tag", id: "elemental", multiplier: 2 } },
  },
  {
    key: "amplified-lure",
    name: "Amplified Lure",
    type: "fishing-bait",
    price: 5,
    sellPrice: null,
    image: baitImage,
    description: "Bait for creatures drawn to potent magic.",
    effects: {},
  },
  {
    key: "stalker-rod",
    name: "Stalker Rod",
    type: "fishing-rod",
    rarity: "common",
    price: 20,
    sellPrice: 10,
    image: rodImage,
    description: "Hostile creatures have 3× selection weight.",
    effects: { affinity: { kind: "tag", id: "hostile", multiplier: 3 } },
  },
  {
    key: "grapnel-hook",
    name: "Grapnel Hook",
    type: "fishing-hook",
    rarity: "common",
    price: 15,
    sellPrice: 7,
    image: hookImage,
    description: "Hostile creatures have 3× selection weight.",
    effects: { affinity: { kind: "tag", id: "hostile", multiplier: 3 } },
  },
  {
    key: "hunters-scent",
    name: "Hunter's Scent",
    type: "fishing-bait",
    price: 3,
    sellPrice: null,
    image: baitImage,
    description:
      "Hostile creatures have 9× selection weight and 20% more Attack Power, rounded up.",
    effects: { affinity: { kind: "tag", id: "hostile", multiplier: 9 } },
    enemyAttackMultiplier: 1.2,
  },
  {
    key: "ember-scraps",
    name: "Ember Scraps",
    type: "fishing-bait",
    price: 2,
    sellPrice: null,
    image: baitImage,
    description: "Cinder Minnow and Atomic Crab have 14× selection weight.",
    effects: { affinity: { kind: "tag", id: "shore-hunter", multiplier: 14 } },
  },
  {
    key: "abyssal-chum",
    name: "Abyssal Chum",
    type: "fishing-bait",
    price: 6,
    sellPrice: null,
    image: baitImage,
    description: "Deep-water predators have 12× selection weight.",
    effects: { affinity: { kind: "tag", id: "deep-water", multiplier: 12 } },
  },
  ...ordinaryFish.map(
    ({
      id: key,
      name,
      description,
      rarity,
      image,
      price,
      sellPrice,
      legacyName,
    }): FishingItemDefinition => {
      const tag = directUseFishAffinity.get(key);
      return {
        key,
        name,
        description,
        rarity,
        image,
        price,
        sellPrice,
        legacyName,
        type: "fish",
        effects: {
          affinity: tag ? { kind: "tag", id: tag, multiplier: 1.5 } : undefined,
        },
      };
    },
  ),
] as const satisfies readonly FishingItemDefinition[];

export function getFishingSetupSlot(definition: FishingItemDefinition) {
  return (
    getFishingGearSlot(definition.type) ??
    (isFishingBait(definition) ? "bait" : null)
  );
}

export function getFishingGearSlot(type: string) {
  if (type === "fishing-rod") return "rod";
  if (type === "fishing-hook") return "hook";
  return null;
}
