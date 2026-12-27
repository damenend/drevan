import { simulateBattle as simulate } from "../../src/services/combat/battle";

/** Fixed R2.7b.1 fixture for historical balance commands and paired comparisons. */
export const classPassives = {
  unaligned: undefined,
  melee: { id: "iron-resolve", name: "Iron Resolve", damageReduction: 0.1 },
  ranged: { id: "precision", name: "Precision", criticalChanceBonus: 0.05 },
  caster: {
    id: "arcane-surge",
    name: "Arcane Surge",
    chance: 0.1,
    damageBonus: 0.25,
  },
} as const;

// Keep legacy reporting as well as the legacy probabilities for existing playtests.
export const simulateBattle: typeof simulate = (
  player,
  enemy,
  reward,
  options,
) =>
  simulate(player, enemy, reward, {
    ...options,
    reportNonDamagingSurges: false,
  });
