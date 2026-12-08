import { renderError } from "../../middleware/errors";
import { getAuthenticatedPlayer } from "../../middleware/auth";
import { Router } from "express";
import { eq } from "drizzle-orm";
import { db } from "../../db";
import { users } from "../../db/schema";
import {
  DAILY_CAST_LIMIT,
  getDailyCastsUsed,
  getFishingDate,
} from "../../services/fishing";
import { AdminPage } from "../../views/pages/game/AdminPage";
import { renderPage } from "../../views/render";

import {
  equipmentPlayerFields,
  reconcileEquipment,
} from "../../services/equipment";
import {
  aptitudePlayerFields,
  reconcileAptitudes,
} from "../../services/aptitudes";
import { parseFormInteger } from "../../utils/parse-form-integer";

const router = Router();

router.use((_req, res, next) => {
  if (res.app.locals.adminEnabled !== true) return renderError(res, 403);
  next();
});

const statLabels = {
  exp: "Lifetime XP",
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
        attackPower={player.effectiveStats.attackPower}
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
          hp: users.hp,
          ...equipmentPlayerFields,
          ...aptitudePlayerFields,
          ruinsTile: users.ruinsTile,
        })
        .from(users)
        .where(eq(users.id, id))
        .get();
      if (!player || player.ruinsTile !== null) return false;

      tx.update(users)
        .set({
          ...updates,
          ...(updates.exp !== undefined && {
            ...reconcileEquipment({ ...player, exp: updates.exp }, tx),
            ...reconcileAptitudes(player, updates.exp),
          }),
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
