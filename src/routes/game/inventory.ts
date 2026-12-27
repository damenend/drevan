import { Router, type Request, type Response } from "express";
import { getAuthenticatedPlayer } from "../../middleware/auth";
import {
  itemCollectionSearch,
  readItemCollectionQuery,
} from "../../presentation/item-collections";
import {
  equipInventoryItem,
  setInventoryProtection,
  unequipInventoryItem,
  useInventoryItem,
} from "../../services/inventory/inventory";
import { parseFormInteger } from "../../utils/parse-form-integer";

const router = Router();

const equipMessages = {
  missing: "You do not have that item in your inventory.",
  unsupported: "This item cannot be equipped.",
  level: "Your level is too low to equip this item.",
  class: "Your class cannot equip this item.",
  "in-expedition": "Leave The Ruins to change equipment.",
  equipped: "Item equipped.",
};

const unequipMessages = {
  missing: "Item is not equipped.",
  changed: "Equipment changed. Try again outside The Ruins.",
  unequipped: "Item unequipped.",
};

/** Keeps the inventory collection and returns to the section that initiated the action. */
function redirectToInventory(
  req: Request,
  res: Response,
  message?: string,
  section: "inventory" | "equipment" = "inventory",
  protection?: "success" | "error",
) {
  const inRuins = getAuthenticatedPlayer(res).ruinsTile !== null;
  if (inRuins) {
    const search = message ? `?message=${encodeURIComponent(message)}` : "";
    return res.redirect(303, `/game/ruins${search}`);
  }

  const query = readItemCollectionQuery(req.query);
  const search = itemCollectionSearch(query, {
    view: section,
    ...(message ? { message, from: section } : {}),
    ...(protection ? { protection } : {}),
  });
  const target = message
    ? "inventory-result"
    : section === "equipment"
      ? "equipped"
      : "inventory-heading";
  return res.redirect(303, `/game${search.replaceAll("+", "%20")}#${target}`);
}

router.post("/use", (req, res) => {
  const itemId = parseFormInteger(req.body?.itemId);
  if (!itemId) return redirectToInventory(req, res);

  const result = useInventoryItem(getAuthenticatedPlayer(res).id, itemId);
  return redirectToInventory(
    req,
    res,
    result?.message ?? "This item had no effect.",
  );
});

router.post("/equip", (req, res) => {
  const itemId = parseFormInteger(req.body?.itemId);
  if (!itemId) return redirectToInventory(req, res, "Invalid item.");

  const result = equipInventoryItem(getAuthenticatedPlayer(res).id, itemId);
  return redirectToInventory(req, res, equipMessages[result]);
});

router.post("/unequip", (req, res) => {
  const itemId = parseFormInteger(req.body?.itemId);
  if (!itemId)
    return redirectToInventory(req, res, "Invalid item.", "equipment");

  const result = unequipInventoryItem(getAuthenticatedPlayer(res).id, itemId);
  return redirectToInventory(req, res, unequipMessages[result], "equipment");
});

router.post(["/protect", "/unprotect"], (req, res) => {
  const section = req.query.view === "equipment" ? "equipment" : "inventory";
  const itemId = parseFormInteger(req.body?.itemId);
  if (!itemId)
    return redirectToInventory(req, res, "Invalid item.", section, "error");

  const protect = /^\/protect\/?$/i.test(req.path);
  const result = setInventoryProtection(
    getAuthenticatedPlayer(res).id,
    itemId,
    protect,
  );
  if (result.kind === "in-expedition") {
    return res.redirect(
      303,
      "/game/ruins?message=Leave+The+Ruins+to+change+inventory+protection.",
    );
  }
  if (result.kind === "unavailable") {
    return redirectToInventory(
      req,
      res,
      "Choose an owned item that Curious Emporium buys.",
      section,
      "error",
    );
  }
  return redirectToInventory(
    req,
    res,
    protect
      ? `${result.name} is now protected from sales.`
      : `${result.name} is no longer protected from sales.`,
    section,
    "success",
  );
});

export default router;
