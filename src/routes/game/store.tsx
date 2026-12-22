import { createHash } from "node:crypto";
import { Router, type Request, type Response } from "express";
import { getAuthenticatedPlayer } from "../../middleware/auth";
import { renderError } from "../../middleware/errors";
import {
  getItemCollection,
  itemCollectionSearch,
  readItemCollectionQuery,
} from "../../presentation/item-collections";
import {
  inventoryCategories,
  withHealingCapacity,
  type ItemCategory,
} from "../../presentation/items";
import { getAptitudeEffects } from "../../services/aptitude-effects";
import { getEquippedAptitudeBonuses } from "../../services/equipment";
import {
  buyEmporiumItems,
  getEmporiumPurchaseItems,
  getEmporiumSalePreview,
  sellEmporiumItems,
  type ItemSelection,
} from "../../services/emporium";
import { getProgression } from "../../services/progression";
import { parseFormInteger } from "../../utils/parse-form-integer";
import { EmporiumPage } from "../../views/pages/game/EmporiumPage";
import { renderPage } from "../../views/render";

const router = Router();

const purchaseCategories = {
  all: inventoryCategories.all,
  equipment: inventoryCategories.equipment,
  weapon: inventoryCategories.weapon,
  armor: inventoryCategories.armor,
  accessory: inventoryCategories.accessory,
  consumables: inventoryCategories.consumables,
  fish: inventoryCategories.fish,
  "fishing-gear": inventoryCategories["fishing-gear"],
  "fishing-bait": inventoryCategories["fishing-bait"],
};

const purchaseErrors = {
  owned: "You already own that fishing equipment.",
  gold: "You do not have enough gold.",
  quantity: "Enter a whole quantity of at least 1 for an item you want to buy.",
  invalid:
    "This purchase could not be completed. Check the items and quantities and try again.",
};

const saleGoldLimitMessage = "This sale would exceed the supported gold limit.";

const saleErrors = {
  quantity:
    "Enter a whole quantity of at least 1 for an item you want to sell.",
  unavailable: "You do not own that quantity of an item Curious Emporium buys.",
  equipped: "That quantity includes your equipped copy.",
  protected:
    "Your selection includes a protected item. Remove it from the sale or unprotect it in The Quarters before selling it.",
  overflow: saleGoldLimitMessage,
  category: "Choose a valid inventory category.",
};

function readFeedback(value: unknown, messages: Record<string, string>) {
  return typeof value === "string" && Object.hasOwn(messages, value)
    ? messages[value]
    : undefined;
}

function readReceipt(value: unknown) {
  return typeof value === "string" && /^[a-f0-9]{32}$/.test(value)
    ? value
    : undefined;
}

router.get("/", (req, res) => {
  const player = getAuthenticatedPlayer(res);
  const view = req.query.view === "sell" ? "sell" : "buy";
  const categories = view === "buy" ? purchaseCategories : inventoryCategories;
  const query = readItemCollectionQuery(req.query, categories, view === "buy");
  const character = [
    getProgression(player.exp).level,
    player.characterClass,
  ] as const;
  const sale =
    view === "sell"
      ? getEmporiumSalePreview(player, query.category)
      : undefined;
  const collection = sale
    ? getItemCollection(sale.sellableItems, query, ...character)
    : getPurchaseCollection();
  function getPurchaseCollection() {
    const stock = getItemCollection(
      getEmporiumPurchaseItems(player.id),
      query,
      ...character,
    );
    const effects = getAptitudeEffects(
      player,
      getEquippedAptitudeBonuses(player),
    );
    return {
      ...stock,
      rows: stock.rows.map((item) => withHealingCapacity(item, effects)),
    };
  }
  const completed =
    view === "buy" ? req.query.purchased === "1" : req.query.sold === "1";
  const error = readFeedback(
    req.query.err,
    view === "buy" ? purchaseErrors : saleErrors,
  );

  return renderPage(res, {
    title: "Curious Emporium",
    script: "/js/store.js",
    content: (
      <EmporiumPage
        view={view}
        collection={collection}
        categories={categories}
        gold={player.gold}
        limitMessage={
          view === "buy" ? purchaseErrors.gold : saleGoldLimitMessage
        }
        sale={sale}
        feedback={
          completed
            ? view === "buy"
              ? "Purchase complete."
              : "Sale complete."
            : (error ??
              (view === "sell" && req.query.sold === "empty"
                ? "You have nothing available to sell here."
                : undefined))
        }
        variant={completed ? "success" : error ? "error" : "info"}
        draftScope={createHash("sha256").update(req.sessionID).digest("hex")}
        receipt={completed ? readReceipt(req.query.receipt) : undefined}
      />
    ),
  });
});

/**
 * Reads the quantity fields shared by the purchase and sale forms.
 * Blank and zero quantities leave an item out of the transaction.
 */
function parseItemSelection(requestedItems: unknown) {
  if (
    !requestedItems ||
    typeof requestedItems !== "object" ||
    Array.isArray(requestedItems)
  ) {
    return null;
  }

  const selectedItems: ItemSelection[] = [];

  for (const [field, value] of Object.entries(requestedItems)) {
    const itemId = parseFormInteger(/^item-([1-9]\d*)$/.exec(field)?.[1]);
    const quantity = value === "" ? 0 : parseFormInteger(value);

    if (itemId === null || quantity === null) {
      return null;
    }

    if (quantity > 0) {
      selectedItems.push({ itemId, quantity });
    }
  }

  return selectedItems;
}

function checkoutRedirect(
  req: Request,
  res: Response,
  view: "buy" | "sell",
  feedback: Record<string, string>,
  completed = false,
) {
  const buy = view === "buy";
  const query = readItemCollectionQuery(
    req.query,
    buy ? purchaseCategories : inventoryCategories,
    buy,
  );
  const receipt = completed ? readReceipt(req.body?.receipt) : undefined;
  const context = { ...feedback };
  if (!buy) context.view = "sell";
  if (receipt) context.receipt = receipt;
  return res.redirect(
    303,
    `/game/store${itemCollectionSearch(query, context)}${buy ? "" : "#sale-result"}`,
  );
}

router.post("/", (req, res) => {
  const selectedItems = parseItemSelection(req.body?.items);
  if (!selectedItems?.length) {
    return checkoutRedirect(req, res, "buy", { err: "quantity" });
  }

  const result = buyEmporiumItems(
    getAuthenticatedPlayer(res).id,
    selectedItems,
  );
  return result === "success"
    ? checkoutRedirect(req, res, "buy", { purchased: "1" }, true)
    : checkoutRedirect(req, res, "buy", { err: result });
});

function sellItems(
  req: Request,
  res: Response,
  selection: ItemSelection[] | ItemCategory | null,
) {
  const result =
    typeof selection === "string" || selection?.length
      ? sellEmporiumItems(getAuthenticatedPlayer(res).id, selection)
      : "quantity";

  if (result === "sold" || result === "empty") {
    return checkoutRedirect(
      req,
      res,
      "sell",
      { sold: result === "sold" ? "1" : "empty" },
      result === "sold",
    );
  }
  if (req.query.view === "sell") {
    return checkoutRedirect(req, res, "sell", { err: result });
  }

  return renderError(res, result === "quantity" ? 400 : 409, {
    message: saleErrors[result],
    recoveryLink:
      result === "equipped"
        ? {
            href: "/game?view=equipment#equipped",
            label: "Unequip in The Quarters",
          }
        : result === "protected"
          ? {
              href: "/game?view=inventory#inventory-heading",
              label: "Open The Quarters inventory",
            }
          : undefined,
  });
}

router.post("/sell", (req, res) =>
  sellItems(req, res, parseItemSelection(req.body?.items)),
);
router.post("/sell-all", (req, res) => {
  // Reject malformed categories rather than falling back to the full inventory.
  const category = req.query.category ?? "all";
  if (
    typeof category !== "string" ||
    !Object.hasOwn(inventoryCategories, category)
  ) {
    return renderError(res, 400, { message: saleErrors.category });
  }
  return sellItems(req, res, category as ItemCategory);
});

export default router;
