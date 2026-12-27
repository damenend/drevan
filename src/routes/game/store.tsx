import { createLesserPotionLookup } from "../../services/inventory/inventory";
import { compareEquipment } from "../../presentation/equipment-comparison";
import {
  bulkSaleForm,
  reviewBulkSale,
  getBulkSale,
  finishBulkSale,
  pendingSales,
} from "../../services/commerce/bulk-sales";
import {
  recentTransactions,
  readForm,
  saleReplacementId,
} from "../../services/commerce/orders";
import {
  manualSaleForm,
  getManualSale,
  pendingManualSales,
  reviewManualSale,
  finishManualSale,
} from "../../services/commerce/manual-sales";
import { SalePage, ManualEditor } from "../../views/pages/game/BulkSalePage";
import {
  purchaseBuyer,
  purchaseForm,
  readPurchaseForm,
  pendingPurchases,
  replacementId,
  getPurchase,
  reviewPurchase,
  finishPurchase,
} from "../../services/commerce/purchases";
import {
  PurchaseReview,
  RecentTransactions,
} from "../../views/pages/game/PurchasePage";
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
} from "../../presentation/items";
import { isSaleCategory } from "../../services/inventory/item-rules";
import { getAptitudeEffects } from "../../services/character/aptitude-effects";
import {
  getEmporiumPurchaseItems,
  getEmporiumSalePreview,
  manualEditorLines,
  type ItemSelection,
} from "../../services/commerce/emporium";
import { getProgression } from "../../services/character/progression";
import { parseFormInteger } from "../../utils/parse-form-integer";
import {
  EmporiumPage,
  PurchaseEditor,
} from "../../views/pages/game/EmporiumPage";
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
  expired:
    "This form has expired. Check your quantities and current prices, then review again.",
  changed: "Prices changed. Review your selection again.",
  unavailable:
    "This order is unavailable. Check Recent transactions before starting another purchase.",
  owned: "You already own that permanent item.",
  gold: "You do not have enough gold.",
  quantity: "Enter a whole quantity of at least 1 for an item you want to buy.",
  invalid:
    "This purchase could not be completed. Check the items and quantities and try again.",
};

const saleGoldLimitMessage = "This sale would exceed the supported gold limit.";

const saleErrors = {
  legacyManual:
    "Nothing sold. Review your current quantities before confirming a sale.",
  quantity:
    "Enter a whole quantity of at least 1 for an item you want to sell.",
  unavailable: "You do not own that quantity of an item Curious Emporium buys.",
  equipped: "That quantity includes your equipped copy.",
  protected:
    "Your selection includes a protected item. Remove it from the sale or unprotect it in The Quarters before selling it.",
  overflow: saleGoldLimitMessage,
  category: "Choose a valid inventory category.",
  legacy:
    "Nothing sold. Review your current items before confirming a bulk sale.",
  invalid:
    "This sale review is unavailable. Check Recent transactions before starting another sale.",
  expired:
    "This form has expired. Nothing sold. Review your current items again.",
  large:
    "Nothing sold. Choose a narrower category or sell individual quantities. This selection is too large to review.",
  changed: "The items or prices changed. Nothing sold. Start a fresh review.",
  empty: "Nothing sold. There are no eligible copies left in this category.",
};

function readFeedback(value: unknown, messages: Record<string, string>) {
  return typeof value === "string" && Object.hasOwn(messages, value)
    ? messages[value]
    : undefined;
}

function readIdentity(value: unknown) {
  return typeof value === "string" && /^[a-f0-9]{32}$/.test(value)
    ? value
    : undefined;
}

/** Render every submitted line together. Only current stock can supply a
 * price or a quantity field. No browser draft is needed to edit this form. */
function renderEditor(
  req: Request,
  res: Response,
  source: string,
  selection: readonly (ItemSelection & { name?: string })[],
  error?: string,
  initial?: keyof typeof purchaseErrors,
) {
  const player = getAuthenticatedPlayer(res);
  const buyer = purchaseBuyer(player.id, req.sessionID);
  // Only an unexpired, owner-checked saved order can reissue a fixed
  // replacement ID. An expired initiation must never mint a purged ID.
  const replacement = replacementId(buyer, source);
  if (!initial && getPurchase(buyer, replacement))
    return checkoutRedirect(req, res, "buy", { order: replacement });
  const token = purchaseForm(buyer, initial ? undefined : source);
  const catalog = new Map(
    getEmporiumPurchaseItems(player.id).map((item) => [item.id, item]),
  );
  const lines = selection.map((line) => {
    const item = catalog.get(line.itemId);
    return {
      ...line,
      item:
        item && !item.alreadyOwned && Number.isSafeInteger(item.price)
          ? item
          : undefined,
      name: item?.name ?? line.name ?? "An item",
    };
  });
  if (initial && !lines.some((line) => line.item))
    return checkoutRedirect(req, res, "buy", { err: initial });
  const query = readItemCollectionQuery(req.query, purchaseCategories, true);
  return renderPage(res, {
    title: "Edit purchase",
    script: "/js/store.js",
    content: (
      <PurchaseEditor
        lines={lines}
        source={source}
        review={token}
        scope={buyer.signIn}
        gold={player.gold}
        search={itemCollectionSearch(query)}
        error={error}
      />
    ),
  });
}

/** A bracketed or repeated filter is not an omitted category. Express can
 * expose bracketed parameters as literal keys under the simple parser. */
function saleCategory(req: Request) {
  const query = req.query;
  if (Object.keys(query).some((key) => key.startsWith("category["))) return;
  if (query.category === undefined) return "all";
  if (isSaleCategory(query.category)) return query.category;
}

router.get("/", (req, res) => {
  const player = getAuthenticatedPlayer(res);
  const view = req.query.view === "sell" ? "sell" : "buy";
  if (view === "sell" && !saleCategory(req))
    return renderError(res, 400, { message: saleErrors.category });
  const categories = view === "buy" ? purchaseCategories : inventoryCategories;
  const query = readItemCollectionQuery(req.query, categories, view === "buy");
  const buyer = purchaseBuyer(player.id, req.sessionID);
  const id = readIdentity(req.query.order);
  const order = view === "buy" && id ? getPurchase(buyer, id) : undefined;
  if (order?.status === "pending") {
    return renderPage(res, {
      title: "Review purchase",
      content: (
        <PurchaseReview
          order={order}
          gold={player.gold}
          search={itemCollectionSearch(query)}
        />
      ),
    });
  }
  const receipt = order?.status === "completed" ? order : undefined;
  const editId = readIdentity(req.query.edit);
  const previous =
    view === "buy" && !id && editId ? getPurchase(buyer, editId) : undefined;
  if (previous?.status === "cancelled" || previous?.status === "rejected") {
    return renderEditor(
      req,
      res,
      previous.id,
      previous.lines,
      readFeedback(req.query.err, purchaseErrors),
    );
  }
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
    const lesserPotionBase = createLesserPotionLookup();
    const stock = getItemCollection(
      getEmporiumPurchaseItems(player.id),
      query,
      ...character,
    );
    const effects = getAptitudeEffects(player, player.aptitudeGear);
    return {
      ...stock,
      rows: stock.rows.map((item) => ({
        ...withHealingCapacity(item, effects),
        comparison: compareEquipment(player, item, lesserPotionBase),
      })),
    };
  }
  const completed = Boolean(receipt);
  const error =
    view === "buy" && req.query.order !== undefined && !receipt
      ? purchaseErrors.unavailable
      : readFeedback(
          req.query.err,
          view === "buy" ? purchaseErrors : saleErrors,
        );

  let feedback = error;
  if (completed) feedback = "Purchase complete.";
  else if (!error) {
    if (view === "sell" && req.query.sold === "empty")
      feedback = "You have nothing available to sell here.";
    else if (view === "buy" && req.query.cancelled === "1")
      feedback = "Purchase cancelled.";
  }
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
        bulkToken={sale ? bulkSaleForm(buyer, query.category) : undefined}
        pendingSales={sale ? pendingSales(buyer) : []}
        feedback={feedback}
        variant={completed ? "success" : error ? "error" : "info"}
        draftScope={buyer.signIn}
        reviewToken={
          view === "buy" ? purchaseForm(buyer) : manualSaleForm(buyer)
        }
        pendingManual={sale ? pendingManualSales(buyer) : []}
        purchase={receipt}
        pending={view === "buy" ? pendingPurchases(buyer) : []}
        receipt={receipt?.id}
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
) {
  const buy = view === "buy";
  const query = readItemCollectionQuery(
    req.query,
    buy ? purchaseCategories : inventoryCategories,
    buy,
  );
  const context = { ...feedback };
  if (!buy) context.view = "sell";
  return res.redirect(
    303,
    `/game/store${itemCollectionSearch(query, context)}${buy ? "" : "#sale-result"}`,
  );
}

router.get("/recent", (req, res) => {
  const player = getAuthenticatedPlayer(res);
  const page = Math.min(
    Math.max(1, parseFormInteger(req.query.page) ?? 1),
    1_000_000,
  );
  return renderPage(res, {
    title: "Recent transactions",
    content: (
      <RecentTransactions
        orders={recentTransactions(player.id, page)}
        page={page}
        gold={player.gold}
      />
    ),
  });
});

// A cached pre-migration form must never bypass review.
router.post("/", (req, res) =>
  checkoutRedirect(req, res, "buy", { err: "unavailable" }),
);

router.post("/review", (req, res) => {
  const selection = parseItemSelection(req.body?.items);
  if (!selection?.length)
    return checkoutRedirect(req, res, "buy", { err: "quantity" });
  const buyer = purchaseBuyer(getAuthenticatedPlayer(res).id, req.sessionID);
  const token = req.body?.review;
  if (typeof token !== "string")
    return checkoutRedirect(req, res, "buy", { err: "invalid" });
  const result = reviewPurchase(buyer, token, selection);
  if (typeof result !== "string")
    return checkoutRedirect(req, res, "buy", { order: result.id });
  const request = readPurchaseForm(buyer, token);
  if (request && selection.length <= 256 && !getPurchase(buyer, request.id)) {
    const source = readIdentity(req.body?.editing);
    const prior =
      source && replacementId(buyer, source) === request.id
        ? getPurchase(buyer, source)
        : undefined;
    if (prior?.status === "cancelled" || prior?.status === "rejected")
      return renderEditor(
        req,
        res,
        prior.id,
        selection,
        purchaseErrors[result],
      );
    return renderEditor(
      req,
      res,
      request.id,
      selection,
      purchaseErrors[result],
      result,
    );
  }
  return checkoutRedirect(req, res, "buy", { err: result });
});

for (const action of ["confirm", "edit", "cancel"] as const) {
  router.post("/" + action, (req, res) => {
    const id = readIdentity(req.body?.order);
    if (!id || Object.keys(req.body).length !== 1) return renderError(res, 400);
    const buyer = purchaseBuyer(getAuthenticatedPlayer(res).id, req.sessionID);
    let result;
    try {
      result = finishPurchase(buyer, id, action);
    } catch (error) {
      console.error(error);
      return renderError(res, 500, {
        message:
          "Check this order before starting another purchase. If it is still pending, you can try again.",
        recoveryLink: {
          href: `/game/store?order=${id}`,
          label: "Check this order",
        },
      });
    }
    // Reopening a superseded editor would follow its replacement order.
    if (result === "success" || result === "unavailable")
      return checkoutRedirect(req, res, "buy", { order: id });
    if (result === "cancel")
      return checkoutRedirect(req, res, "buy", { cancelled: "1" });
    if (result === "edit")
      return checkoutRedirect(req, res, "buy", { edit: id });
    return checkoutRedirect(req, res, "buy", { err: result, edit: id });
  });
}

function refusal(reason: unknown, manual = false) {
  if (reason === "changed") return saleErrors.changed;
  if (reason === "overflow") return "Nothing sold. " + saleErrors.overflow;
  if (!manual && reason === "empty") return saleErrors.empty;
  if (
    manual &&
    (reason === "protected" ||
      reason === "unavailable" ||
      reason === "equipped")
  )
    return "Nothing sold. " + saleErrors[reason];
  return "Nothing sold. This review is closed. Start a fresh review to try again.";
}

function manualSearch(
  req: Request,
  params: Record<string, string> = { view: "sell" },
) {
  return itemCollectionSearch(
    readItemCollectionQuery(req.query, inventoryCategories, false),
    params,
  );
}

function manualEditor(
  req: Request,
  res: Response,
  selection: ItemSelection[],
  source: string,
  token: string,
  error?: string,
) {
  const player = getAuthenticatedPlayer(res);
  if (error) res.status(409);
  return renderPage(res, {
    title: "Edit selection",
    script: "/js/store.js",
    content: (
      <ManualEditor
        lines={manualEditorLines(player, selection)}
        gold={player.gold}
        search={manualSearch(req)}
        source={source}
        token={token}
        scope={purchaseBuyer(player.id, req.sessionID).signIn}
        error={error}
      />
    ),
  });
}

router.post("/manual/review", (req, res) => {
  const selection = parseItemSelection(req.body?.items);
  const token = req.body?.review;
  const buyer = purchaseBuyer(getAuthenticatedPlayer(res).id, req.sessionID);
  if (!selection?.length)
    return renderError(res, 400, { message: saleErrors.quantity });
  const request =
    typeof token === "string" && readForm(buyer, token, "manual-sale");
  if (!request) return renderError(res, 400);
  const result = reviewManualSale(buyer, token, selection);
  if (typeof result !== "string")
    return res.redirect(
      303,
      "/game/store/manual" + manualSearch(req, { order: result.id }),
    );
  if (result === "invalid")
    return renderError(res, 400, { message: saleErrors.invalid });
  if (result === "large")
    return renderError(res, 400, {
      message: "Nothing sold. Select fewer items to review.",
    });
  return manualEditor(
    req,
    res,
    selection,
    request.id,
    result === "expired" ? manualSaleForm(buyer) : token,
    saleErrors[result],
  );
});

router.get("/manual", (req, res) => {
  const player = getAuthenticatedPlayer(res);
  const buyer = purchaseBuyer(player.id, req.sessionID);
  const id = readIdentity(req.query.order);
  const order = id && getManualSale(buyer, id);
  if (!order) return checkoutRedirect(req, res, "sell", { err: "invalid" });
  const closed = order.status === "cancelled" || order.status === "rejected";
  const editable =
    closed && !getManualSale(buyer, saleReplacementId(buyer, order.id));
  if (editable && req.query.edit === "1")
    return manualEditor(
      req,
      res,
      order.lines,
      order.id,
      manualSaleForm(buyer, order.id),
    );
  return renderPage(res, {
    title:
      order.status === "pending"
        ? "Review sale"
        : order.status === "completed"
          ? "Manual sale receipt"
          : "Manual sale",
    script: "/js/store.js",
    content: (
      <SalePage
        order={order}
        gold={player.gold}
        search={manualSearch(req)}
        scope={buyer.signIn}
        error={
          order.status === "rejected" ? refusal(req.query.err, true) : undefined
        }
        editUrl={
          editable
            ? "/game/store/manual" +
              manualSearch(req, { order: order.id, edit: "1" })
            : undefined
        }
      />
    ),
  });
});

for (const action of ["confirm", "edit", "cancel"] as const) {
  router.post("/manual/" + action, (req, res) => {
    const id = readIdentity(req.body?.order);
    if (!id || Object.keys(req.body).length !== 1) return renderError(res, 400);
    const buyer = purchaseBuyer(getAuthenticatedPlayer(res).id, req.sessionID);
    try {
      const result = finishManualSale(buyer, id, action);
      if (result === "invalid" && !getManualSale(buyer, id))
        return checkoutRedirect(req, res, "sell", { err: "invalid" });
      const params: Record<string, string> = { order: id };
      if (result === "edit") params.edit = "1";
      else if (
        result !== "success" &&
        result !== "cancel" &&
        result !== "invalid"
      )
        params.err = result;
      return res.redirect(
        303,
        "/game/store/manual" + manualSearch(req, params),
      );
    } catch (error) {
      console.error(error);
      return renderError(res, 500, {
        message:
          "Check this sale before starting another. If it is pending, you can try again.",
        recoveryLink: {
          href: `/game/store/manual?order=${id}`,
          label: "Check this sale",
        },
      });
    }
  });
}

router.post("/sell", (req, res) =>
  checkoutRedirect(req, res, "sell", { err: "legacyManual" }),
);
// Old forms must never sell immediately, even when the inventory still matches.
router.post("/sell-all", (req, res) =>
  checkoutRedirect(req, res, "sell", { err: "legacy" }),
);

router.post("/bulk/review", (req, res) => {
  const category = saleCategory(req);
  if (!category) return renderError(res, 400, { message: saleErrors.category });
  const token = req.body?.bulk;
  if (typeof token !== "string" || Object.keys(req.body).length !== 1)
    return renderError(res, 400);
  const buyer = purchaseBuyer(getAuthenticatedPlayer(res).id, req.sessionID);
  const result = reviewBulkSale(buyer, category, token);
  if (typeof result === "string")
    return checkoutRedirect(req, res, "sell", { err: result });
  return res.redirect(303, bulkUrl(req, result.id));
});

function bulkUrl(req: Request, id: string, error?: string) {
  const query = readItemCollectionQuery(req.query, inventoryCategories, false);
  return (
    "/game/store/bulk" +
    itemCollectionSearch(
      query,
      error ? { order: id, err: error } : { order: id },
    )
  );
}

router.get("/bulk", (req, res) => {
  const player = getAuthenticatedPlayer(res);
  const id = readIdentity(req.query.order);
  const order = id
    ? getBulkSale(purchaseBuyer(player.id, req.sessionID), id)
    : undefined;
  const query = readItemCollectionQuery(req.query, inventoryCategories, false);
  if (
    !order ||
    !saleCategory(req) ||
    (req.query.category !== undefined && req.query.category !== order.category)
  )
    return checkoutRedirect(req, res, "sell", { err: "invalid" });
  query.category = order.category;
  const error =
    order.status === "rejected" ? refusal(req.query.err) : undefined;
  return renderPage(res, {
    title: order.status === "pending" ? "Review bulk sale" : "Bulk sale",
    content: (
      <SalePage
        order={order}
        gold={player.gold}
        error={error}
        search={itemCollectionSearch(query, { view: "sell" })}
      />
    ),
  });
});

for (const action of ["confirm", "cancel"] as const) {
  router.post("/bulk/" + action, (req, res) => {
    const category = saleCategory(req);
    const id = readIdentity(req.body?.order);
    if (!category || !id || Object.keys(req.body).length !== 1)
      return renderError(res, 400);
    const buyer = purchaseBuyer(getAuthenticatedPlayer(res).id, req.sessionID);
    try {
      const result = finishBulkSale(buyer, id, category, action);
      if (result === "invalid")
        return checkoutRedirect(req, res, "sell", { err: "invalid" });
      return res.redirect(
        303,
        bulkUrl(
          req,
          id,
          result === "success" || result === "cancelled" ? undefined : result,
        ),
      );
    } catch (error) {
      console.error(error);
      return renderError(res, 500, {
        message:
          "Check this sale before starting another. If it is pending, you can try again.",
        recoveryLink: {
          href: `/game/store/bulk?order=${id}`,
          label: "Check this sale",
        },
      });
    }
  });
}
export default router;
