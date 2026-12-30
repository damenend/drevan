import { renderError } from "../../middleware/errors";
import { Router } from "express";
import { getAuthenticatedPlayer, requireAuth } from "../../middleware/auth";
import { NexarisPage } from "../../views/pages/game/NexarisPage";
import { ReliquaryPage } from "../../views/pages/game/ReliquaryPage";
import { renderPage } from "../../views/render";
import arenaRouter from "./arena";
import hospitalRouter from "./hospital";
import storeRouter from "./store";
import craftingRouter from "./crafting";
import trainingRouter from "./training";
import inventoryRouter from "./inventory";
import usersRouter from "./users";
import fishingJournalRouter from "./fishing-journal";
import fishingRouter from "./fishing";
import ruinsRouter from "./ruins";
import {
  applyQuartersAptitudes,
  renderQuarters,
  reviewQuartersAptitudes,
} from "./quarters";
import conclaveRouter from "./conclave";

const router = Router();

// Require authentication for all game routes
router.use(requireAuth);
router.use((_req, res, next) => {
  if (getAuthenticatedPlayer(res).expeditionUnsupported)
    return renderError(res, 409);
  next();
});
router.use("/ruins", ruinsRouter);

// An expedition permits only potion use outside its router.
router.use((req, res, next) => {
  if (
    getAuthenticatedPlayer(res).ruinsTile !== null &&
    !(req.method === "POST" && /^\/inventory\/use\/?$/i.test(req.path))
  ) {
    return res.redirect(
      303,
      /^\/aptitudes\//i.test(req.path)
        ? "/game/ruins?message=Leave+The+Ruins+to+change+aptitudes."
        : "/game/ruins?message=Leave+The+Ruins+to+visit+Nexaris+locations.",
    );
  }
  next();
});

router.get("/", renderQuarters);
router.post("/aptitudes/review", reviewQuartersAptitudes);
router.post("/aptitudes/apply", applyQuartersAptitudes);

// Location directory
router.get("/nexaris", (req, res) => {
  const message =
    typeof req.query.message === "string" ? req.query.message : undefined;
  return renderPage(res, {
    title: "Nexaris",
    content: <NexarisPage message={message} />,
  });
});

// Lore library
router.get("/reliquary", (_req, res) => {
  return renderPage(res, {
    title: "The Reliquary",
    content: <ReliquaryPage />,
  });
});

// Game locations
router.use("/arena", arenaRouter);
router.use("/training", trainingRouter);
router.use("/hospital", hospitalRouter);
router.use("/store", storeRouter);
router.use("/crafting", craftingRouter);
router.use("/inventory", inventoryRouter);
router.use("/users", usersRouter);
router.use("/fishing", fishingRouter);
router.use("/fishing-journal", fishingJournalRouter);
router.use("/conclave", conclaveRouter);

export default router;
