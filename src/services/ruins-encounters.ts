import type { EnemyCombatant } from "./battle";

export type RuinsEnemyId =
  | "vault-scavenger"
  | "fractured-sentinel"
  | "alloy-warden"
  | "resonance-drone"
  | "corrupted-researcher"
  | "ferrite-sentinel"
  | "ruptured-specimen"
  | "containment-wraith"
  | "hemovore"
  | "phasebound-wraith"
  | "ferrite-overseer"
  | "containment-architect";

export type RuinsEncounterClass = "Rare" | "Elite" | "Boss";

export type RuinsEncounter = {
  enemyId: RuinsEnemyId;
  enemy: EnemyCombatant;
  portrait?: string;
  classification?: RuinsEncounterClass;
  goldReward: { min: number; max: number };
  xpReward: number;
  trainingLevel: number;
  description: string;
};

export const ruinsEncounterDefinitions: Readonly<
  Record<RuinsEnemyId, RuinsEncounter>
> = {
  "vault-scavenger": {
    enemyId: "vault-scavenger",
    enemy: {
      name: "Vault Scavenger",
      hp: 18,
      attackPower: 4,
      speed: 4,
      defense: 0,
    },
    xpReward: 30,
    goldReward: { min: 25, max: 35 },
    trainingLevel: 3,
    description:
      "Claws rake through a heap of wiring. The scavenger pauses when you draw near.",
  },
  "fractured-sentinel": {
    enemyId: "fractured-sentinel",
    enemy: {
      name: "Fractured Sentinel",
      hp: 24,
      attackPower: 5,
      speed: 5,
      defense: 2,
    },
    xpReward: 40,
    goldReward: { min: 35, max: 45 },
    trainingLevel: 4,
    description:
      "The damaged sentinel turns with a scrape of metal. Its red eye follows you.",
  },
  "alloy-warden": {
    enemyId: "alloy-warden",
    enemy: {
      name: "Alloy Warden",
      hp: 28,
      attackPower: 6,
      speed: 6,
      defense: 2,
    },
    xpReward: 50,
    goldReward: { min: 45, max: 55 },
    trainingLevel: 5,
    description:
      "The warden stands before the buried vault. Its armor shifts as it turns toward you.",
  },
  "resonance-drone": {
    enemyId: "resonance-drone",
    enemy: {
      name: "Resonance Drone",
      hp: 23,
      attackPower: 7,
      speed: 12,
      defense: 1,
    },
    xpReward: 50,
    goldReward: { min: 42, max: 52 },
    trainingLevel: 10,
    description: "A dented instrument drone darts between broken conduits.",
  },
  "corrupted-researcher": {
    enemyId: "corrupted-researcher",
    enemy: {
      name: "Corrupted Researcher",
      hp: 31,
      attackPower: 9,
      speed: 7,
      defense: 3,
    },
    xpReward: 55,
    goldReward: { min: 46, max: 56 },
    trainingLevel: 10,
    description:
      "A figure in a stained lab coat turns from a dark instrument panel.",
  },
  "ferrite-sentinel": {
    enemyId: "ferrite-sentinel",
    enemy: {
      name: "Ferrite Sentinel",
      hp: 40,
      attackPower: 8,
      speed: 4,
      defense: 12,
    },
    xpReward: 65,
    goldReward: { min: 53, max: 63 },
    trainingLevel: 10,
    description:
      "Layers of ferrite plating scrape as the sentinel leaves its station.",
  },
  "ruptured-specimen": {
    enemyId: "ruptured-specimen",
    enemy: {
      name: "Ruptured Specimen",
      hp: 32,
      attackPower: 12,
      speed: 6,
      defense: 2,
      ability: "frenzy",
    },
    xpReward: 70,
    goldReward: { min: 56, max: 66 },
    trainingLevel: 10,
    description: "The specimen charges through the remains of a holding cage.",
  },
  "containment-wraith": {
    enemyId: "containment-wraith",
    enemy: {
      name: "Containment Wraith",
      hp: 28,
      attackPower: 10,
      speed: 8,
      defense: 2,
      criticalChanceBonus: 0.1,
    },
    xpReward: 65,
    goldReward: { min: 53, max: 63 },
    trainingLevel: 10,
    description:
      "A wavering outline pulls loose from a cracked containment ring.",
  },
  hemovore: {
    enemyId: "hemovore",
    enemy: {
      name: "Hemovore",
      hp: 36,
      attackPower: 9,
      speed: 6,
      defense: 4,
      ability: "regeneration",
    },
    xpReward: 70,
    goldReward: { min: 56, max: 66 },
    trainingLevel: 10,
    description:
      "A pale creature crouches beside a bank of shattered sample tubes.",
  },
  "phasebound-wraith": {
    enemyId: "phasebound-wraith",
    classification: "Rare",
    enemy: {
      name: "Phasebound Wraith",
      hp: 30,
      attackPower: 10,
      speed: 10,
      defense: 3,
      criticalChanceBonus: 0.15,
    },
    xpReward: 80,
    goldReward: { min: 65, max: 80 },
    trainingLevel: 10,
    description:
      "A translucent figure flickers in and out of the passage, scattering glassy fragments as it moves.",
  },
  "ferrite-overseer": {
    enemyId: "ferrite-overseer",
    classification: "Elite",
    enemy: {
      name: "Ferrite Overseer",
      hp: 48,
      attackPower: 10,
      speed: 5,
      defense: 12,
    },
    xpReward: 90,
    goldReward: { min: 75, max: 90 },
    trainingLevel: 10,
    description:
      "The overseer braces its ferrite plating across a scarred chassis and waits for you to approach.",
  },
  "containment-architect": {
    enemyId: "containment-architect",
    classification: "Boss",
    enemy: {
      name: "The Containment Architect",
      hp: 65,
      attackPower: 13,
      speed: 5,
      defense: 6,
      ability: "frenzy",
    },
    xpReward: 150,
    goldReward: { min: 120, max: 150 },
    trainingLevel: 10,
    description:
      "The facility’s custodian stands amid shattered containment rings. Their runes pulse through its frame.",
  },
};

export const ruinsEnemies = Object.values(ruinsEncounterDefinitions);
export function getRuinsEncounter(enemyId: RuinsEnemyId) {
  return ruinsEncounterDefinitions[enemyId];
}

/** Catalog keys are saved on visits. Combat stats and rewards must be valid integers. */
export function validateRuinsEncounter(id: string, encounter: RuinsEncounter) {
  const { enemy, goldReward, xpReward, trainingLevel, description } = encounter;
  if (
    id !== encounter.enemyId ||
    !/^[a-z]+(-[a-z]+)*$/.test(id) ||
    !enemy.name.trim() ||
    !description.trim() ||
    ![enemy.hp, enemy.attackPower, enemy.speed, trainingLevel].every(
      (value) => Number.isSafeInteger(value) && value > 0,
    ) ||
    ![enemy.defense, goldReward.min, goldReward.max, xpReward].every(
      (value) => Number.isSafeInteger(value) && value >= 0,
    ) ||
    goldReward.min > goldReward.max ||
    (enemy.criticalChanceBonus !== undefined &&
      !(enemy.criticalChanceBonus >= 0 && enemy.criticalChanceBonus <= 1))
  ) {
    throw new Error(`Invalid Ruins encounter ${id}`);
  }
}

for (const [id, encounter] of Object.entries(ruinsEncounterDefinitions)) {
  validateRuinsEncounter(id, encounter);
}
