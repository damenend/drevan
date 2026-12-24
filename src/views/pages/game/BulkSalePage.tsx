import type { BulkSale } from "../../../services/commerce-orders";
import { inventoryCategories } from "../../../presentation/items";
import { formatNumber } from "../../../utils/format-number";
import { GoldAmount } from "../../components/GoldAmount";
import { PlayerGold } from "../../components/PlayerGold";
import { Notification } from "../../components/Notification";

export function BulkSaleDetails({ order }: { order: BulkSale }) {
  return (
    <section aria-label="Sale details">
      <p>Category: {inventoryCategories[order.category]}</p>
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
          <li key={line.itemId}>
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

export function BulkSalePage({
  order,
  gold,
  error,
  search,
}: {
  order: BulkSale;
  gold: number;
  error?: string;
  search: string;
}) {
  const pending = order.status === "pending";
  const completed = order.status === "completed";
  return (
    <section className="item-collection bulk-sale">
      <h1 tabIndex={-1} data-result-focus="">
        {pending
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
      {(pending || completed) && <BulkSaleDetails order={order} />}
      {pending && (
        <>
          <p>
            Confirm to sell every listed copy across all pages. Equipped copies
            and protected stacks stay in your inventory. This review expires
            after 30 minutes.
          </p>
          {(["confirm", "cancel"] as const).map((action) => (
            <form
              key={action}
              method="POST"
              action={`/game/store/bulk/${action}${search}`}
            >
              <input type="hidden" name="order" value={order.id} />
              <button
                type="submit"
                className={
                  action === "cancel" ? "button--secondary" : undefined
                }
              >
                {action === "confirm" ? "Confirm sale" : "Cancel sale"}
              </button>
            </form>
          ))}
        </>
      )}
      <nav className="link-nav link-nav--activities" aria-label="Sale options">
        <a href={`/game/store${search}#sell-heading`}>Return to Sell items</a>
        <a href="/game/store/recent">Recent transactions</a>
      </nav>
    </section>
  );
}
