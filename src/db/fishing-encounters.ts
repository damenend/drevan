import type { Combatant } from "../services/combat/battle";
import type { DirectModifier } from "../services/inventory/equipment-stats";
import type { ItemRarity } from "./schema";

function profile(
  level: number,
  hp: number,
  attackPower: number,
  defense: number,
  speed: number,
  xp: number,
  gold: number,
  firstWinXp: number,
  criticalChanceBonus = 0,
) {
  return {
    level,
    enemy: { hp, attackPower, defense, speed, criticalChanceBonus },
    xp,
    gold,
    firstWinXp,
  };
}

export const aquaticProfiles = {
  "cinder-minnow": profile(3, 20, 5, 0, 5, 42, 33, 15),
  "atomic-crab": profile(5, 25, 6, 9, 4, 70, 57, 25),
  "sawfish-wraith": profile(8, 33, 10, 3, 7, 115, 98, 35),
  "grave-steel-serpent": profile(10, 40, 12, 16, 5, 155, 130, 45),
  "ghost-kraken": profile(20, 64, 20, 5, 10, 310, 240, 80),
  "illusion-fang": profile(30, 89, 29, 8, 7, 485, 380, 120, 0.17),
  "ferrite-leviathan": profile(40, 140, 38, 10, 5, 675, 520, 160),
  "vortex-hydra": profile(50, 159, 47, 13, 8, 950, 650, 200, 0.08),
} satisfies Record<
  string,
  {
    level: number;
    enemy: Omit<Combatant, "name">;
    xp: number;
    gold: number;
    firstWinXp: number;
  }
>;

type Signature = {
  creatureId: keyof typeof aquaticProfiles;
  chance: number;
  key: string;
  name: string;
  type: "weapon" | "armor" | "accessory";
  rarity: ItemRarity;
  sellPrice: number;
  level: number;
  effect: DirectModifier;
  effectValue: number;
  description: string;
  image: string;
};
export const aquaticSignatures = [
  {
    creatureId: "grave-steel-serpent",
    chance: 0.35,
    sellPrice: 50,
    key: "grave-steel-gauntlets",
    name: "Grave Steel Gauntlets",
    type: "accessory",
    rarity: "rare",
    level: 10,
    effect: "defense",
    effectValue: 5,
    description: "Armored gauntlets worn in the accessory slot.",
    image: "/images/accessory-placeholder.webp",
  },
  {
    creatureId: "ghost-kraken",
    chance: 0.42,
    sellPrice: 100,
    key: "krakens-grasp",
    name: "Kraken's Grasp",
    type: "accessory",
    rarity: "epic",
    level: 20,
    effect: "attack_power",
    effectValue: 5,
    description: "A tentacled charm that tightens around the wrist.",
    image: "/images/accessory-placeholder.webp",
  },
  {
    creatureId: "illusion-fang",
    chance: 0.52,
    sellPrice: 125,
    key: "illusion-fangblade",
    name: "Illusion Fangblade",
    type: "weapon",
    rarity: "epic",
    level: 30,
    effect: "max_hp",
    effectValue: 30,
    description: "A blade that cloaks its wielder in a protective shimmer.",
    image: "/images/rusted-sword.webp",
  },
  {
    creatureId: "ferrite-leviathan",
    chance: 0.62,
    sellPrice: 150,
    key: "ferrite-carapace",
    name: "Ferrite Carapace",
    type: "armor",
    rarity: "epic",
    level: 40,
    effect: "max_hp",
    effectValue: 24,
    description: "A reinforced carapace fashioned from the Leviathan's hull.",
    image: "/images/worn-leather-armor.webp",
  },
  {
    creatureId: "vortex-hydra",
    chance: 0.75,
    sellPrice: 175,
    key: "vortex-hydra-helm",
    name: "Vortex Hydra Helm",
    type: "armor",
    rarity: "legendary",
    level: 50,
    effect: "attack_power",
    effectValue: 8,
    description: "A scaled helm that lends the Hydra’s ferocity to its wearer.",
    image: "/images/worn-leather-armor.webp",
  },
] as const satisfies readonly Signature[];

export const aetherWhaleXp = { first: 500, repeat: 100 };
