import { eq } from "drizzle-orm";
import { db } from "../../db";
import { users } from "../../db/schema";
import {
  APTITUDE_RANK_CAP,
  APTITUDE_UNLOCK_LEVEL,
  aptitudeNames,
  emptyAptitudeRanks,
  type AptitudeRanks,
} from "./aptitude-effects";
import { getProgression } from "./progression";

export const aptitudeRankFields = {
  luck: users.luck,
  dexterity: users.dexterity,
  endurance: users.endurance,
};
export const aptitudePlayerFields = {
  ...aptitudeRankFields,
  aptitudeRevision: users.aptitudeRevision,
};

type AptitudePlayer = AptitudeRanks & {
  exp: number;
  aptitudeRevision: number;
  ruinsTile: number | null;
};

export type AptitudeChange =
  | { kind: "allocate"; revision: number; points: AptitudeRanks }
  | { kind: "reset"; revision: number };

function spent(ranks: AptitudeRanks) {
  return ranks.luck + ranks.dexterity + ranks.endurance;
}

export function getAptitudeBalance(player: AptitudeRanks & { exp: number }) {
  const { level } = getProgression(player.exp);
  const earned = level - 1;
  return { level, earned, available: Math.max(0, earned - spent(player)) };
}

/** Applies the same rules to a review and to the fresh row used for a write. */
export function reviewAptitudeChange(
  player: AptitudePlayer,
  change: AptitudeChange,
) {
  if (player.ruinsTile !== null) return { kind: "in-expedition" } as const;
  const { level, available } = getAptitudeBalance(player);
  if (level < APTITUDE_UNLOCK_LEVEL) return { kind: "locked" } as const;
  if (player.aptitudeRevision !== change.revision)
    return { kind: "stale" } as const;

  if (change.kind === "reset") {
    return {
      kind: "ready",
      ranks: emptyAptitudeRanks,
      count: spent(player),
    } as const;
  }
  const { points } = change;
  if (
    aptitudeNames.some(
      (key) => !Number.isSafeInteger(points[key]) || points[key] < 0,
    )
  ) {
    return { kind: "invalid" } as const;
  }
  if (
    aptitudeNames.some((key) => points[key] > APTITUDE_RANK_CAP - player[key])
  ) {
    return { kind: "cap" } as const;
  }
  const count = spent(points);
  if (count > available) return { kind: "overspend" } as const;
  if (!count) return { kind: "empty" } as const;
  return {
    kind: "ready",
    ranks: {
      luck: player.luck + points.luck,
      dexterity: player.dexterity + points.dexterity,
      endurance: player.endurance + points.endurance,
    },
    count,
  } as const;
}

/** Rejects a stale or in-expedition write even if the review was valid earlier. */
export function saveAptitudeChange(userId: number, change: AptitudeChange) {
  return db.transaction(
    (tx) => {
      const filter = eq(users.id, userId);
      const player = tx
        .select({
          ...aptitudePlayerFields,
          exp: users.exp,
          ruinsTile: users.ruinsTile,
        })
        .from(users)
        .where(filter)
        .get();
      if (!player) return "invalid";
      const review = reviewAptitudeChange(player, change);
      if (review.kind !== "ready") return review.kind;
      if (review.count === 0) return "no-reset";
      tx.update(users)
        .set({ ...review.ranks, aptitudeRevision: player.aptitudeRevision + 1 })
        .where(filter)
        .run();
      return change.kind === "reset" ? "reset" : "allocated";
    },
    { behavior: "immediate" },
  );
}

/** Returns a rank reset and new revision when prospective XP cannot support the build. */
export function reconcileAptitudes(player: AptitudePlayer, exp: number) {
  if (spent(player) > getProgression(exp).level - 1) {
    return {
      ...emptyAptitudeRanks,
      aptitudeRevision: player.aptitudeRevision + 1,
    };
  }
  return {};
}
