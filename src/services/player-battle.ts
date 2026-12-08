import type { CharacterClass } from "../db/schema";
import { formatPlayerName } from "../utils/format-player-name";
import { simulateBattle, type BattleResult, type Combatant } from "./battle";
import { clampCurrentHp } from "./character-stats";
import { classPassives } from "./class-passives";
import { getEffectiveLoadout } from "./equipment";
import { getAptitudeEffects, type AptitudeRanks } from "./aptitude-effects";

export type PlayerBattleReport = BattleResult & { xpEarned: number };

type BattlePlayer = Parameters<typeof getEffectiveLoadout>[0] &
  AptitudeRanks & {
    name: string;
    hp: number;
    gold: number;
    characterClass: CharacterClass;
  };

function capReward(balance: number, reward: number) {
  return Math.min(reward, Math.max(0, Number.MAX_SAFE_INTEGER - balance));
}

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
      ...stats,
      passive: classPassives[player.characterClass],
      criticalChanceBonus: effects.criticalBonus,
    },
    enemy,
    capReward(player.gold, rewards.gold),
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
