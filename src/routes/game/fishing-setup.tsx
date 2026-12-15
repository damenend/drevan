import { Router, type Response } from "express";
import { getAuthenticatedPlayer } from "../../middleware/auth";
import {
  recoverStarterFishingGear,
  setFishingSelection,
} from "../../services/fishing-v2-setup";

export const fishingSetupFeedback = {
  selected: "Fishing setup saved.",
  unchanged: "That selection is already active.",
  invalid: "Choose a valid fishing item.",
  unowned: "You need an available copy of that fishing item.",
  stale: "Your fishing setup changed. Review your selections and try again.",
  "in-expedition": "Leave The Ruins to change your fishing setup.",
  "hostile-pending":
    "Resolve your pending fishing encounter before changing your setup.",
  "already-owned": "You already own a fishing rod and hook.",
  affordable: "You can purchase the starter gear you need at Curious Emporium.",
  recovered: "The missing starter gear is in your inventory. Select it below.",
} as const;

const router = Router();

function redirectToSetup(
  res: Response,
  status: keyof typeof fishingSetupFeedback,
) {
  return res.redirect(303, `/game?fishingSetup=${status}#fishing-setup-result`);
}

router.post("/", (req, res) => {
  return redirectToSetup(
    res,
    setFishingSelection(
      getAuthenticatedPlayer(res).id,
      req.body?.slot,
      req.body?.itemId,
      req.body?.revision,
    ),
  );
});

router.post("/recover", (_req, res) => {
  return redirectToSetup(
    res,
    recoverStarterFishingGear(getAuthenticatedPlayer(res).id),
  );
});

export default router;
