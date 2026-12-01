import { getAuthenticatedPlayer } from "../../middleware/auth";
import { Router } from "express";
import { eq } from "drizzle-orm";
import { db } from "../../db";
import { users } from "../../db/schema";
import { getMaximumHp, getSpentPoints } from "../../services/character-stats";
import {
  getProgression,
  getStatAllocations,
  isAllocationStat,
  MAX_PLAYER_LEVEL,
  type AllocationStat,
} from "../../services/progression";
import { formatNumber } from "../../utils/format-number";
import { parseFormInteger } from "../../utils/parse-form-integer";

const router = Router();

type Allocation = [stat: AllocationStat, points: number];

/** Blank and missing fields spend zero points. Reject the whole form on an invalid entry. */
function parseAllocations(values: unknown): Allocation[] | null {
  if (!values || typeof values !== "object" || Array.isArray(values)) {
    return null;
  }

  const allocations: Allocation[] = [];
  for (const [stat, value] of Object.entries(values)) {
    const points = value === "" ? 0 : parseFormInteger(value);
    if (
      !isAllocationStat(stat) ||
      points === null ||
      points >= MAX_PLAYER_LEVEL
    ) {
      return null;
    }
    if (points > 0) allocations.push([stat, points]);
  }
  return allocations;
}

router.post("/", (req, res) => {
  const { id, ruinsTile } = getAuthenticatedPlayer(res);
  const path = ruinsTile === null ? "/game" : "/game/ruins";
  const reply = (message: string) =>
    res.redirect(303, `${path}?message=${encodeURIComponent(message)}`);
  const stat = req.body?.stat;
  const bulk = req.body?.allocations !== undefined;
  let allocations: Allocation[];
  if (bulk) {
    const parsed =
      stat === undefined ? parseAllocations(req.body.allocations) : null;
    if (!parsed) return reply("Enter whole numbers for the available stats.");
    if (!parsed.length)
      return reply("Enter at least one Attribute Point to allocate.");
    allocations = parsed;
  } else {
    if (!isAllocationStat(stat)) return reply("Choose a stat to increase.");
    allocations = [[stat, 1]];
  }

  const total = allocations.reduce((sum, [, points]) => sum + points, 0);
  const message = db.transaction(
    (tx) => {
      const player = tx
        .select({
          exp: users.exp,
          characterClass: users.characterClass,
          strength: users.strength,
          agility: users.agility,
          intellect: users.intellect,
          fortitude: users.fortitude,
          strengthPoints: users.strengthPoints,
          agilityPoints: users.agilityPoints,
          intellectPoints: users.intellectPoints,
          fortitudePoints: users.fortitudePoints,
          speed: users.speed,
          speedPoints: users.speedPoints,
          ruinsTile: users.ruinsTile,
        })
        .from(users)
        .where(eq(users.id, id))
        .get();
      if (!player) return "Player not found.";
      if (bulk && player.ruinsTile !== null) {
        return "Leave The Ruins to allocate multiple Attribute Points at once.";
      }

      const { unspentPoints } = getProgression(
        player.exp,
        getSpentPoints(player),
      );
      if (unspentPoints === 0) {
        return "You have no Attribute Points to allocate.";
      }
      if (total > unspentPoints) {
        return `You have only ${formatNumber(unspentPoints)} unspent Attribute ${unspentPoints === 1 ? "Point" : "Points"}.`;
      }

      const updates: Partial<Record<`${AllocationStat}Points`, number>> = {};
      for (const [key, points] of allocations) {
        const column = `${key}Points` as const;
        const nextPoints = player[column] + points;
        const nextStat = player[key] + nextPoints;
        const nextValue =
          key === "fortitude" ? getMaximumHp(nextStat) : nextStat;
        if (
          !Number.isSafeInteger(nextPoints) ||
          !Number.isSafeInteger(nextValue)
        ) {
          return "That allocation would exceed a stat limit.";
        }
        updates[column] = nextPoints;
      }

      tx.update(users).set(updates).where(eq(users.id, id)).run();
      if (total === 1) {
        const [[key]] = allocations;
        return `Attribute Point allocated. ${getStatAllocations(player.characterClass)[key].label}.`;
      }
      return `${formatNumber(total)} Attribute Points allocated.`;
    },
    { behavior: "immediate" },
  );

  return reply(message);
});

export default router;
