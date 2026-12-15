import type { ItemRarity } from "./schema";
import { fishingSpecies } from "../services/fishing";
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
  price: number;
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
    })
  | {
      type: "fish";
      required: boolean;
      legacyName?: string;
      effects: Pick<FishingEffects, "affinity">;
    }
);

export function getFishImage(rarity: ItemRarity) {
  return `/images/${rarity}-fish.webp`;
}

export const alphaFishImages = {
  murkfin: getFishImage("common"),
  glassscale: getFishImage("uncommon"),
  astralKoi: getFishImage("rare"),
} as const;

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
    price: 15,
    sellPrice: null,
    image: baitImage,
    description: "Bait for creatures drawn to potent magic.",
    effects: {},
  },
  {
    key: "murkfin",
    type: "fish",
    required: true,
    legacyName: fishingSpecies.murkfin,
    effects: {
      affinity: { kind: "tag", id: "freshwater-predator", multiplier: 1.5 },
    },
  },
  {
    key: "glassscale",
    type: "fish",
    required: true,
    legacyName: fishingSpecies.glassscale,
    effects: {
      affinity: { kind: "tag", id: "mechanical-predator", multiplier: 1.5 },
    },
  },
  {
    key: "bog-shrimp",
    type: "fish",
    required: false,
    effects: { affinity: { kind: "tag", id: "scavenger", multiplier: 1.5 } },
  },
  {
    key: "frost-goby",
    type: "fish",
    required: false,
    effects: {
      affinity: { kind: "tag", id: "cold-water-predator", multiplier: 1.5 },
    },
  },
] as const satisfies readonly FishingItemDefinition[];

export function getFishingGearSlot(type: string) {
  if (type === "fishing-rod") return "rod";
  if (type === "fishing-hook") return "hook";
  return null;
}
