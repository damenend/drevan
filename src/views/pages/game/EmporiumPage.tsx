import { matchesItemCategory } from "../../../presentation/items";
import {
  Notification,
  type NotificationVariant,
} from "../../components/Notification";
import {
  itemCollectionSearch,
  type ItemCategories,
  type ItemCollection,
} from "../../../presentation/item-collections";
import type {
  getEmporiumPurchaseItems,
  getEmporiumSalePreview,
} from "../../../services/emporium";
import { formatNumber } from "../../../utils/format-number";
import {
  ItemCollectionControls,
  ItemCollectionEmpty,
} from "../../components/ItemCollectionControls";
import {
  ItemList,
  ItemListEntry,
  itemListBlockClass,
} from "../../components/ItemList";
import { EquipmentModifierHelp } from "../../components/EquipmentModifierHelp";
import { LocationImage } from "../../components/LocationImage";
import { PlayerGold } from "../../components/PlayerGold";

type SalePreview = ReturnType<typeof getEmporiumSalePreview>;
type StockItem =
  | ReturnType<typeof getEmporiumPurchaseItems>[number]
  | SalePreview["sellableItems"][number];

function CartQuantity({ item }: { item: StockItem }) {
  const buy = "price" in item;
  const fieldId = `${buy ? "item" : "sell"}-${item.id}`;
  return (
    <div className={`${itemListBlockClass}__quantity`}>
      <label htmlFor={fieldId}>
        Quantity
        <span className="visually-hidden">
          {" "}
          of {item.name}
          {!buy && " to sell"}
        </span>
      </label>
      <input
        type="number"
        id={fieldId}
        name={`items[item-${item.id}]`}
        defaultValue={0}
        min={0}
        max={buy ? item.purchaseLimit : item.available}
        step={1}
        aria-describedby={`${fieldId}-message`}
        data-item={item.id}
        data-item-name={item.name}
        data-price={buy ? item.price : item.sellPrice}
      />
      <span className="text-error" id={`${fieldId}-message`} hidden>
        Enter a whole quantity within the allowed range.
      </span>
    </div>
  );
}

function BulkSale({
  sale,
  action,
  categoryLabel,
  limitMessage,
}: {
  sale: SalePreview;
  action: string;
  categoryLabel?: string;
  limitMessage: string;
}) {
  if (!sale.hasSellableCopies) return null;
  return (
    <form action={action} method="POST" data-cart-bulk="">
      <p id="sell-all-note">
        Sell every eligible copy in{" "}
        {categoryLabel ? "this category" : "your inventory"}, across all pages.
        Equipped copies and protected stacks stay in your inventory.
      </p>
      <button
        type="submit"
        className="button--secondary"
        aria-describedby={
          sale.sellAllExceedsGoldLimit
            ? "sell-all-note sell-all-limit"
            : "sell-all-note"
        }
        disabled={sale.sellAllExceedsGoldLimit}
      >
        {categoryLabel ? `Sell all ${categoryLabel.toLowerCase()}` : "Sell all"}
        {Number.isSafeInteger(sale.sellAllTotal) &&
          ` for ${formatNumber(sale.sellAllTotal)} gold`}
      </button>
      {sale.sellAllExceedsGoldLimit && (
        <Notification id="sell-all-limit" variant="warning">
          {limitMessage}
        </Notification>
      )}
    </form>
  );
}

export function EmporiumPage({
  view,
  collection,
  categories,
  gold,
  limitMessage,
  sale,
  feedback,
  variant,
  draftScope,
  receipt,
}: {
  view: "buy" | "sell";
  collection: ItemCollection<StockItem & { healingCapacity?: number }>;
  categories: ItemCategories;
  gold: number;
  limitMessage: string;
  sale?: SalePreview;
  feedback?: string;
  variant: NotificationVariant;
  draftScope: string;
  receipt?: string;
}) {
  const cartSummaryBlockClass = "cart-summary";
  const buy = view === "buy";
  const heading = buy ? "buy-heading" : "sell-heading";
  const context = buy ? undefined : { view };
  const search = itemCollectionSearch(collection.query, context);
  const href = (query: typeof collection.query) =>
    `/game/store${itemCollectionSearch(query, context)}#${heading}`;
  const hasQuantity = collection.rows.some(
    (item) => !("price" in item) || !item.alreadyOwned,
  );

  return (
    <section
      className="emporium"
      data-draft-scope={draftScope}
      data-store-view={view}
      data-cart-receipt={receipt}
      data-protected-items={sale?.protectedItemIds.join(" ")}
    >
      <h1>Curious Emporium</h1>
      <nav
        className="link-nav link-nav--activities"
        aria-label="Emporium activities"
      >
        <a
          href="/game/store#buy-heading"
          aria-current={buy ? "page" : undefined}
        >
          Buy items
        </a>
        <a
          href="/game/store?view=sell#sell-heading"
          aria-current={buy ? undefined : "page"}
        >
          Sell items
        </a>
      </nav>
      <section id={buy ? "buy" : "sell"} aria-labelledby={heading}>
        <h2 id={heading} className="emporium-heading" tabIndex={-1}>
          {buy ? "Buy items" : "Sell items"}
        </h2>
        <PlayerGold gold={gold} />
        {feedback && (
          <Notification
            id={buy ? "purchase-result" : "sale-result"}
            variant={variant}
            focus
          >
            {feedback}
          </Notification>
        )}
        <ItemCollectionControls
          collection={collection}
          label={buy ? "Purchase" : "Sale"}
          categoryAction={`/game/store#${heading}`}
          categoryView={buy ? undefined : "sell"}
          categories={categories}
          href={href}
          eligibilityFilter={buy}
        />
        <ItemCollectionEmpty
          collection={collection}
          href={href}
          emptyMessage={
            buy
              ? "There are no items for purchase here."
              : "You have nothing available to sell here."
          }
        />
        {collection.rows.some(({ type }) =>
          matchesItemCategory(type, "equipment"),
        ) && <EquipmentModifierHelp />}
        {sale && (
          <BulkSale
            sale={sale}
            action={`/game/store/sell-all${search}`}
            categoryLabel={
              collection.query.category === "all"
                ? undefined
                : categories[collection.query.category]
            }
            limitMessage={limitMessage}
          />
        )}
        <form
          id={buy ? "purchase-form" : "sell-form"}
          aria-labelledby={heading}
          action={`/game/store${buy ? "" : "/sell"}${search}`}
          method="POST"
          data-cart-max-total={buy ? gold : Number.MAX_SAFE_INTEGER - gold}
          data-cart-limit-message={limitMessage}
        >
          <section
            id="cart-review"
            aria-labelledby="cart-review-heading"
            className="cart-review"
            data-cart-review=""
            hidden
          >
            <h3 id="cart-review-heading" tabIndex={-1}>
              {buy ? "Purchase selection" : "Sale selection"}
            </h3>
            {buy && (
              <p>
                Available gold:{" "}
                <span className="currency">{formatNumber(gold)}</span>
              </p>
            )}
            <ul data-cart-lines="" />
            <button
              type="button"
              className="button--secondary"
              data-cart-close=""
            >
              Back to transaction
            </button>
          </section>
          <div
            className={cartSummaryBlockClass}
            data-cart-summary=""
            hidden={!hasQuantity}
          >
            <div className={`${cartSummaryBlockClass}__inner`}>
              <div data-cart-totals="" hidden>
                <span data-cart-count="" /> selected
                <br />
                {buy ? "Total" : "You receive"}:{" "}
                <strong
                  className="currency"
                  id={buy ? "total-gold" : "sell-total"}
                  data-cart-total=""
                />{" "}
                gold
              </div>
              <div className={`${cartSummaryBlockClass}__actions`}>
                <button
                  type="button"
                  className="button--secondary"
                  aria-controls="cart-review"
                  aria-expanded="false"
                  data-cart-open=""
                  hidden
                >
                  Review items
                </button>
                <button type="submit">{buy ? "Purchase" : "Sell"}</button>
              </div>
              <Notification
                id="cart-message"
                className={`${cartSummaryBlockClass}__message`}
                variant="error"
                hidden
              >
                <span data-cart-message="" />
              </Notification>
            </div>
          </div>
          {collection.total > 0 && (
            <ItemList headingId={heading}>
              {collection.rows.map((item) => (
                <ItemListEntry
                  key={item.id}
                  item={item}
                  requirements={item.requirements}
                >
                  <span>
                    <strong className="currency">
                      {formatNumber(
                        "price" in item ? item.price : item.sellPrice,
                      )}{" "}
                      gold
                    </strong>{" "}
                    each
                  </span>
                  {"quantity" in item && (
                    <>
                      <span>
                        Owned: {formatNumber(item.quantity)} · Available:{" "}
                        {formatNumber(item.available)}
                      </span>
                      {item.equippedSlot && <span>One copy equipped</span>}
                    </>
                  )}
                  {"price" in item && item.alreadyOwned ? (
                    <strong>Owned</strong>
                  ) : (
                    <CartQuantity item={item} />
                  )}
                </ItemListEntry>
              ))}
            </ItemList>
          )}
          {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- A separate region announces settled cart updates without shifting focus. */}
          <p className="visually-hidden" role="status" data-cart-status="" />
        </form>
      </section>
      <div className="emporium-introduction">
        <LocationImage
          src="/images/curious-emporium.webp"
          width={1672}
          height={941}
          alt="Supply stalls and glowing crystals beneath a bronze dome."
          caption="The stalls at Curious Emporium."
        />
        <p>
          Curious Emporium buys spare gear, fish, and materials and sells
          provisions for the road. Ask where a relic came from and the
          proprietor may suddenly remember an errand.
        </p>
      </div>
    </section>
  );
}
