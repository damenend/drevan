import { eq } from "drizzle-orm";
import { db } from "../db";
import { users } from "../db/schema";
import { getMaximumHp, getSpentPoints } from "./character-stats";

const refundedAllocations = {
  strengthPoints: 0,
  agilityPoints: 0,
  intellectPoints: 0,
  fortitudePoints: 0,
  speedPoints: 0,
};

type ResetPlayer = Pick<
  typeof users.$inferSelect,
  keyof typeof refundedAllocations | "fortitude" | "hp"
>;

/** Previews the refund and HP cap using the same rule as the update. */
export function getAttributeReset(player: ResetPlayer) {
  const maxHp = getMaximumHp(player.fortitude);
  return {
    spentPoints: getSpentPoints(player),
    maxHp,
    hp: Math.min(player.hp, maxHp),
    preview: [
      player.strengthPoints,
      player.agilityPoints,
      player.intellectPoints,
      player.fortitudePoints,
      player.speedPoints,
      player.fortitude,
      player.hp,
    ].join(":"),
  };
}

/** Clears allocations and caps HP if the confirmed preview is still current. */
export function resetAttributes(userId: number, confirmedPreview: unknown) {
  const playerFilter = eq(users.id, userId);
  return db.transaction(
    (tx) => {
      const player = tx
        .select({
          strengthPoints: users.strengthPoints,
          agilityPoints: users.agilityPoints,
          intellectPoints: users.intellectPoints,
          fortitudePoints: users.fortitudePoints,
          speedPoints: users.speedPoints,
          fortitude: users.fortitude,
          hp: users.hp,
          ruinsTile: users.ruinsTile,
        })
        .from(users)
        .where(playerFilter)
        .get();
      if (!player || player.ruinsTile !== null) return "unavailable";

      const { spentPoints, hp, preview } = getAttributeReset(player);
      if (spentPoints === 0) return "empty";
      if (confirmedPreview !== preview) return "stale";

      const update = tx
        .update(users)
        .set({ ...refundedAllocations, hp })
        .where(playerFilter)
        .run();
      return update.changes === 1 ? "success" : "unavailable";
    },
    { behavior: "immediate" },
  );
}
