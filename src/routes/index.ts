import { Router } from "express";

import authRouter, { renderAuthPage } from "./auth";
import gameRouter from "./game";

const router = Router();

// Public homepage
router.get("/", (req, res) => {
  const registering = req.query.view === "register";
  return renderAuthPage(res, { mode: registering ? "register" : "login" });
});

// Application routes
router.use("/", authRouter);
router.use("/game", gameRouter);

export default router;
