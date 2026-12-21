import type { NotificationVariant } from "../../views/components/Notification";
import { createHash } from "node:crypto";
import type { Request, Response } from "express";

export const driftwaterPath = "/game/fishing";

const fishingFeedback = {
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

export function driftwaterRedirect(
  res: Response,
  status: string,
  result?: string,
) {
  const query = new URLSearchParams({ feedback: status });
  if (result) query.set("result", result);
  return res.redirect(303, `${driftwaterPath}?${query}#driftwater-feedback`);
}

export function readFishingFeedback(value: unknown) {
  return typeof value === "string" && Object.hasOwn(fishingFeedback, value)
    ? fishingFeedback[value as keyof typeof fishingFeedback]
    : undefined;
}

export function fishingFeedbackVariant(status: unknown): NotificationVariant {
  switch (status) {
    case "selected":
    case "habitat-changed":
    case "recovered":
      return "success";
    case "unchanged":
    case "already-owned":
    case "affordable":
      return "info";
    case "invalid":
    case "revision-exhausted":
      return "error";
    default:
      return "warning";
  }
}
