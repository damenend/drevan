import { renderToStaticMarkup } from "react-dom/server";
import { Router } from "express";
import { getAuthenticatedPlayer } from "../../middleware/auth";
import { renderError } from "../../middleware/errors";
import { DAILY_CAST_LIMIT, getDailyCastsUsed } from "../../services/fishing";
import { castFishingLine } from "../../services/fishing-cast";

import {
  DriftwaterResult,
  FishingPage,
} from "../../views/pages/game/FishingPage";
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
    script: "/js/driftwater.js",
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
  const line = req.path === "/";
  const fragmentType = "text/vnd.drevan.driftwater+html";
  if (line) res.vary("Accept");
  const enhanced = line && req.get("Accept") === fragmentType;
  const outcome = castFishingLine(
    getAuthenticatedPlayer(res).id,
    line ? "line" : "net",
  );

  if (outcome?.pending)
    return renderError(res, 409, {
      message: "Resolve your pending fishing encounter before casting again.",
    });

  if (enhanced) {
    if (!outcome) return renderError(res, 404);
    // The enhanced response carries its own result and leaves redirect reports alone.
    return res
      .type(fragmentType)
      .send(renderToStaticMarkup(<DriftwaterResult {...outcome} />));
  }

  if (!outcome?.report) return res.redirect(303, "/game/fishing");
  req.session.fishingReport = outcome.report;
  return res.redirect(303, "/game/fishing?cast=1");
});

export default router;
