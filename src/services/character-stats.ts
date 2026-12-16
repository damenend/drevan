import { getProgression } from "./progression";

// Leave room for critical and passive damage bonuses in integer calculations.
export const MAX_ATTACK_POWER = Math.floor(Number.MAX_SAFE_INTEGER / 2);
export const STARTING_HP = 25;
const STARTING_ATTACK_POWER = 10;

export function getNaturalStats(exp: number) {
  const levelsGained = getProgression(exp).level - 1;
  return {
    attackPower: STARTING_ATTACK_POWER + levelsGained,
    maxHp: STARTING_HP + 3 * levelsGained,
    speed: 5,
    defense: 0,
  };
}

/** Keep remaining HP on a level or equipment change, capped by the new maximum. */
export function clampCurrentHp(hp: number, maxHp: number) {
  return Math.max(0, Math.min(hp, maxHp));
}

type BattleStats = Pick<
  ReturnType<typeof getNaturalStats>,
  "attackPower" | "defense" | "speed"
>;
export type BattleModifiers = Partial<BattleStats>;

/** Applies contextual modifiers to the inputs of one fight. */
export function applyBattleModifiers(
  stats: BattleStats,
  modifiers?: BattleModifiers,
): BattleStats {
  return {
    attackPower: Math.min(
      MAX_ATTACK_POWER,
      stats.attackPower + (modifiers?.attackPower ?? 0),
    ),
    defense: stats.defense + (modifiers?.defense ?? 0),
    speed: stats.speed + (modifiers?.speed ?? 0),
  };
}
