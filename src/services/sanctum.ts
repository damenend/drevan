import { and, eq, sql } from "drizzle-orm";
import { db } from "../db";
import { users } from "../db/schema";
import {
  equipmentPlayerFields,
  getEffectiveStats,
} from "./inventory/equipment";

/** Provisional flat fee. Players with less gold surrender only their balance. */
export const REVIVAL_FEE = 10;

/** The quote and transaction use the same per-HP fee and capped revival cost. */
export function getHealingCost(hp: number, maxHp: number) {
  return Math.max(0, maxHp - hp);
}

export function getRevivalCost(gold: number) {
  return Math.min(gold, REVIVAL_FEE);
}

/**
 * Revives a defeated player at 1 HP and charges at most their current gold.
 * The immediate transaction prevents concurrent submissions from charging twice.
 */
export function revivePlayer(userId: number) {
  return db.transaction(
    (tx) => {
      const player = tx
        .select({ gold: users.gold, hp: users.hp })
        .from(users)
        .where(eq(users.id, userId))
        .get();
      if (!player || player.hp !== 0) return null;

      const cost = getRevivalCost(player.gold);
      const revived = tx
        .update(users)
        .set({ hp: 1, gold: sql`${users.gold} - ${cost}` })
        .where(and(eq(users.id, userId), eq(users.hp, 0)))
        .run();

      return revived.changes === 1 ? { cost } : null;
    },
    { behavior: "immediate" },
  );
}

/** Reads HP and XP under the same lock as the heal and its gold charge. */
export function healPlayer(userId: number) {
  return db.transaction(
    (tx) => {
      const filter = eq(users.id, userId);
      const player = tx
        .select({ ...equipmentPlayerFields, hp: users.hp, gold: users.gold })
        .from(users)
        .where(filter)
        .get();
      if (!player || player.hp <= 0) return null;

      const { maxHp } = getEffectiveStats(player, tx);
      const healed = getHealingCost(player.hp, maxHp);
      if (healed === 0) return 0;
      if (player.gold < healed) return null;

      tx.update(users)
        .set({ hp: maxHp, gold: player.gold - healed })
        .where(filter)
        .run();
      return healed;
    },
    { behavior: "immediate" },
  );
}
