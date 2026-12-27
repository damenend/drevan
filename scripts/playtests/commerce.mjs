import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { formatNumber } from "../../src/utils/format-number.ts";

// Both HTTP responses and browser snapshots contain the rendered currency span.
function goldMarkup(amount) {
  return `<span class="currency">${formatNumber(amount)} gold</span>`;
}

// Build the expected ledger from the fixture catalog before touching the form.
export function expectTrade(database, userId, selection, selling) {
  const balance = () =>
    database.prepare("SELECT gold FROM users WHERE id=?").pluck().get(userId);
  const stock = () =>
    new Map(
      database
        .prepare(
          "SELECT item_id,quantity FROM inventory WHERE user_id=? AND quantity>0 ORDER BY item_id",
        )
        .all(userId)
        .map((row) => [row.item_id, row.quantity]),
    );
  const before = stock(),
    after = new Map(before),
    gold = balance();
  const sign = selling ? -1 : 1;
  let total = 0;
  const items = {};
  const lines = Object.entries(selection).map(([name, count]) => {
    const item = database
      .prepare("SELECT id,price,sell_price FROM items WHERE name=?")
      .get(name);
    const price = selling ? item.sell_price : item.price;
    assert.ok(Number.isSafeInteger(price));
    total += count * price;
    items["item-" + item.id] = count;
    const next = (before.get(item.id) ?? 0) + sign * count;
    if (next) after.set(item.id, next);
    else after.delete(item.id);
    const itemLabel = `${renderToStaticMarkup(name)} × ${formatNumber(count)}`;
    const line = `${itemLabel} · ${goldMarkup(price)} each`;
    return selling
      ? `${line} · ${goldMarkup(count * price)} for this stack`
      : line;
  });
  return {
    items,
    check(html, order, completed) {
      const label = selling ? "Sale" : "Purchase";
      const details = html
        .split('aria-label="' + label + ' details">')[1]
        ?.split("</section>")[0];
      assert.ok(details);
      assert.equal(details.split("<li").length - 1, lines.length);
      for (const line of lines) {
        assert.ok(details.includes(`>${line}</li>`), line);
      }
      const prefix = selling
        ? completed
          ? "Received"
          : "You receive"
        : completed
          ? "Paid"
          : "Total";
      assert.ok(details.includes(`<p>${prefix}: ${goldMarkup(total)}</p>`));
      if (completed)
        assert.ok(
          html.includes(
            "data-" +
              (selling ? "manual" : "cart") +
              '-receipt="' +
              order +
              '"',
          ),
        );
      else assert.ok(html.includes('name="order" value="' + order + '"'));
      assert.equal(balance(), completed ? gold - sign * total : gold);
      assert.deepEqual(stock(), completed ? after : before);
    },
  };
}
