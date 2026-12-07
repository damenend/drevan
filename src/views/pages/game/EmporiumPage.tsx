import type { CharacterClass } from "../../../db/schema";
import type { ItemCategory } from "../../../presentation/items";
import { getEquipmentRequirements } from "../../../services/equipment";
import type { EmporiumStock } from "../../../services/emporium";
import { formatNumber } from "../../../utils/format-number";
import { ItemCategoryNav } from "../../components/ItemCategoryNav";
import { ItemList, ItemListEntry } from "../../components/ItemList";
import { LocationImage } from "../../components/LocationImage";
import { PlayerGold } from "../../components/PlayerGold";

type Shopper = { level: number; characterClass: CharacterClass };

function CartQuantity({
  fieldId,
  itemId,
  labelSuffix,
  price,
  max,
}: {
  fieldId: string;
  itemId: number;
  labelSuffix: string;
  price: number;
  max?: number;
}) {
  return (
    <div className="item-list__quantity">
      <label htmlFor={fieldId}>
        Quantity<span className="visually-hidden"> {labelSuffix}</span>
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
      />
    </div>
  );
}

function PurchaseForm({
  items,
  character,
  category,
  gold,
  limitMessage,
}: {
  items: EmporiumStock["purchaseItems"];
  character: Shopper;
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
      <ItemList headingId="buy-heading">
        {items.map((item) => (
          <ItemListEntry
            key={item.id}
            item={item}
            requirements={getEquipmentRequirements(
              item,
              character.level,
              character.characterClass,
            )}
          >
            <span>
              <strong className="currency">
                {formatNumber(item.price)} gold
              </strong>{" "}
              each
            </span>
            <CartQuantity
              fieldId={`item-${item.id}`}
              itemId={item.id}
              labelSuffix={`of ${item.name}`}
              price={item.price}
            />
          </ItemListEntry>
        ))}
      </ItemList>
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
  character,
  limit,
  limitMessage,
  saleResult,
}: {
  stock: Omit<EmporiumStock, "purchaseItems">;
  character: Shopper;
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
          <ItemList headingId="sell-heading">
            {sellableItems.map((item) => (
              <ItemListEntry
                key={item.id}
                item={item}
                requirements={getEquipmentRequirements(
                  item,
                  character.level,
                  character.characterClass,
                )}
              >
                <span>
                  <strong className="currency">
                    {formatNumber(item.sellPrice)} gold
                  </strong>{" "}
                  each
                </span>
                <span>Available: {formatNumber(item.available)}</span>
                {item.available === 0 ? (
                  <a href="/game#equipped">Unequip in The Quarters</a>
                ) : (
                  <CartQuantity
                    fieldId={`sell-${item.id}`}
                    itemId={item.id}
                    labelSuffix={`of ${item.name} to sell`}
                    price={item.sellPrice}
                    max={item.available}
                  />
                )}
              </ItemListEntry>
            ))}
          </ItemList>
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
  character,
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
  stock: EmporiumStock;
  character: Shopper;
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
        character={character}
        items={stock.purchaseItems}
        category={category}
        gold={gold}
        limitMessage={purchaseLimitMessage}
      />
      <SaleSection
        character={character}
        stock={stock}
        limit={saleLimit}
        limitMessage={saleLimitMessage}
        saleResult={saleResult}
      />
    </section>
  );
}
