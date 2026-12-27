import type { manualEditorLines } from "../../../services/commerce/emporium";
import type { BulkSale, ManualSale } from "../../../services/commerce/orders";
import { inventoryCategories } from "../../../presentation/items";
import { formatNumber } from "../../../utils/format-number";
import { GoldAmount } from "../../components/GoldAmount";
import { PlayerGold } from "../../components/PlayerGold";
import { Notification } from "../../components/Notification";

export function SaleDetails({ order }: { order: BulkSale | ManualSale }) {
  const receipt =
    order.operation === "manual-sale" && order.status === "completed";
  return (
    <section aria-label="Sale details">
      {order.operation === "bulk-sale" && (
        <p>Category: {inventoryCategories[order.category]}</p>
      )}
      {order.completedAt !== null && (
        <p>
          Sold{" "}
          <time dateTime={new Date(order.completedAt).toISOString()}>
            {new Date(order.completedAt).toUTCString()}
          </time>
        </p>
      )}
      <ul>
        {order.lines.map((line) => (
          <li
            key={line.itemId}
            data-sold-item={receipt ? line.itemId : undefined}
            data-sold-quantity={receipt ? line.quantity : undefined}
          >
            {line.name} × {formatNumber(line.quantity)} ·{" "}
            <GoldAmount amount={line.price} showUnit /> each ·{" "}
            <GoldAmount amount={line.quantity * line.price} showUnit /> for this
            stack
          </li>
        ))}
      </ul>
      <p>
        {order.completedAt === null ? "You receive" : "Received"}:{" "}
        <GoldAmount amount={order.total} showUnit />
      </p>
    </section>
  );
}

export function SalePage({
  order,
  gold,
  error,
  search,
  scope,
  editUrl,
}: {
  order: BulkSale | ManualSale;
  gold: number;
  error?: string;
  search: string;
  scope?: string;
  editUrl?: string;
}) {
  const manual = order.operation === "manual-sale";
  const pending = order.status === "pending";
  const completed = order.status === "completed";
  return (
    <section
      className="item-collection bulk-sale"
      data-manual-receipt={manual && completed ? order.id : undefined}
      data-scope={scope}
    >
      <h1 tabIndex={-1} data-result-focus="">
        {manual
          ? pending
            ? "Review sale"
            : completed
              ? "Manual sale receipt"
              : "Manual sale"
          : pending
            ? "Review bulk sale"
            : completed
              ? "Bulk sale receipt"
              : "Bulk sale"}
      </h1>
      {!pending && (
        <Notification
          variant={completed ? "success" : error ? "error" : "info"}
        >
          {completed
            ? "Sale complete."
            : (error ?? "Sale cancelled. Nothing sold.")}
        </Notification>
      )}
      <PlayerGold gold={gold} />
      {(pending || completed) && <SaleDetails order={order} />}
      {pending && (
        <>
          <p>
            {manual
              ? "Confirm to sell only the quantities shown. Extra copies stay in your inventory."
              : "Confirm to sell every listed copy across all pages."}{" "}
            Equipped copies and protected stacks stay in your inventory. This
            review expires after 30 minutes.
          </p>
          {(manual ? ["confirm", "edit", "cancel"] : ["confirm", "cancel"]).map(
            (action) => (
              <form
                key={action}
                method="POST"
                action={`/game/store/${manual ? "manual" : "bulk"}/${action}${search}`}
              >
                <input type="hidden" name="order" value={order.id} />
                <button
                  type="submit"
                  className={
                    action === "cancel" ? "button--secondary" : undefined
                  }
                >
                  {action === "confirm"
                    ? "Confirm sale"
                    : action === "edit"
                      ? "Edit selection"
                      : "Cancel sale"}
                </button>
              </form>
            ),
          )}
        </>
      )}
      <nav className="link-nav link-nav--activities" aria-label="Sale options">
        {editUrl && <a href={editUrl}>Edit selection</a>}
        <a href={`/game/store${search}#sell-heading`}>Return to Sell items</a>
        <a href="/game/store/recent">Recent transactions</a>
      </nav>
    </section>
  );
}

export function ManualEditor({
  lines,
  gold,
  search,
  source,
  token,
  scope,
  error,
}: {
  lines: ReturnType<typeof manualEditorLines>;
  gold: number;
  search: string;
  source: string;
  token: string;
  scope: string;
  error?: string;
}) {
  return (
    <section className="item-collection bulk-sale">
      <h1 tabIndex={-1} data-result-focus="">
        Edit selection
      </h1>
      {error && (
        <Notification id="sale-result" variant="error">
          {error}
        </Notification>
      )}
      <PlayerGold gold={gold} />
      <p>
        Enter the quantities to review. Set a quantity to 0 to remove that item.
      </p>
      <form
        action={`/game/store/manual/review${search}`}
        method="POST"
        data-manual-editor={scope}
        data-source={source}
      >
        <input type="hidden" name="review" value={token} />
        {lines.map((line) => (
          <p key={line.itemId}>
            <label>
              {line.name} · {formatNumber(line.available)} available{" "}
              {line.protected ? (
                "(protected)"
              ) : !line.available ? (
                "(unavailable)"
              ) : (
                <>
                  <GoldAmount amount={line.price} showUnit /> each
                </>
              )}{" "}
              · Quantity{" "}
              <input
                type="number"
                name={`items[item-${line.itemId}]`}
                min={0}
                max={line.available}
                defaultValue={line.quantity}
                data-item={line.itemId}
                data-item-name={line.name}
                data-price={line.price}
              />
            </label>
          </p>
        ))}
        <button type="submit">Review sale</button>
      </form>
      <nav className="link-nav link-nav--activities" aria-label="Sale options">
        <a href={`/game/store${search}#sell-heading`}>Return to Sell items</a>
        <a href="/game?view=equipment#equipped">Unequip in The Quarters</a>
        <a href="/game?view=inventory#inventory-heading">
          Open The Quarters inventory
        </a>
      </nav>
    </section>
  );
}
