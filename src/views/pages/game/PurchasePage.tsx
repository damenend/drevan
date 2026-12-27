import type { Order } from "../../../services/commerce/orders";
import { SaleDetails } from "./BulkSalePage";
import type { Purchase } from "../../../services/commerce/purchases";
import { formatNumber } from "../../../utils/format-number";
import { GoldAmount } from "../../components/GoldAmount";
import { PlayerGold } from "../../components/PlayerGold";

export function PurchaseDetails({ order }: { order: Purchase }) {
  return (
    <section aria-label="Purchase details">
      {order.completedAt !== null && (
        <p>
          Purchased{" "}
          <time dateTime={new Date(order.completedAt).toISOString()}>
            {new Date(order.completedAt).toUTCString()}
          </time>
        </p>
      )}
      <ul>
        {order.lines.map((line) => (
          <li key={line.itemId}>
            {line.name} × {formatNumber(line.quantity)} ·{" "}
            <GoldAmount amount={line.price} showUnit /> each
          </li>
        ))}
      </ul>
      <p>
        {order.completedAt === null ? "Total" : "Paid"}:{" "}
        <GoldAmount amount={order.total} showUnit />
      </p>
    </section>
  );
}

export function PurchaseReview({
  order,
  gold,
  search,
}: {
  order: Purchase;
  gold: number;
  search: string;
}) {
  return (
    <section className="item-collection">
      <h1 tabIndex={-1} data-result-focus="">
        Review purchase
      </h1>
      <PlayerGold gold={gold} />
      <PurchaseDetails order={order} />
      <p>Check your items and prices. This review expires after 30 minutes.</p>
      {Object.entries({
        confirm: "Confirm purchase",
        edit: "Edit selection",
        cancel: "Cancel purchase",
      }).map(([action, label]) => (
        <form
          key={action}
          method="POST"
          action={`/game/store/${action}${search}`}
        >
          <input type="hidden" name="order" value={order.id} />
          <button
            type="submit"
            className={action !== "confirm" ? "button--secondary" : undefined}
          >
            {label}
          </button>
        </form>
      ))}
      <a className="purchase-history-link" href="/game/store/recent">
        Recent transactions
      </a>
    </section>
  );
}

export function RecentTransactions({
  orders,
  page,
  gold,
}: {
  orders: (Order | undefined)[];
  page: number;
  gold: number;
}) {
  return (
    <section className="item-collection">
      <h1>Recent transactions</h1>
      <PlayerGold gold={gold} />
      <p>
        Completed purchases, manual sales and bulk sales from the past seven
        days.
      </p>
      {!orders.length && <p>No recent transactions.</p>}
      {orders.slice(0, 10).map((order, i) =>
        order && order.operation !== "buy" ? (
          <article key={order.id}>
            <h2>
              <a
                href={`/game/store/${order.operation === "bulk-sale" ? "bulk" : "manual"}?order=${order.id}`}
              >
                {order.operation === "bulk-sale" ? "Bulk" : "Manual"} sale
                receipt {formatNumber((page - 1) * 10 + i + 1)}
              </a>
            </h2>
            <SaleDetails order={order} />
          </article>
        ) : order ? (
          <article key={order.id}>
            <h2>
              <a href={`/game/store?order=${order.id}`}>
                Purchase receipt {formatNumber((page - 1) * 10 + i + 1)}
              </a>
            </h2>
            <PurchaseDetails order={order} />
          </article>
        ) : (
          <p key={i}>
            This receipt is unavailable. Retrying it cannot repeat the
            transaction.
          </p>
        ),
      )}
      <nav className="link-nav" aria-label="Recent transactions">
        {page > 1 && (
          <a href={`/game/store/recent?page=${page - 1}`}>Newer transactions</a>
        )}
        {orders.length > 10 && (
          <a href={`/game/store/recent?page=${page + 1}`}>Older transactions</a>
        )}
        <a href="/game/store">Return to Curious Emporium</a>
      </nav>
    </section>
  );
}
