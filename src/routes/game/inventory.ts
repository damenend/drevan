import { Router, type Request, type Response } from "express";
import { getAuthenticatedPlayer } from "../../middleware/auth";
import {
  itemCollectionSearch,
  readItemCollectionQuery,
} from "../../presentation/item-collections";
import {
  equipInventoryItem,
  unequipInventoryItem,
  useInventoryItem,
} from "../../services/inventory";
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

export default router;
