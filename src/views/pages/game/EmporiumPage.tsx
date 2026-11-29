import {
  getItemEffectLabel,
  type ItemCategory,
} from "../../../presentation/items";
import type { getEmporiumItems } from "../../../services/emporium";
import { formatNumber } from "../../../utils/format-number";
import { ItemCategoryNav } from "../../components/ItemCategoryNav";
import { ItemFigure } from "../../components/ItemFigure";
import { ItemTable } from "../../components/ItemTable";
import { LocationImage } from "../../components/LocationImage";
import { PlayerGold } from "../../components/PlayerGold";

type Stock = ReturnType<typeof getEmporiumItems>;

function CartQuantity({
  fieldId,
  itemId,
  label,
  price,
  max,
}: {
  fieldId: string;
  itemId: number;
  label: string;
  price: number;
  max?: number;
}) {
  return (
    <>
      <label htmlFor={fieldId} className="visually-hidden">
        {label}
      </label>
      <input
        type="number"
        id={fieldId}
        name={`items[item-${itemId}]`}
        defaultValue={0}
        min={0}
        max={max}
        step={1}
        data-price={price}
        className="item-quantity"
      />
    </>
  );
}

function PurchaseRow({ item }: { item: Stock["purchaseItems"][number] }) {
  const { id, name, description, effect, effectValue, price, level } = item;
  if (price === null) return null;
  return (
    <tr>
      <th scope="row">
        <ItemFigure item={item} />
      </th>
      <td>{description}</td>
      <td>{getItemEffectLabel(effect)}</td>
      <td>{effectValue === null ? "—" : formatNumber(effectValue)}</td>
      <td>{level === null ? "—" : formatNumber(level)}</td>
      <td>{formatNumber(price)} gold</td>
      <td>
        <CartQuantity
          fieldId={`item-${id}`}
          itemId={id}
          label={`Quantity of ${name}`}
          price={price}
        />
      </td>
    </tr>
  );
}

function SaleRow({ item }: { item: Stock["sellableItems"][number] }) {
  const { id, name, available, sellPrice } = item;
  if (sellPrice === null) return null;
  return (
    <tr>
      <th scope="row">
        <ItemFigure item={item} />
      </th>
      <td>{formatNumber(available)}</td>
      <td>{formatNumber(sellPrice)}</td>
      <td>
        {available === 0 ? (
          <a href="/game#equipped">Unequip in The Quarters</a>
        ) : (
          <CartQuantity
            fieldId={`sell-${id}`}
            itemId={id}
            label={`Quantity of ${name} to sell`}
            price={sellPrice}
            max={available}
          />
        )}
      </td>
    </tr>
  );
}

function PurchaseForm({
  items,
  category,
  gold,
  limitMessage,
}: {
  items: Stock["purchaseItems"];
  category: ItemCategory;
  gold: number;
  limitMessage: string;
}) {
  if (items.length === 0) return <p>No items for purchase in this category.</p>;
  return (
    <form
      id="purchase-form"
      action={
        category === "all" ? "/game/store" : `/game/store?category=${category}`
      }
      method="POST"
      data-cart-max-total={gold}
      data-cart-limit-message={limitMessage}
    >
      <ItemTable
        scrollLabel="Items for purchase"
        headingId="buy-heading"
        columns={[
          "Item",
          "Description",
          "Effect",
          "Value",
          "Level",
          "Price",
          "Quantity",
        ]}
      >
        {items.map((item) => (
          <PurchaseRow key={item.id} item={item} />
        ))}
      </ItemTable>
      {/* oxlint-disable jsx-a11y/prefer-tag-over-role -- Announce cart errors in a status region. */}
      <p
        id="purchase-message"
        className="text-error"
        role="status"
        data-cart-message=""
      />
      {/* oxlint-enable jsx-a11y/prefer-tag-over-role */}
      <button type="submit" className="button--spaced">
        Purchase
        <span data-cart-summary="" hidden>
          {" "}
          for{" "}
          <span id="total-gold" data-cart-total="">
            0
          </span>{" "}
          gold
        </span>
      </button>
    </form>
  );
}

function SaleSection({
  stock,
  limit,
  limitMessage,
  saleResult,
}: {
  stock: Omit<Stock, "purchaseItems">;
  limit: number;
  limitMessage: string;
  saleResult?: "sold" | "empty";
}) {
  const {
    sellableItems,
    hasSellableCopies,
    sellAllTotal,
    sellAllExceedsGoldLimit,
  } = stock;
  const emptyMessage = "You have nothing available to sell here.";
  return (
    <section id="sell" aria-labelledby="sell-heading">
      <h2 id="sell-heading">Sell items</h2>
      {saleResult ? (
        <p id="sale-result" tabIndex={-1} data-result-focus="">
          {saleResult === "sold" ? "Sale complete." : emptyMessage}
        </p>
      ) : (
        sellableItems.length === 0 && <p>{emptyMessage}</p>
      )}

      {sellableItems.length > 0 && (
        <form
          id="sell-form"
          action="/game/store/sell"
          method="POST"
          data-cart-max-total={hasSellableCopies ? limit : undefined}
          data-cart-limit-message={hasSellableCopies ? limitMessage : undefined}
        >
          <ItemTable
            scrollLabel="Items for sale"
            headingId="sell-heading"
            columns={["Item", "Available", "Value", "Sell quantity"]}
          >
            {sellableItems.map((item) => (
              <SaleRow key={item.id} item={item} />
            ))}
          </ItemTable>
          {hasSellableCopies && (
            <>
              <p data-cart-summary="" hidden>
                <label htmlFor="sell-total">Sale total</label>:{" "}
                <output id="sell-total" aria-live="off" data-cart-total="">
                  0
                </output>{" "}
                gold
              </p>
              {/* oxlint-disable jsx-a11y/prefer-tag-over-role -- Announce cart errors in a status region. */}
              <p
                id="sell-message"
                className="text-error"
                role="status"
                data-cart-message=""
              />
              {/* oxlint-enable jsx-a11y/prefer-tag-over-role */}
              <button type="submit" className="button--spaced">
                Sell
              </button>
            </>
          )}
        </form>
      )}
      {hasSellableCopies && (
        <form action="/game/store/sell-all" method="POST">
          <p id="sell-all-note">
            Sell all eligible items in your inventory. Equipped items will be
            retained.
          </p>
          <button
            type="submit"
            className="button--secondary"
            aria-describedby={
              sellAllExceedsGoldLimit
                ? "sell-all-note sell-all-limit"
                : "sell-all-note"
            }
            disabled={sellAllExceedsGoldLimit}
          >
            Sell all
            {Number.isSafeInteger(sellAllTotal)
              ? ` for ${formatNumber(sellAllTotal)} gold`
              : ""}
          </button>
          {sellAllExceedsGoldLimit && (
            <span id="sell-all-limit">{limitMessage}</span>
          )}
        </form>
      )}
    </section>
  );
}

export function EmporiumPage({
  stock,
  category,
  purchaseCategories,
  gold,
  purchaseLimitMessage,
  purchaseError,
  purchased,
  saleLimit,
  saleLimitMessage,
  saleResult,
}: {
  stock: Stock;
  category: ItemCategory;
  purchaseCategories: Partial<Record<ItemCategory, string>>;
  gold: number;
  purchaseLimitMessage: string;
  purchaseError?: string;
  purchased: boolean;
  saleLimit: number;
  saleLimitMessage: string;
  saleResult?: "sold" | "empty";
}) {
  return (
    <section>
      <h1>Curious Emporium</h1>
      <LocationImage
        src="/images/curious-emporium.webp"
        width={1672}
        height={941}
        alt="Supply stalls and glowing crystals beneath a bronze dome."
        caption="The stalls at Curious Emporium."
      />
      <p>
        Curious Emporium buys spare gear, fish, and materials and sells
        provisions for the road. Ask where a relic came from and the proprietor
        may suddenly remember an errand.
      </p>
      <PlayerGold gold={gold} />
      <h2 id="buy-heading" tabIndex={-1}>
        Buy items
      </h2>
      {purchased && (
        <p tabIndex={-1} data-result-focus="">
          Purchase complete.
        </p>
      )}
      {purchaseError && (
        <p className="text-error" tabIndex={-1} data-result-focus="">
          {purchaseError}
        </p>
      )}
      <ItemCategoryNav
        label="Purchase categories"
        path="/game/store"
        headingId="buy-heading"
        categories={purchaseCategories}
        category={category}
      />
      <PurchaseForm
        items={stock.purchaseItems}
        category={category}
        gold={gold}
        limitMessage={purchaseLimitMessage}
      />
      <SaleSection
        stock={stock}
        limit={saleLimit}
        limitMessage={saleLimitMessage}
        saleResult={saleResult}
      />
    </section>
  );
}
