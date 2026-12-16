import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { renderToStaticMarkup } from "react-dom/server";
import { Router, type Request, type Response } from "express";
import { getSessionSecret } from "../../config/runtime";
import { db } from "../../db";
import { defaultFishingHabitat } from "../../db/fishing-v2-content";
import {
  type AuthenticatedPlayer,
  findPlayer,
  getAuthenticatedPlayer,
} from "../../middleware/auth";
import { renderError } from "../../middleware/errors";
import { getDriftwater } from "../../presentation/driftwater";
import {
  castFishingV2,
  getFishingCastState,
} from "../../services/fishing-v2-cast";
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
  "habitat-changed": "Habitat changed.",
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

type CastState = NonNullable<ReturnType<typeof getFishingCastState>>;

/** Authorizes presentation for one receipt and fishing state within this login. */
function resultContext(
  req: Request,
  revision: number,
  receiptRevision: number,
  day: string,
  habitat: string,
) {
  return createHmac("sha256", getSessionSecret())
    .update(
      JSON.stringify([
        "driftwater-result",
        req.sessionID,
        revision,
        receiptRevision,
        day,
        habitat,
      ]),
    )
    .digest("hex");
}

function matchesResult(req: Request, token: unknown, state: CastState) {
  const receipt = state.latestReceipt;
  const habitat = state.habitatId ?? defaultFishingHabitat;
  if (
    !receipt ||
    receipt.setup.habitatId !== habitat ||
    typeof token !== "string" ||
    !/^[a-f0-9]{64}$/.test(token)
  )
    return false;
  return timingSafeEqual(
    Buffer.from(token, "hex"),
    Buffer.from(
      resultContext(
        req,
        state.revision,
        receipt.revision,
        receipt.day,
        habitat,
      ),
      "hex",
    ),
  );
}

export function driftwaterRedirect(
  res: Response,
  status: string,
  result?: string,
) {
  const query = new URLSearchParams({ feedback: status });
  if (result) query.set("result", result);
  return res.redirect(303, `${path}?${query}#driftwater-feedback`);
}

function feedback(value: unknown) {
  return typeof value === "string" && Object.hasOwn(fishingFeedback, value)
    ? fishingFeedback[value as keyof typeof fishingFeedback]
    : undefined;
}

function driftwaterProps(
  req: Request,
  player: AuthenticatedPlayer,
  token: unknown,
  status: unknown,
) {
  const state = getDriftwater(player, (current) =>
    matchesResult(req, token, current),
  );
  const result =
    !state.pending && state.receipt && typeof token === "string"
      ? token
      : undefined;
  const receipt = state.pending ? state.receipt : null;
  // A recovery GET can show only the result this specific form could commit.
  const recoveryResult = receipt
    ? resultContext(
        req,
        state.revision,
        receipt.revision,
        receipt.day,
        receipt.setup.habitatId,
      )
    : state.canCast
      ? resultContext(
          req,
          state.revision + 1,
          state.revision + 1,
          state.day,
          state.habitat.id,
        )
      : undefined;
  return {
    state,
    formScope: fishingFormScope(req),
    result,
    recoveryHref: recoveryResult ? `${path}?result=${recoveryResult}` : path,
    message: feedback(status),
  };
}

function actionResponse(
  req: Request,
  res: Response,
  status: string,
  result?: string,
) {
  res.vary("Accept");
  if (req.get("Accept") !== fragmentType)
    return driftwaterRedirect(res, status, result);
  const player = findPlayer(getAuthenticatedPlayer(res).id);
  if (!player) return renderError(res, 404);
  return res
    .type(fragmentType)
    .send(
      renderToStaticMarkup(
        <Driftwater {...driftwaterProps(req, player, result, status)} />,
      ),
    );
}

/** The current receipt can be carried across a tackle change, but not a habitat change. */
function setupResponse(
  req: Request,
  res: Response,
  change: (userId: number) => string,
  changingHabitat = false,
) {
  const { id } = getAuthenticatedPlayer(res);
  const state = getFishingCastState(db, id);
  const receipt =
    state && matchesResult(req, req.body?.result, state)
      ? state.latestReceipt
      : null;
  const status = change(id);
  const changed = status === "selected";
  const result =
    state && receipt && !(changingHabitat && changed)
      ? resultContext(
          req,
          state.revision + Number(changed),
          receipt.revision,
          receipt.day,
          receipt.setup.habitatId,
        )
      : undefined;
  return driftwaterRedirect(
    res,
    changingHabitat && changed ? "habitat-changed" : status,
    result,
  );
}

router.use((_req, res, next) => {
  res.setHeader("Cache-Control", "private, no-store");
  next();
});

router.get("/", (req, res) => {
  const props = driftwaterProps(
    req,
    getAuthenticatedPlayer(res),
    req.query.result,
    req.query.feedback,
  );
  return renderPage(res, {
    title: "The Driftwater",
    script: "/js/driftwater.js",
    content: (
      <FishingPage
        {...props}
        focus={Boolean(
          props.message || props.result || req.query.feedback === "dismissed",
        )}
      />
    ),
  });
});

router.post(
  ["/", "/encounter", "/habitat", "/setup", "/unbait", "/recover", "/dismiss"],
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
  const receipt = "receipt" in outcome ? outcome.receipt : undefined;
  const result =
    receipt &&
    resultContext(
      req,
      receipt.revision,
      receipt.revision,
      receipt.day,
      receipt.setup.habitatId,
    );
  return actionResponse(req, res, outcome.status, result);
});

router.post("/encounter", (req, res) => {
  const result = resolveAquaticEncounter(
    db,
    getAuthenticatedPlayer(res).id,
    req.body?.revision,
    req.body?.decision,
  );
  const status = result.status ?? "invalid";
  const revision = parseFormInteger(req.body?.revision);
  const receipt =
    status === "resolved" || status === "replay"
      ? getFishingCastState(db, getAuthenticatedPlayer(res).id)?.latestReceipt
      : undefined;
  const context =
    receipt && receipt.revision === revision
      ? resultContext(
          req,
          revision,
          revision,
          receipt.day,
          receipt.setup.habitatId,
        )
      : undefined;
  return actionResponse(req, res, status, context);
});

router.post("/dismiss", (req, res) => actionResponse(req, res, "dismissed"));

router.post("/habitat", (req, res) => {
  const habitat = req.body?.habitat;
  return setupResponse(
    req,
    res,
    (id) =>
      changeFishingSetup(id, req.body?.revision, () =>
        typeof habitat === "string" ? { habitat } : null,
      ),
    true,
  );
});

router.post("/setup", (req, res) =>
  setupResponse(req, res, (id) =>
    setFishingTackle(id, req.body?.revision, req.body ?? {}),
  ),
);

router.post("/unbait", (req, res) =>
  setupResponse(req, res, (id) =>
    changeFishingSetup(id, req.body?.revision, () => ({ bait: null })),
  ),
);

router.post("/recover", (req, res) =>
  setupResponse(req, res, recoverStarterFishingGear),
);

export default router;
