import { createHash } from "node:crypto";
import { renderToStaticMarkup } from "react-dom/server";
import { Router, type Request, type Response } from "express";
import { db } from "../../db";
import { findPlayer, getAuthenticatedPlayer } from "../../middleware/auth";
import { renderError } from "../../middleware/errors";
import { getDriftwater } from "../../presentation/driftwater";
import { castFishingV2 } from "../../services/fishing-v2-cast";
import { loadProductionFishingCatalog } from "../../services/fishing-v2-catalog";
import { resolveAquaticEncounter } from "../../services/fishing-v2-encounters";
import {
  changeFishingSetup,
  recoverStarterFishingGear,
  setFishingTackle,
} from "../../services/fishing-v2-setup";
import { Driftwater, FishingPage } from "../../views/pages/game/FishingPage";
import { renderPage } from "../../views/render";
import { parseFormInteger } from "../../utils/parse-form-integer";

const router = Router();
const path = "/game/fishing";
const fragmentType = "text/vnd.drevan.driftwater+html";

export const fishingFeedback = {
  selected: "Fishing setup saved.",
  unchanged: "That setup is already active.",
  invalid:
    "That fishing request is unavailable. Review your setup and try again.",
  unowned: "You need an available copy of each selected piece of tackle.",
  "session-changed":
    "You signed in again. Review the current fishing state before trying again.",
  stale: "Your fishing state changed. Review it before trying again.",
  refresh:
    "The date, habitat, or setup changed. Review your fishing state before casting.",
  "in-expedition": "Leave The Ruins to fish.",
  "hostile-pending":
    "Resolve the pending encounter before casting or changing your setup.",
  "already-owned": "You already own a fishing rod and hook.",
  affordable: "You can purchase the starter gear you need at Curious Emporium.",
  recovered:
    "The missing starter gear is in your inventory. Select it in Fishing setup.",
  "setup-missing": "Select a rod and hook before casting.",
  "gear-unowned": "You need an available copy of your selected rod and hook.",
  "bait-exhausted":
    "The selected bait is exhausted. Choose another bait, replenish it, or fish unbaited.",
  "revision-exhausted": "Your fishing setup cannot accept further changes.",
  "zero-hp": "Recover HP before engaging. You can still release the creature.",
} as const;

/** The scope follows the session's rotation without exposing its cookie value. */
export function fishingFormScope(req: Request) {
  return createHash("sha256")
    .update("fishing-form:")
    .update(req.sessionID)
    .digest("hex");
}

export function fishingFormMismatch(req: Request) {
  const scope = req.body?.fishingScope;
  if (typeof scope !== "string") return "invalid";
  if (scope !== fishingFormScope(req)) return "session-changed";
}

export function driftwaterRedirect(res: Response, status: string) {
  return res.redirect(
    303,
    `${path}?feedback=${encodeURIComponent(status)}#driftwater-feedback`,
  );
}

function feedback(value: unknown) {
  return typeof value === "string" && Object.hasOwn(fishingFeedback, value)
    ? fishingFeedback[value as keyof typeof fishingFeedback]
    : undefined;
}

function actionResponse(req: Request, res: Response, status: string) {
  res.vary("Accept");
  if (req.get("Accept") !== fragmentType)
    return driftwaterRedirect(res, status);
  const player = findPlayer(getAuthenticatedPlayer(res).id);
  if (!player) return renderError(res, 404);
  return res
    .type(fragmentType)
    .send(
      renderToStaticMarkup(
        <Driftwater
          state={getDriftwater(player)}
          formScope={fishingFormScope(req)}
          message={feedback(status)}
        />,
      ),
    );
}

router.use((_req, res, next) => {
  res.setHeader("Cache-Control", "private, no-store");
  next();
});

router.get("/", (req, res) =>
  renderPage(res, {
    title: "The Driftwater",
    script: "/js/driftwater.js",
    content: (
      <FishingPage
        state={getDriftwater(getAuthenticatedPlayer(res))}
        formScope={fishingFormScope(req)}
        message={feedback(req.query.feedback)}
        focus={req.query.feedback !== undefined}
      />
    ),
  }),
);

router.post(
  ["/", "/encounter", "/habitat", "/setup", "/unbait", "/recover"],
  (req, res, next) => {
    const mismatch = fishingFormMismatch(req);
    if (mismatch) return actionResponse(req, res, mismatch);
    next();
  },
);

router.post("/", (req, res) => {
  const { habitat, revision, day } = req.body ?? {};
  const expectedRevision = parseFormInteger(revision);
  if (
    typeof habitat !== "string" ||
    typeof day !== "string" ||
    expectedRevision === null
  )
    return actionResponse(req, res, "invalid");
  const outcome = castFishingV2(
    db,
    getAuthenticatedPlayer(res).id,
    { habitatId: habitat, expectedRevision, day },
    loadProductionFishingCatalog,
  );
  return actionResponse(req, res, outcome.status);
});

router.post("/encounter", (req, res) => {
  const result = resolveAquaticEncounter(
    db,
    getAuthenticatedPlayer(res).id,
    req.body?.revision,
    req.body?.decision,
  );
  return actionResponse(req, res, result.status ?? "invalid");
});

router.post("/habitat", (req, res) => {
  const habitat = req.body?.habitat;
  const status = changeFishingSetup(
    getAuthenticatedPlayer(res).id,
    req.body?.revision,
    () => (typeof habitat === "string" ? { habitat } : null),
  );
  return driftwaterRedirect(res, status);
});

router.post("/setup", (req, res) =>
  driftwaterRedirect(
    res,
    setFishingTackle(
      getAuthenticatedPlayer(res).id,
      req.body?.revision,
      req.body ?? {},
    ),
  ),
);

router.post("/unbait", (req, res) =>
  driftwaterRedirect(
    res,
    changeFishingSetup(
      getAuthenticatedPlayer(res).id,
      req.body?.revision,
      () => ({ bait: null }),
    ),
  ),
);

router.post("/recover", (_req, res) =>
  driftwaterRedirect(
    res,
    recoverStarterFishingGear(getAuthenticatedPlayer(res).id),
  ),
);

export default router;
