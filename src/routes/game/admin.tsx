import { renderError } from "../../middleware/errors";
import { getAuthenticatedPlayer } from "../../middleware/auth";
import { Router } from "express";
import { eq, sql } from "drizzle-orm";
import { db } from "../../db";
import { users } from "../../db/schema";
import {
  getPrimaryAttributes,
  HP_PER_FORTITUDE,
  maximumHp,
} from "../../services/character-stats";
import {
  DAILY_CAST_LIMIT,
  getDailyCastsUsed,
  getFishingDate,
} from "../../services/fishing";
import { AdminPage } from "../../views/pages/game/AdminPage";
import { renderPage } from "../../views/render";

import { getEffectiveStats } from "../../services/equipment";
import { parseFormInteger } from "../../utils/parse-form-integer";

const router = Router();

router.use((_req, res, next) => {
  if (res.app.locals.adminEnabled !== true) return renderError(res, 403);
  next();
});

const statLabels = {
  fortitude: "Base Fortitude",
  strength: "Base Strength",
  agility: "Base Agility",
  intellect: "Base Intellect",
  speed: "Speed",
  defense: "Base Defense",
  gold: "Gold",
  fishing_casts_used: "Fishing casts used today",
} as const;
type EditableStat = keyof typeof statLabels;
const editableStats = Object.keys(statLabels) as EditableStat[];

// Admin page
router.get("/", (req, res) => {
  const message = req.query.message;
  const player = getAuthenticatedPlayer(res);
  const castsUsed = getDailyCastsUsed(
    player.fishingCastsUsed,
    player.fishingCastDate,
  );

  return renderPage(res, {
    title: "Admin",
    content: (
      <AdminPage
        player={player}
        rows={editableStats.map((key) => ({
          key,
          label: statLabels[key],
          value: key === "fishing_casts_used" ? castsUsed : player[key],
          max: key === "fishing_casts_used" ? DAILY_CAST_LIMIT : undefined,
        }))}
        attackPower={getEffectiveStats(player).attackPower}
        fortitude={getPrimaryAttributes(player).fortitude}
        hpPerFortitude={HP_PER_FORTITUDE}
        message={
          message === "err" || message === "success" ? message : undefined
        }
      />
    ),
  });
});

// Update player stats
router.post("/", (req, res) => {
  const requestedChanges = req.body?.stats;

  // Validate submitted data
  if (
    !requestedChanges ||
    typeof requestedChanges !== "object" ||
    Array.isArray(requestedChanges)
  ) {
    return res.redirect("/game/admin?message=err");
  }

  const updates: Partial<Record<EditableStat, number>> = {};

  for (const stat of editableStats) {
    if (!Object.hasOwn(requestedChanges, stat)) continue;

    const parsedValue = parseFormInteger(requestedChanges[stat]);
    if (
      parsedValue === null ||
      (stat === "fishing_casts_used" && parsedValue > DAILY_CAST_LIMIT)
    ) {
      return res.redirect("/game/admin?message=err");
    }

    updates[stat] = parsedValue;
  }

  // Nothing valid to update
  if (Object.keys(updates).length === 0) {
    return res.redirect("/game/admin?message=err");
  }

  const { id } = getAuthenticatedPlayer(res);
  const saved = db.transaction(
    (tx) => {
      const player = tx
        .select({
          fortitude: users.fortitude,
          strengthPoints: users.strengthPoints,
          agilityPoints: users.agilityPoints,
          intellectPoints: users.intellectPoints,
          speedPoints: users.speedPoints,
          maxHp: maximumHp(
            sql`(${updates.fortitude ?? users.fortitude} + ${users.fortitudePoints})`,
          ),
        })
        .from(users)
        .where(eq(users.id, id))
        .get();

      if (!player || !Number.isSafeInteger(player.maxHp)) return false;
      for (const stat of [
        "strength",
        "agility",
        "intellect",
        "speed",
      ] as const) {
        const base = updates[stat];
        if (
          base !== undefined &&
          !Number.isSafeInteger(base + player[`${stat}Points`])
        ) {
          return false;
        }
      }

      tx.update(users)
        .set({
          ...updates,
          hp:
            updates.fortitude !== undefined &&
            updates.fortitude !== player.fortitude
              ? player.maxHp
              : undefined,
          fishing_cast_date:
            updates.fishing_casts_used === undefined
              ? undefined
              : getFishingDate(),
        })
        .where(eq(users.id, id))
        .run();
      return true;
    },
    { behavior: "immediate" },
  );

  return res.redirect(
    saved ? "/game/admin?message=success" : "/game/admin?message=err",
  );
});

export default router;
