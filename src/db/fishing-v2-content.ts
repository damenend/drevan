import type { FishingEcology } from "../services/fishing-ecology";
import type { ItemRarity } from "./schema";

type Creature = FishingEcology["creatures"][number];
type Habitat = FishingEcology["habitats"][number];
type Content = { name: string; description: string; image: string };
type OrdinaryStock = {
  price: number | null;
  sellPrice: number;
  legacyName?: string;
};

export const fishingCatchXp = {
  common: 2,
  uncommon: 5,
  rare: 15,
  epic: 40,
  legendary: 100,
} as const satisfies Record<ItemRarity, number>;

export function getFishImage(rarity: ItemRarity) {
  return `/images/${rarity}-fish.webp`;
}

function ordinary(
  id: string,
  name: string,
  rarity: ItemRarity,
  description: string,
  stock: OrdinaryStock,
  tags: Creature["tags"] = [],
  requirements: Creature["requirements"] = [],
): Creature & Content & OrdinaryStock & { kind: "ordinary" } {
  return {
    id,
    name,
    kind: "ordinary",
    rarity,
    description,
    ...stock,
    tags,
    requirements,
    image: getFishImage(rarity),
    benefitsFromLuck: fishingCatchXp[rarity] >= fishingCatchXp.rare,
  };
}

function encounter(
  id: string,
  name: string,
  kind: "hostile" | "peaceful",
  rarity: ItemRarity,
  description: string,
  tags: Creature["tags"] = [],
  requirements: Creature["requirements"] = [],
  image = kind === "hostile"
    ? "/images/enemy-placeholder.webp"
    : getFishImage(rarity),
): Creature & Content & { kind: "hostile" | "peaceful" } {
  return {
    id,
    name,
    kind,
    rarity,
    description,
    tags: kind === "hostile" ? [...tags, "hostile"] : tags,
    requirements,
    image,
  };
}

export const aetherWhaleArtwork = {
  src: "/images/aether-whale.webp",
  width: 1672,
  height: 941,
  alt: "A whale streaked with blue and violet light swims above a rocky seabed.",
} as const;

const reinforced = [{ kind: "capability", id: "reinforced" }] as const;

export const ordinaryFish = [
  ordinary(
    "murkfin",
    "Murkfin",
    "common",
    "A hardy little fish found in the shallows around Nexaris.",
    { price: 3, sellPrice: 1, legacyName: "Murkfin" },
  ),
  ordinary(
    "glassscale",
    "Glassscale",
    "uncommon",
    "A faint light shows beneath its translucent scales.",
    { price: 8, sellPrice: 3, legacyName: "Glassscale" },
  ),
  ordinary(
    "astral-koi",
    "Astral Koi",
    "rare",
    "Its markings shimmer like distant stars.",
    { price: null, sellPrice: 10, legacyName: "Astral Koi" },
    ["elemental"],
  ),
  ordinary(
    "celestial-salamander",
    "Celestial Salamander",
    "rare",
    "This luminous amphibian hunts small freshwater prey.",
    { price: null, sellPrice: 12 },
    ["freshwater-predator", "elemental"],
  ),
  ordinary(
    "supreme-flounder",
    "Supreme Flounder",
    "epic",
    "An exceptionally large flatfish that keeps to secluded freshwater pools.",
    { price: null, sellPrice: 35 },
    ["commercial"],
  ),
  ordinary(
    "emerald-catfish",
    "Emerald Catfish",
    "uncommon",
    "Long barbels help this emerald fish find prey in murky water.",
    { price: null, sellPrice: 5 },
    ["commercial", "freshwater-predator"],
  ),
  ordinary(
    "bog-shrimp",
    "Bog Shrimp",
    "common",
    "This small crustacean survives in heavily contaminated water.",
    { price: 5, sellPrice: 2 },
  ),
  ordinary(
    "curse-toad",
    "Curse Toad",
    "uncommon",
    "Irregular markings cover its poisonous skin.",
    { price: null, sellPrice: 4 },
    ["poisonous"],
  ),
  ordinary(
    "plague-shrimp",
    "Plague Shrimp",
    "uncommon",
    "It scavenges among decaying organic matter.",
    { price: null, sellPrice: 5 },
    ["scavenger"],
  ),
  ordinary(
    "servo-carp",
    "Servo Carp",
    "rare",
    "This mechanical fish is drawn to magnetic components.",
    { price: null, sellPrice: 18 },
    ["mechanical"],
    [{ kind: "bait", id: "magnetic-transistor" }],
  ),
  ordinary(
    "decay-spine",
    "Decay Spine",
    "rare",
    "This poisonous, spined creature is drawn to decaying aquatic life.",
    { price: null, sellPrice: 15 },
    ["poisonous"],
    [{ kind: "bait", id: "rot-shrimp" }],
  ),
  ordinary(
    "frost-goby",
    "Frost Goby",
    "common",
    "A small fish that thrives in near-freezing water.",
    { price: 8, sellPrice: 3 },
    ["elemental"],
  ),
  ordinary(
    "shade-claw",
    "Shade Claw",
    "rare",
    "This dark-shelled hunter scavenges when live prey is scarce.",
    { price: null, sellPrice: 20 },
    ["scavenger", "cold-water-predator"],
  ),
  ordinary(
    "plasma-squid",
    "Plasma Squid",
    "epic",
    "Brilliant discharges of magical energy light the water around this squid.",
    { price: null, sellPrice: 50 },
    ["commercial", "elemental"],
    reinforced,
  ),
  ordinary(
    "thermal-ray",
    "Thermal Ray",
    "legendary",
    "This rare ray swims in the intense heat around deep geothermal vents.",
    { price: null, sellPrice: 125 },
    ["commercial", "elemental"],
    reinforced,
  ),
];

export const fishingCreatures = [
  ...ordinaryFish,
  encounter(
    "cinder-minnow",
    "Cinder Minnow",
    "hostile",
    "common",
    "A small, hot-tempered fish with glowing fins.",
    ["shore-hunter"],
  ),
  encounter(
    "atomic-crab",
    "Atomic Crab",
    "hostile",
    "common",
    "A scavenger with a shell hardened by industrial runoff.",
    ["shore-hunter"],
  ),
  encounter(
    "sawfish-wraith",
    "Sawfish Wraith",
    "hostile",
    "uncommon",
    "A quick, serrated predator that slices through the bitter current.",
    ["spectral"],
  ),

  encounter(
    "grave-steel-serpent",
    "Grave Steel Serpent",
    "hostile",
    "rare",
    "Metal plates protect this living serpent's heavy coils.",
    ["mechanical-predator", "deep-water"],
  ),
  encounter(
    "ghost-kraken",
    "Ghost Kraken",
    "hostile",
    "epic",
    "This spectral cephalopod darts through frigid water.",
    ["cold-water-predator", "spectral"],
  ),
  encounter(
    "ferrite-leviathan",
    "Ferrite Leviathan",
    "hostile",
    "epic",
    "A colossal machine drives its armored body through the deep.",
    ["mechanical", "deep-water"],
    reinforced,
  ),
  encounter(
    "illusion-fang",
    "Illusion Fang",
    "hostile",
    "epic",
    "Its outline shifts as it closes in on prey.",
    ["predatory", "spectral"],
  ),
  encounter(
    "vortex-hydra",
    "Vortex Hydra",
    "hostile",
    "legendary",
    "Sailors blame this many-headed creature for boats lost in sudden whirlpools.",
    ["deep-water"],
  ),
  encounter(
    "aether-whale",
    "Aether Whale",
    "peaceful",
    "legendary",
    "A living whale glows with natural magic absorbed over a lifetime of feeding.",
    [],
    [{ kind: "bait", id: "amplified-lure" }],
    aetherWhaleArtwork.src,
  ),
];

function habitat(
  id: string,
  name: string,
  description: string,
  baseBiteChance: number,
  halfDepletionCatches: number,
  minimumMultiplier: number,
  weights: Record<string, number>,
): Habitat & Omit<Content, "image"> {
  return {
    id,
    name,
    description,
    baseBiteChance,
    abundance: { halfDepletionCatches, minimumMultiplier },
    population: Object.entries(weights).map(([creatureId, baseWeight]) => ({
      creatureId,
      baseWeight,
    })),
  };
}

export const defaultFishingHabitat = "nexaris-spring";
export const fishingHabitats = [
  habitat(
    "nexaris-spring",
    "Nexaris Spring",
    "Small fish gather in calm freshwater pools near Nexaris. Rarer creatures occasionally break the surface.",
    0.35,
    40,
    0.2,
    {
      murkfin: 64,
      glassscale: 24,
      "astral-koi": 5,
      "celestial-salamander": 3,
      "supreme-flounder": 0.5,
      "emerald-catfish": 12,
      "cinder-minnow": 2,
    },
  ),
  habitat(
    "kinetic-reservoir",
    "Kinetic Reservoir",
    "Industrial runoff and lingering magic sustain both living and mechanical creatures.",
    0.3,
    35,
    0.2,
    {
      "bog-shrimp": 60,
      "curse-toad": 22,
      "plague-shrimp": 18,
      "servo-carp": 6,
      "decay-spine": 5,
      "grave-steel-serpent": 0.3,
      "atomic-crab": 1.5,
    },
  ),
  habitat(
    "desolate-strait",
    "Desolate Strait",
    "Beneath the bitterly cold surface, hardy creatures compete for scarce prey.",
    0.25,
    30,
    0.15,
    {
      "bog-shrimp": 30,
      "plague-shrimp": 24,
      "decay-spine": 6,
      "frost-goby": 45,
      "shade-claw": 8,
      "ghost-kraken": 0.25,
      "sawfish-wraith": 0.8,
      "vortex-hydra": 0.03,
    },
  ),
  habitat(
    "spectral-sea",
    "Spectral Sea",
    "Unstable magical currents and geothermal vents sustain unusual creatures in the depths.",
    0.2,
    25,
    0.15,
    {
      "emerald-catfish": 45,
      "frost-goby": 35,
      "shade-claw": 12,
      "plasma-squid": 4,
      "thermal-ray": 0.6,
      "ferrite-leviathan": 0.12,
      "illusion-fang": 0.15,
      "vortex-hydra": 0.03,
      "aether-whale": 3.5,
    },
  ),
];
