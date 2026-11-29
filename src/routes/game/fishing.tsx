import { Router } from "express";
import { getAuthenticatedPlayer } from "../../middleware/auth";
import { DAILY_CAST_LIMIT, getDailyCastsUsed } from "../../services/fishing";
import { castFishingLine } from "../../services/fishing-cast";

import { FishingPage } from "../../views/pages/game/FishingPage";
import { renderPage } from "../../views/render";

const router = Router();

// Fishing page
router.get("/", (req, res) => {
  const player = getAuthenticatedPlayer(res);
  const castsUsed = getDailyCastsUsed(
    player.fishingCastsUsed,
    player.fishingCastDate,
  );

  const report = req.query.cast === "1" ? req.session.fishingReport : undefined;
  if (report) delete req.session.fishingReport;

  return renderPage(res, {
    title: "The Driftwater",
    content: (
      <FishingPage
        report={report}
        dailyCastLimit={DAILY_CAST_LIMIT}
        castsRemaining={Math.max(0, DAILY_CAST_LIMIT - castsUsed)}
      />
    ),
  });
});

router.post(["/", "/net"], (req, res) => {
  const result = castFishingLine(
    getAuthenticatedPlayer(res).id,
    req.path === "/" ? "line" : "net",
  );
  if (!result) return res.redirect(303, "/game/fishing");
  req.session.fishingReport = result;
  return res.redirect(303, "/game/fishing?cast=1");
});

export default router;
