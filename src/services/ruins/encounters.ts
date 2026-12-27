import type { EnemyCombatant } from "../combat/battle";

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
  portrait: `/images/ruins-${RuinsEnemyId}.webp`;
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
    portrait: "/images/ruins-vault-scavenger.webp",
    description: "The scavenger winds a strand of copper around one claw.",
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
    portrait: "/images/ruins-fractured-sentinel.webp",
    description: "A red eye flickers behind the cracked faceplate.",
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
    portrait: "/images/ruins-alloy-warden.webp",
    description: "Brass plates slide into place as the warden bars the vault.",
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
    portrait: "/images/ruins-resonance-drone.webp",
    description:
      "A brass ring spins around a blue lens, adjusting with every step you take.",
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
    portrait: "/images/ruins-corrupted-researcher.webp",
    description:
      "Violet light fills the researcher’s spectacles. One hand still works the controls of a dead panel.",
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
    portrait: "/images/ruins-ferrite-sentinel.webp",
    description: "A slit of amber light opens between slabs of ferrite.",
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
    portrait: "/images/ruins-ruptured-specimen.webp",
    description:
      "A broken collar hangs from its neck. The other half is still bolted to the cage.",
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
    portrait: "/images/ruins-containment-wraith.webp",
    description:
      "A pale blue shape peels away from a cracked containment ring.",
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
    portrait: "/images/ruins-hemovore.webp",
    description: "Pale ears twitch at the crunch of sample tubes underfoot.",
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
    portrait: "/images/ruins-phasebound-wraith.webp",
    description:
      "A violet face breaks into shards. They draw together again a few paces closer.",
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
    portrait: "/images/ruins-ferrite-overseer.webp",
    description:
      "Heat pours from the vents in its faceplate. The overseer braces its iron shoulders against the door.",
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
    portrait: "/images/ruins-containment-architect.webp",
    description:
      "Broken rings turn around a porcelain mask. As each gap passes the crystal, a row of runes lights up across the chamber.",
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
