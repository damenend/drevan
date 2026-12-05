import { Router } from "express";
import { rateLimit } from "express-rate-limit";

import { handleRateLimit } from "../middleware/errors";
import authRouter, { renderAuthPage } from "./auth";
import gameRouter from "./game";

const router = Router();
const limitHomepage = rateLimit({
  windowMs: 60_000,
  limit: 120,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: handleRateLimit,
});

// Public homepage
router.get("/", limitHomepage, (req, res) => {
  const registering = req.query.view === "register";
  return renderAuthPage(res, { mode: registering ? "register" : "login" });
});

// Application routes
router.use("/", authRouter);
router.use("/game", gameRouter);

export default router;
