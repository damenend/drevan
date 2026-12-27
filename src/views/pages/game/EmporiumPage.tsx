import type { EquipmentComparison } from "../../../presentation/equipment-comparison";
import type {
  ManualSale,
  BulkSale as SaleOrder,
} from "../../../services/commerce/orders";
import { inventoryCategories } from "../../../presentation/items";
import type { Purchase } from "../../../services/commerce/purchases";
import { PurchaseDetails } from "./PurchasePage";
import { GoldAmount } from "../../components/GoldAmount";
import { matchesItemCategory } from "../../../services/inventory/item-rules";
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
} from "../../../services/commerce/emporium";
import { formatNumber } from "../../../utils/format-number";
import {
  ItemCollectionControls,
  ItemCollectionEmpty,
} from "../../components/ItemCollectionControls";
import { ItemList, ItemListEntry } from "../../components/ItemList";
import { EquipmentModifierHelp } from "../../components/EquipmentModifierHelp";
import { LocationImage } from "../../components/LocationImage";
import { PlayerGold } from "../../components/PlayerGold";

type SalePreview = ReturnType<typeof getEmporiumSalePreview>;
type StockItem =
  | ReturnType<typeof getEmporiumPurchaseItems>[number]
  | SalePreview["sellableItems"][number];

function CartQuantity({
  item,
  quantity,
}: {
  item: StockItem;
  quantity?: number;
}) {
  const buy = "price" in item;
  const fieldId = `${buy ? "item" : "sell"}-${item.id}`;
  return (
    <div className="emporium-quantity">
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
        defaultValue={quantity ?? 0}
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

export function PurchaseEditor({
  lines,
  source,
  review,
  scope,
  gold,
  search,
  error,
}: {
  lines: {
    itemId: number;
    quantity: number;
    name: string;
    item?: ReturnType<typeof getEmporiumPurchaseItems>[number];
  }[];
  source: string;
  review: string;
  scope: string;
  gold: number;
  search: string;
  error?: string;
}) {
  return (
    <section className="item-collection">
      <h1>Edit purchase</h1>
      <PlayerGold gold={gold} />
      <Notification
        id="purchase-result"
        focus
        variant={error ? "error" : "info"}
      >
        {error ?? "Edit your selection and review it again."}
      </Notification>
      <p>
        Set a quantity to zero to remove an item. Unavailable items are left out
        of the next review.
      </p>
      <form
        method="POST"
        action={`/game/store/review${search}`}
        data-purchase-editor={scope}
      >
        <input type="hidden" name="review" value={review} />
        <input type="hidden" name="editing" value={source} />
        <ul>
          {lines.map(({ itemId, item, name, quantity }) => (
            <li key={itemId}>
              <strong>{name}</strong>
              {" · "}
              {item ? (
                <>
                  <GoldAmount amount={item.price} showUnit /> each
                  <CartQuantity item={item} quantity={quantity} />
                </>
              ) : (
                "Unavailable"
              )}
            </li>
          ))}
        </ul>
        {lines.some((line) => line.item) && (
          <button type="submit">Review purchase</button>
        )}
      </form>
      <a href={`/game/store${search}#buy-heading`}>Return to Buy items</a>
    </section>
  );
}

function BulkSale({
  token,
  sale,
  action,
  categoryLabel,
  limitMessage,
}: {
  sale: SalePreview;
  token: string;
  action: string;
  categoryLabel?: string;
  limitMessage: string;
}) {
  if (!sale.hasSellableCopies) return null;
  return (
    <form action={action} method="POST">
      <input type="hidden" name="bulk" value={token} />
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
        Review sale of all {categoryLabel?.toLowerCase() ?? "eligible items"}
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
  reviewToken,
  bulkToken,
  pendingManual,
  pendingSales,
  purchase,
  pending,
  receipt,
}: {
  view: "buy" | "sell";
  collection: ItemCollection<
    StockItem & { healingCapacity?: number; comparison?: EquipmentComparison }
  >;
  categories: ItemCategories;
  gold: number;
  limitMessage: string;
  sale?: SalePreview;
  feedback?: string;
  variant: NotificationVariant;
  draftScope: string;
  reviewToken?: string;
  bulkToken?: string;
  pendingManual: ManualSale[];
  pendingSales: SaleOrder[];
  purchase?: Purchase;
  pending: Purchase[];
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
      className="item-collection"
      data-draft-scope={draftScope}
      data-store-view={view}
      data-cart-receipt={receipt}
      data-sale-stock={
        sale &&
        JSON.stringify(
          sale.sellableItems.map(({ id, name, available, sellPrice }) => ({
            id: String(id),
            name,
            available,
            price: sellPrice,
          })),
        )
      }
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
        <a href="/game/store/recent">Recent transactions</a>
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
        {purchase && <PurchaseDetails order={purchase} />}
        {pending.length > 0 && (
          <section aria-labelledby="pending-heading">
            <h3 id="pending-heading">Pending purchases</h3>
            <p>
              Open a review to edit or cancel it. Starting a separate purchase
              leaves earlier reviews open.
            </p>
            <ul>
              {pending.map((order) => (
                <li key={order.id}>
                  <a
                    href={`/game/store${itemCollectionSearch(collection.query, { order: order.id })}`}
                  >
                    Review {order.lines[0].name} ×{" "}
                    {formatNumber(order.lines[0].quantity)}
                    {order.lines.length > 1 ? " and more" : ""} ·{" "}
                    {formatNumber(order.total)} gold
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
        {pendingManual.length > 0 && (
          <section aria-label="Pending manual sales">
            <h3>Pending manual sales</h3>
            <p>
              Continue a review below or submit quantities for a separate sale.
            </p>
            <ul>
              {pendingManual.map((order) => (
                <li key={order.id}>
                  <a
                    className="pending-sale"
                    href={`/game/store/manual?order=${order.id}`}
                  >
                    Review {order.lines[0].name} ×{" "}
                    {formatNumber(order.lines[0].quantity)}
                    {order.lines.length > 1 ? " and more" : ""} ·{" "}
                    {formatNumber(order.total)} gold · {order.id.slice(0, 8)}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
        {pendingSales.length > 0 && (
          <section aria-label="Pending bulk sales">
            <h3>Pending bulk sales</h3>
            <ul>
              {pendingSales.map((order) => (
                <li key={order.id}>
                  <a
                    className="pending-sale"
                    href={`/game/store/bulk?order=${order.id}`}
                  >
                    Review {inventoryCategories[order.category]} ·{" "}
                    {formatNumber(order.total)} gold · {order.id.slice(0, 8)}
                  </a>
                </li>
              ))}
            </ul>
          </section>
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
        {sale && bulkToken && (
          <BulkSale
            token={bulkToken}
            sale={sale}
            action={`/game/store/bulk/review${search}`}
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
          action={`/game/store${buy ? "/review" : "/manual/review"}${search}`}
          method="POST"
          data-cart-max-total={buy ? gold : Number.MAX_SAFE_INTEGER - gold}
          data-cart-limit-message={limitMessage}
        >
          {reviewToken && (
            <input type="hidden" name="review" value={reviewToken} />
          )}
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
                Available gold: <GoldAmount amount={gold} />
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
                <button type="submit">
                  {!buy
                    ? pendingManual.length
                      ? "Review separate sale"
                      : "Review sale"
                    : pending.length
                      ? "Review separate purchase"
                      : "Review purchase"}
                </button>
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
                  comparison={item.comparison}
                >
                  <span>
                    <GoldAmount
                      as="strong"
                      amount={"price" in item ? item.price : item.sellPrice}
                      showUnit
                    />{" "}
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
