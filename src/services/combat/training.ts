import { aptitudeRankFields } from "../character/aptitudes";
import { eq } from "drizzle-orm";
import { db } from "../../db";
import { users } from "../../db/schema";
import { createTrainingDummy } from "./battle";
import { clampCurrentHp } from "../character/stats";
import {
  equipmentPlayerFields,
  getEffectiveStats,
} from "../inventory/equipment";
import { resolvePlayerBattle, type PlayerBattleReport } from "./player-battle";
import { hasPendingAquaticEncounter } from "../fishing/encounters";
import { getProgression } from "../character/progression";

export type TrainingBattle = PlayerBattleReport & {
  gainedLevel: number | null;
  aptitudePointsEarned?: number;
};

/**
 * Fights a validated training dummy level using the player's current
 * equipment and HP. Saves the result atomically, or returns null if the player
 * cannot fight.
 *
 * @param level - A whole number from 1 through MAX_TRAINING_LEVEL.
 */
export function trainAgainstDummy(
  playerId: number,
  level: number,
  database = db,
): TrainingBattle | null {
  const enemy = createTrainingDummy(level);
  const reward = level * 10;

  return database.transaction(
    (tx) => {
      const player = tx
        .select({
          ...equipmentPlayerFields,
          ...aptitudeRankFields,
          name: users.name,
          hp: users.hp,
          gold: users.gold,
        })
        .from(users)
        .where(eq(users.id, playerId))
        .get();
      if (!player || player.hp <= 0 || hasPendingAquaticEncounter(tx, playerId))
        return null;

      const { battle, changes } = resolvePlayerBattle(
        player,
        enemy,
        { gold: reward, xp: reward },
        tx,
      );
      const { maxHp } = getEffectiveStats({ ...player, exp: changes.exp }, tx);
      const hp = clampCurrentHp(changes.hp, maxHp);
      tx.update(users)
        .set({ ...changes, hp })
        .where(eq(users.id, player.id))
        .run();

      const newLevel = getProgression(changes.exp).level;
      const levelsGained = newLevel - getProgression(player.exp).level;
      return {
        ...battle,
        gainedLevel: levelsGained > 0 ? newLevel : null,
        ...(levelsGained > 0 && { aptitudePointsEarned: levelsGained }),
      };
    },
    { behavior: "immediate" },
  );
}
