type CartLine = {
  id: string;
  name: string;
  quantity: number;
  price: number;
};
type Draft = { lines: CartLine[]; receipt?: string };

const formatter = new Intl.NumberFormat("en-US");
const maximumGold = BigInt(Number.MAX_SAFE_INTEGER);
const draftPrefix = "drevan:emporium:";

function readDraft(key: string): Draft | undefined {
  try {
    const draft: Draft = JSON.parse(
      sessionStorage.getItem(key) ?? '{"lines":[]}',
    );
    if (!Array.isArray(draft.lines)) return;
    return {
      lines: draft.lines.filter(
        (line) =>
          line &&
          typeof line.id === "string" &&
          /^[1-9]\d*$/.test(line.id) &&
          typeof line.name === "string" &&
          Number.isSafeInteger(line.quantity) &&
          line.quantity > 0 &&
          Number.isSafeInteger(line.price) &&
          line.price >= 0,
      ),
      receipt: draft.receipt,
    };
  } catch {
    // Storage may be turned off. The current form remains usable.
    return;
  }
}

function writeDraft(key: string, draft: Draft) {
  try {
    if (draft.lines.length || draft.receipt) {
      sessionStorage.setItem(key, JSON.stringify(draft));
    } else {
      sessionStorage.removeItem(key);
    }
  } catch {
    // Keep the in-page draft usable when storage is unavailable.
  }
}

function clearPreviousSessions(scope: string) {
  try {
    for (let index = sessionStorage.length - 1; index >= 0; index--) {
      const key = sessionStorage.key(index);
      if (key?.startsWith(draftPrefix) && !key.startsWith(scope)) {
        sessionStorage.removeItem(key);
      }
    }
  } catch {
    // Access to storage is optional.
  }
}

function addFormField(form: HTMLFormElement, name: string, value: string) {
  const field = document.createElement("input");
  field.type = "hidden";
  field.name = name;
  field.value = value;
  field.dataset.cartGenerated = "";
  form.append(field);
}

// A manual draft can outlive availability. Keep the requested count even
// when the native max constraint prevents submitting it for review.
function requestedQuantity(field: HTMLInputElement) {
  const quantity = Number(field.value);
  return (field.value === "" || /^\d+$/.test(field.value)) &&
    Number.isSafeInteger(quantity)
    ? quantity
    : null;
}

function readQuantity(field: HTMLInputElement) {
  return field.validity.valid ? requestedQuantity(field) : null;
}

/** Keeps the fixed bar clear of focused controls and returns it to flow for short viewports. */
function trackSummary(summary: HTMLElement) {
  const fixedSummaryClass = "cart-summary-fixed";
  const root = document.documentElement;
  const adjust = () => {
    const viewport = window.visualViewport?.height ?? window.innerHeight;
    const height = summary.offsetHeight;
    const fits =
      !summary.hidden &&
      height > 0 &&
      height < viewport / 3 &&
      viewport >= window.innerHeight * 0.8;
    root.classList.toggle(fixedSummaryClass, fits);
    root.style.setProperty(
      "--cart-summary-height",
      fits ? `${height}px` : "0px",
    );
  };
  const keepFocusVisible = () => {
    const target = document.activeElement;
    if (
      root.classList.contains(fixedSummaryClass) &&
      target instanceof HTMLElement &&
      !summary.contains(target) &&
      target !== document.body &&
      target.getBoundingClientRect().bottom + 4 >
        summary.getBoundingClientRect().top
    ) {
      target.scrollIntoView({ block: "center" });
    }
  };

  const reposition = () => {
    adjust();
    window.requestAnimationFrame(keepFocusVisible);
  };
  new ResizeObserver(reposition).observe(summary);
  window.visualViewport?.addEventListener("resize", reposition);
  window.addEventListener("resize", reposition);
  document.addEventListener("focusin", () =>
    window.requestAnimationFrame(keepFocusVisible),
  );
  return adjust;
}

function connectCart(store: HTMLElement, form: HTMLFormElement) {
  const summary = form.querySelector<HTMLElement>("[data-cart-summary]");
  const totals = summary?.querySelector<HTMLElement>("[data-cart-totals]");
  const count = summary?.querySelector<HTMLElement>("[data-cart-count]");
  const total = summary?.querySelector<HTMLElement>("[data-cart-total]");
  const open = summary?.querySelector<HTMLButtonElement>("[data-cart-open]");
  const submit = summary?.querySelector<HTMLButtonElement>(
    'button[type="submit"]',
  );
  const review = form.querySelector<HTMLElement>("[data-cart-review]");
  const reviewHeading = review?.querySelector<HTMLElement>("h3");
  const reviewList = review?.querySelector<HTMLElement>("[data-cart-lines]");
  const close = review?.querySelector<HTMLButtonElement>("[data-cart-close]");
  const notice = summary?.querySelector<HTMLElement>("#cart-message");
  const message = notice?.querySelector<HTMLElement>("[data-cart-message]");
  const status = form.querySelector<HTMLElement>("[data-cart-status]");
  const heading = store.querySelector<HTMLElement>(
    "#buy-heading, #sell-heading",
  );
  const { draftScope, storeView, cartReceipt } = store.dataset;
  if (
    !summary ||
    !totals ||
    !count ||
    !total ||
    !open ||
    !submit ||
    !review ||
    !reviewHeading ||
    !reviewList ||
    !close ||
    !notice ||
    !message ||
    !status ||
    !heading ||
    !draftScope ||
    !storeView
  )
    return;

  const scope = `${draftPrefix}${draftScope}:`;
  const key = scope + storeView;
  clearPreviousSessions(scope);
  if (storeView === "buy" && cartReceipt)
    writeDraft(scope + "edit:" + cartReceipt, { lines: [] });
  const fields = new Map(
    Array.from(
      form.querySelectorAll<HTMLInputElement>("input[data-item]"),
      (field) => [field.dataset.item!, field],
    ),
  );
  const lines = new Map<string, CartLine>();
  const protectedItems = new Set(
    (store.dataset.protectedItems ?? "").split(" "),
  );
  // The server includes availability across all pages, not just visible inputs.
  const stock = new Map<
    string,
    { id: string; price: number; available: number; name: string }
  >();
  if (store.dataset.saleStock) {
    for (const item of JSON.parse(store.dataset.saleStock))
      stock.set(item.id, item);
  }
  function unavailable(line: CartLine) {
    if (storeView !== "sell") return "";
    if (protectedItems.has(line.id)) return "Protected";
    const current = stock.get(line.id);
    if (!current) return "Unavailable";
    return line.quantity > current.available
      ? `Only ${formatter.format(current.available)} available`
      : "";
  }
  let receipt: string | undefined;
  let announcement = 0;
  let previouslySelected = false;
  const maxTotal = BigInt(form.dataset.cartMaxTotal ?? "0");
  const adjustSummary = trackSummary(summary);
  const save = () => writeDraft(key, { lines: [...lines.values()], receipt });

  const closeReview = () => {
    review.hidden = true;
    open.setAttribute("aria-expanded", "false");
  };

  const render = () => {
    let quantity = 0n;
    let gold = 0n;
    let issue = "";
    let invalidSale = "";
    for (const line of lines.values()) {
      const reason = unavailable(line);
      if (reason) {
        invalidSale ||=
          reason === "Protected"
            ? "Review your selection and remove protected items, or unprotect them in The Quarters."
            : `${line.name}: ${reason}. Review items to remove or correct this quantity.`;
        continue;
      }
      quantity += BigInt(line.quantity);
      gold += BigInt(line.quantity) * BigInt(line.price);
    }
    for (const field of fields.values()) {
      const invalid = readQuantity(field) === null;
      const fieldMessage = document.getElementById(`${field.id}-message`);
      if (fieldMessage) fieldMessage.hidden = !invalid;
      if (invalid) field.setAttribute("aria-invalid", "true");
      else field.removeAttribute("aria-invalid");
      if (invalid) issue = "Check the highlighted quantities.";
    }
    if (!issue && gold > maximumGold) {
      issue = "This total exceeds the supported gold limit.";
    } else if (!issue && gold > maxTotal) {
      issue = form.dataset.cartLimitMessage ?? "";
    }

    if (invalidSale) issue = invalidSale;
    const hasSelection = lines.size > 0;
    const countText = `${formatter.format(quantity)} ${quantity === 1n ? "item" : "items"}`;
    const totalText = gold > maximumGold ? "—" : formatter.format(gold);
    count.textContent = countText;
    total.textContent = totalText;
    message.textContent = issue;
    notice.hidden = !issue;
    totals.hidden = !hasSelection || Boolean(invalidSale);
    open.hidden = !hasSelection;
    submit.disabled = !hasSelection || Boolean(issue);
    summary.hidden = !hasSelection;
    if (!hasSelection) closeReview();
    adjustSummary();

    const announcementText =
      issue ||
      (hasSelection
        ? `${countText} selected. ${storeView === "buy" ? "Total" : "You receive"} ${totalText} gold.`
        : previouslySelected
          ? "No items selected."
          : "");
    previouslySelected = hasSelection;
    window.clearTimeout(announcement);
    announcement = window.setTimeout(() => {
      if (status.textContent !== announcementText)
        status.textContent = announcementText;
    }, 450);
  };

  function removeLine(id: string, button: HTMLButtonElement) {
    const row = button.closest("li");
    const adjacent = row?.nextElementSibling ?? row?.previousElementSibling;
    const field = fields.get(id);
    if (field) field.value = "0";
    receipt = undefined;
    lines.delete(id);
    row?.remove();
    save();
    render();
    (adjacent?.querySelector("button") ?? field ?? heading)?.focus();
  }

  open.addEventListener("click", () => {
    reviewList.replaceChildren();
    for (const line of lines.values()) {
      const row = document.createElement("li");
      const label = document.createElement("span");
      label.textContent = `${line.name} × ${formatter.format(line.quantity)} · ${unavailable(line) || `${formatter.format(BigInt(line.price) * BigInt(line.quantity))} gold`}`;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "button--secondary";
      button.textContent = "Remove";
      button.setAttribute("aria-label", `Remove ${line.name}`);
      button.addEventListener("click", () => removeLine(line.id, button));
      row.append(label, button);
      reviewList.append(row);
    }
    review.hidden = false;
    open.setAttribute("aria-expanded", "true");
    reviewHeading.focus();
  });
  close.addEventListener("click", () => {
    closeReview();
    open.focus();
  });

  function updateLine(id: string, field: HTMLInputElement) {
    const quantity = readQuantity(field);
    if (quantity === null) return;
    if (quantity === 0) {
      lines.delete(id);
    } else {
      lines.set(id, {
        id,
        quantity,
        name: field.dataset.itemName ?? "",
        price: Number(field.dataset.price),
      });
    }
  }

  form.addEventListener("input", (event) => {
    const field = event.target;
    if (!(field instanceof HTMLInputElement) || !field.dataset.item) return;
    receipt = undefined;
    updateLine(field.dataset.item, field);
    save();
    closeReview();
    render();
  });

  form.addEventListener("submit", (event) => {
    // A browser can restore a visible field without firing an input event.
    for (const [id, field] of fields) updateLine(id, field);
    save();
    render();
    if (submit.disabled) {
      event.preventDefault();
      return;
    }
    form
      .querySelectorAll("[data-cart-generated]")
      .forEach((field) => field.remove());
    for (const line of lines.values()) {
      if (!fields.has(line.id)) {
        addFormField(form, `items[item-${line.id}]`, String(line.quantity));
      }
    }
    receipt = form
      .querySelector<HTMLInputElement>('input[name="review"]')
      ?.value.split(".")[0];
    save();
  });

  const restore = () => {
    const draft = readDraft(key);
    if (draft) {
      receipt = draft.receipt;
      lines.clear();
      if (cartReceipt && cartReceipt === receipt) {
        receipt = undefined;
      } else {
        for (const line of draft.lines) lines.set(line.id, line);
      }
    } else {
      for (const [id, field] of fields) updateLine(id, field);
    }
    for (const line of lines.values()) {
      const current = stock.get(line.id);
      if (current) {
        line.price = current.price;
        line.name = current.name;
      }
    }
    for (const [id, field] of fields) {
      const line = lines.get(id);
      field.value = String(line?.quantity ?? 0);
      if (line) {
        line.name = field.dataset.itemName ?? line.name;
        line.price = Number(field.dataset.price);
      }
    }
    save();
    closeReview();
    render();
  };
  window.addEventListener("pageshow", (event) => {
    if (!event.persisted) return;
    if (storeView === "sell") window.location.reload();
    else restore();
  });
  restore();
}

/** The editor owns only the rows the server rendered. Keep its changes
 * separate from an unrelated draft, including an intentionally empty edit. */
function connectEditor(form: HTMLFormElement) {
  const manual = form.dataset.manualEditor;
  const scope = draftPrefix + (manual ?? form.dataset.purchaseEditor) + ":";
  const cart = scope + (manual ? "sell" : "buy");
  const source =
    form.dataset.source ??
    form.querySelector<HTMLInputElement>('[name="editing"]')!.value;
  const receipt = form
    .querySelector<HTMLInputElement>('[name="review"]')!
    .value.split(".")[0];
  const key = scope + "edit:" + receipt;
  const fields = Array.from(
    form.querySelectorAll<HTMLInputElement>("input[data-item]"),
  );
  const restore = () => {
    const draft = readDraft(key);
    if (draft?.receipt !== receipt) return;
    for (const field of fields) {
      const line = draft.lines.find((line) => line.id === field.dataset.item);
      field.value = String(line?.quantity ?? 0);
    }
  };
  const save = () => {
    const lines = fields.flatMap((field) => {
      const quantity = manual ? requestedQuantity(field) : readQuantity(field);
      return quantity
        ? [
            {
              id: field.dataset.item!,
              name: field.dataset.itemName!,
              price: Number(field.dataset.price),
              quantity,
            },
          ]
        : [];
    });
    const draft = { lines, receipt };
    writeDraft(key, draft);
    return draft;
  };
  form.addEventListener("input", save);
  form.addEventListener("submit", () => {
    const draft = save();
    const draftCart = readDraft(cart);
    if (draftCart?.receipt === source || draftCart?.receipt === receipt)
      writeDraft(cart, draft);
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) restore();
  });
  // A failed POST already contains every quantity just submitted.
  if (!manual || !document.getElementById("sale-result")) restore();
}

const editor = document.querySelector<HTMLFormElement>(
  "form[data-purchase-editor], form[data-manual-editor]",
);
if (editor) connectEditor(editor);

const store = document.querySelector<HTMLElement>("[data-draft-scope]");
const form = store?.querySelector<HTMLFormElement>("form[data-cart-max-total]");
if (store && form) connectCart(store, form);

const saleReceipt = document.querySelector<HTMLElement>(
  "[data-manual-receipt]",
);
if (saleReceipt) {
  const { scope, manualReceipt } = saleReceipt.dataset;
  const prefix = draftPrefix + scope + ":";
  // Competing editors share a replacement ID. A rejected submission may
  // have saved different quantities under that ID before the server replied.
  const sold = Array.from(
    saleReceipt.querySelectorAll<HTMLElement>("[data-sold-item]"),
  );
  for (const key of [prefix + "sell", prefix + "edit:" + manualReceipt]) {
    const draft = readDraft(key);
    if (
      !draft ||
      draft.receipt !== manualReceipt ||
      draft.lines.length !== sold.length
    )
      continue;
    const requested = new Map(
      draft.lines.map((line) => [line.id, line.quantity]),
    );
    if (
      sold.length &&
      sold.every(
        ({ dataset }) =>
          requested.get(dataset.soldItem!) === Number(dataset.soldQuantity),
      )
    )
      writeDraft(key, { lines: [] });
  }
}
