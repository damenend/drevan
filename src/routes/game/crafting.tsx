import { Router, type Response } from "express";
import { db } from "../../db";
import { recipes } from "../../db/crafting-catalog";
import { getStackAvailability } from "../../services/inventory/equipment";
import {
  getAuthenticatedPlayer,
  type AuthenticatedPlayer,
} from "../../middleware/auth";
import { getProgression } from "../../services/character/progression";
import { getRecipePreview } from "../../services/crafting/recipes";
import { getEquipmentRequirements } from "../../services/inventory/equipment-rules";
import { CraftingPage } from "../../views/pages/game/CraftingPage";
import { renderPage } from "../../views/render";
import {
  trackRecipe,
  clearTrackedRecipeKey,
  getTrackedRecipeKey,
} from "../../services/crafting/goals";
import { compareEquipment } from "../../presentation/equipment-comparison";
import { CraftingReviewPage } from "../../views/pages/game/CraftingReviewPage";
import {
  craftingReviewForm,
  getCraftingReview,
  latestCraftingReceipt,
  purchaseBuyer,
  reviewCraft,
  type CraftingReview,
} from "../../services/crafting/reviews";
import { finishCraft } from "../../services/crafting/finish";
import {
  itemCollectionSearch,
  itemPageSize,
} from "../../presentation/item-collections";
import { getInventoryCategory } from "../../presentation/items";
import {
  createLesserPotionLookup,
  getPlayerInventory,
} from "../../services/inventory/inventory";

type TrackingResult =
  ReturnType<typeof trackRecipe> | ReturnType<typeof clearTrackedRecipeKey>;

const redirectAfterTracking = (res: Response, result: TrackingResult) => {
  if (result.kind === "player-missing") {
    return res.redirect(303, "/");
  }

  if (result.kind === "in-expedition") {
    return res.redirect(303, "/game/ruins");
  }

  const tracking = result.kind === "invalid-recipe" ? "invalid" : "updated";
  return res.redirect(303, `/game/crafting?tracking=${tracking}`);
};

const router = Router();

const messages = new Map([
  ["invalid", "This crafting request is invalid. Start a new review."],
  [
    "unavailable",
    "This review is unavailable. Check your supplies and start again.",
  ],
  ["expired", "Your form expired. Start a new review."],
  [
    "changed",
    "The recipe or your balances changed. Review the new amounts before crafting.",
  ],
  [
    "protected",
    "A required stack is protected. Check your inventory in The Quarters.",
  ],
  ["missing-ingredients", "You no longer have enough ingredients."],
  ["insufficient-gold", "You need more gold to pay the crafting fee."],
  ["full", "Your inventory cannot hold the whole batch."],
  ["cancelled", "Review cancelled. You kept your gold and ingredients."],
  [
    "failed",
    "The Artificer could not save this request. Check your latest receipt before trying again.",
  ],
]);

function redirectResult(res: Response, result: CraftingReview | string) {
  if (result === "in-expedition") return res.redirect(303, "/game/ruins");
  if (typeof result === "string")
    return res.redirect(
      303,
      "/game/crafting?result=" + result + "#craft-result",
    );
  const page = result.status === "completed" ? "receipt" : "review";
  return res.redirect(
    303,
    "/game/crafting/" + page + "/" + result.id + "#craft-result",
  );
}

router.get("/", (req, res) => {
  const player = getAuthenticatedPlayer(res);
  const buyer = purchaseBuyer(player.id, req.sessionID);
  const message =
    typeof req.query.result === "string"
      ? messages.get(req.query.result)
      : undefined;
  const trackedRecipeKey = getTrackedRecipeKey(db, player.id);
  const { level } = getProgression(player.exp);
  const lesserPotionBase = createLesserPotionLookup();
  const previews = recipes.map(({ key, output }) => {
    const preview = getRecipePreview(
      db,
      player.id,
      key,
      key === trackedRecipeKey,
    );
    const requirements = preview
      ? getEquipmentRequirements(
          preview.output.item,
          level,
          player.characterClass,
        )
      : [];
    const comparisonItem = preview
      ? {
          ...preview.output.item,
          requirements,
        }
      : null;
    const comparison = comparisonItem
      ? compareEquipment(player, comparisonItem, lesserPotionBase)
      : undefined;
    return {
      key,
      name: output.name,
      token: preview?.canCraft ? craftingReviewForm(buyer, key) : undefined,
      tracked: key === trackedRecipeKey,
      preview,
      requirements,
      comparison,
    };
  });

  // Sort only this player's previews. Keep the remaining recipes in catalog order.
  previews.sort((a, b) => Number(b.tracked) - Number(a.tracked));

  return renderPage(res, {
    title: "The Artificer",
    content: (
      <CraftingPage
        previews={previews}
        gold={player.gold}
        latestReceipt={latestCraftingReceipt(buyer)}
        message={message}
        cancelled={req.query.result === "cancelled"}
        trackingResult={
          req.query.tracking === "updated" || req.query.tracking === "invalid"
            ? req.query.tracking
            : undefined
        }
      />
    ),
  });
});

router.post("/track", (req, res) => {
  const player = getAuthenticatedPlayer(res);
  const recipeKey = req.body?.recipeKey;

  if (typeof recipeKey !== "string") {
    return redirectAfterTracking(res, { kind: "invalid-recipe" });
  }

  const result = trackRecipe(db, player.id, recipeKey);

  redirectAfterTracking(res, result);
});

router.post("/clear", (_req, res) => {
  const player = getAuthenticatedPlayer(res);

  const result = clearTrackedRecipeKey(db, player.id);

  redirectAfterTracking(res, result);
});

router.post("/review", (req, res) => {
  const { recipeKey, token } = req.body ?? {};
  if (typeof recipeKey !== "string" || typeof token !== "string")
    return redirectResult(res, "invalid");
  const buyer = purchaseBuyer(getAuthenticatedPlayer(res).id, req.sessionID);
  let result;
  try {
    result = reviewCraft(buyer, recipeKey, token);
  } catch (error) {
    console.error("Could not save crafting review", error);
    return redirectResult(res, "failed");
  }
  return redirectResult(res, result);
});

for (const action of ["confirm", "cancel"] as const) {
  router.post("/" + action, (req, res) => {
    const id = req.body?.reviewId;
    if (typeof id !== "string" || !/^[a-f0-9]{32}$/.test(id))
      return redirectResult(res, "invalid");
    const buyer = purchaseBuyer(getAuthenticatedPlayer(res).id, req.sessionID);
    let result;
    try {
      result = finishCraft(buyer, id, action);
    } catch (error) {
      // A thrown write has already rolled back. Never resubmit the POST on refresh.
      console.error("Crafting transaction failed", error);
      return redirectResult(res, "failed");
    }
    return redirectResult(res, result);
  });
}

// The inventory is sorted by name and can span multiple pages.
function inventoryLink(player: AuthenticatedPlayer, review: CraftingReview) {
  const { output, outputTerms } = review.snapshot;
  const category = getInventoryCategory(outputTerms.type);
  const index = getPlayerInventory(player.id)
    .filter(
      (item) =>
        item.type === category &&
        getStackAvailability(player, item).available > 0,
    )
    .findIndex((item) => item.id === output.itemId);
  return (
    "/game" +
    itemCollectionSearch(
      {
        category,
        eligible: false,
        page: index < 0 ? 1 : Math.floor(index / itemPageSize) + 1,
      },
      { view: "inventory" },
    )
  );
}

router.get(["/review/:id", "/receipt/:id"], (req, res) => {
  const player = getAuthenticatedPlayer(res);
  const buyer = purchaseBuyer(player.id, req.sessionID);
  const id = req.params.id;
  const review =
    typeof id === "string" && /^[a-f0-9]{32}$/.test(id)
      ? getCraftingReview(buyer, id)
      : undefined;
  const receipt = req.path.startsWith("/receipt/");
  if (!review || (receipt && review.status !== "completed"))
    return redirectResult(res, "unavailable");
  if (!receipt && review.status === "completed")
    return redirectResult(res, review);
  const title = receipt ? "Crafting receipt" : "Review craft";
  return renderPage(res, {
    title,
    content: (
      <CraftingReviewPage
        review={review}
        inventory={receipt ? inventoryLink(player, review) : undefined}
      />
    ),
  });
});

export default router;
