import type { CharacterClass } from "../db/schema";
import { formatPlayerName } from "../utils/format-player-name";
import { simulateBattle, type BattleResult, type Combatant } from "./battle";
import { clampCurrentHp, MAX_ATTACK_POWER } from "./character-stats";
import { classPassives } from "./class-passives";
import { getEffectiveLoadout } from "./equipment";
import { capReward } from "./progression";
import { getAptitudeEffects, type AptitudeRanks } from "./aptitude-effects";

export type BattleModifiers = Partial<
  Pick<Combatant, "attackPower" | "defense" | "speed">
>;

export type PlayerBattleReport = BattleResult & { xpEarned: number };

type BattlePlayer = Parameters<typeof getEffectiveLoadout>[0] &
  AptitudeRanks & {
    name: string;
    hp: number;
    gold: number;
    characterClass: CharacterClass;
  };

/**
 * Resolves a fight for a living player using owned equipment from the caller's
 * transaction. Returns the report and player changes. The caller saves the
 * changes together with any encounter-specific state, capping remaining HP
 * after it applies any additional XP awards.
 */
export function resolvePlayerBattle(
  player: BattlePlayer,
  enemy: Combatant,
  rewards: { gold: number; xp: number },
  database: Parameters<typeof getEffectiveLoadout>[1],
  {
    modifiers,
    random,
  }: { modifiers?: BattleModifiers; random?: () => number } = {},
) {
  const {
    stats: { maxHp, ...stats },
    aptitudeGear,
  } = getEffectiveLoadout(player, database);
  const effects = getAptitudeEffects(player, aptitudeGear);
  const result = simulateBattle(
    {
      name: formatPlayerName(player.name),
      hp: clampCurrentHp(player.hp, maxHp),
      attackPower: Math.min(
        MAX_ATTACK_POWER,
        stats.attackPower + (modifiers?.attackPower ?? 0),
      ),
      defense: stats.defense + (modifiers?.defense ?? 0),
      speed: stats.speed + (modifiers?.speed ?? 0),
      passive: classPassives[player.characterClass],
      criticalChanceBonus: effects.criticalBonus,
    },
    enemy,
    capReward(player.gold, rewards.gold),
    { random },
  );
  const xpEarned =
    result.outcome === "win" ? capReward(player.exp, rewards.xp) : 0;
  const exp = player.exp + xpEarned;
  const battle: PlayerBattleReport = { ...result, xpEarned };
  return {
    battle,
    effects,
    changes: {
      hp: battle.playerHp,
      gold: player.gold + battle.goldEarned,
      exp,
    },
  };
}
