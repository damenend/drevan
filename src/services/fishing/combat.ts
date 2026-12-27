import type { Combatant } from "../combat/battle";
import type { BattleModifiers } from "../character/stats";

/** Builds the aquatic-only fight inputs shared by cast commitments and balance runs. */
export function getAquaticCombatEffects(
  enemy: Combatant,
  enemyAttackMultiplier = 1,
  rod?: BattleModifiers,
  hook?: BattleModifiers,
) {
  return {
    enemy: {
      ...enemy,
      attackPower: Math.ceil(enemy.attackPower * enemyAttackMultiplier),
    },
    enemyAttackMultiplier,
    playerModifiers: {
      attackPower: (rod?.attackPower ?? 0) + (hook?.attackPower ?? 0),
    },
  };
}
