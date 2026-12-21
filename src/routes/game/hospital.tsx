import { getAuthenticatedPlayer } from "../../middleware/auth";
import { Router } from "express";
import {
  getHealingCost,
  getRevivalCost,
  healPlayer,
  revivePlayer,
} from "../../services/sanctum";
import { formatNumber } from "../../utils/format-number";
import { SanctumPage } from "../../views/pages/game/SanctumPage";
import { renderPage } from "../../views/render";

import { parseFormInteger } from "../../utils/parse-form-integer";

const router = Router();

function sanctumLocation(from: unknown, feedback: Record<string, string> = {}) {
  const query = new URLSearchParams(feedback);
  if (from === "driftwater") query.set("from", from);
  return `/game/hospital${query.size ? `?${query}` : ""}`;
}

// Hospital page
router.get("/", (req, res) => {
  const player = getAuthenticatedPlayer(res);

  const healed = parseFormInteger(req.query.healed) ?? 0;
  const revived = parseFormInteger(req.query.revived);
  let message;

  if (revived !== null) {
    message = `Revived with 1 HP for ${formatNumber(revived)} gold.`;
  } else if (healed > 0) {
    message = `Sanctum restored ${formatNumber(healed)} HP.`;
  } else if (req.query.err === "revive") {
    message = "Revival failed. You must have 0 HP to revive.";
  } else if (req.query.err) {
    message = "Healing failed. Check your HP and gold before trying again.";
  }

  return renderPage(res, {
    title: "Sanctum",
    content: (
      <SanctumPage
        player={player}
        message={message}
        variant={revived !== null || healed > 0 ? "success" : "error"}
        cost={getHealingCost(player.hp, player.maxHp)}
        revivalCost={getRevivalCost(player.gold)}
        fromDriftwater={req.query.from === "driftwater"}
      />
    ),
  });
});

// Heal player
router.post(["/", "/heal"], (req, res) => {
  const healed = healPlayer(getAuthenticatedPlayer(res).id);
  if (healed === null)
    return res.redirect(sanctumLocation(req.query.from, { err: "heal" }));
  if (healed === 0) return res.redirect(sanctumLocation(req.query.from));
  return res.redirect(
    sanctumLocation(req.query.from, { healed: String(healed) }),
  );
});

router.post("/revive", (req, res) => {
  const result = revivePlayer(getAuthenticatedPlayer(res).id);
  if (!result)
    return res.redirect(sanctumLocation(req.query.from, { err: "revive" }));
  return res.redirect(
    sanctumLocation(req.query.from, { revived: String(result.cost) }),
  );
});

export default router;
