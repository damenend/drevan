# Curious Emporium checkout

**Integrated on `epic/ruins-v2`** through [purchases #114](https://github.com/damenend/drevan/pull/114), [bulk sales #115](https://github.com/damenend/drevan/pull/115) and [manual sales #116](https://github.com/damenend/drevan/pull/116). This record preserves design decisions. The [economy guide](../gameplay/economy.md#buy-and-sell) owns current behavior.

Players review every item, quantity and price before confirming a purchase, a manual sale or **Sell all**. If the response disappears, they can retry and recover the original receipt without paying, receiving items or selling twice. To repeat the trade deliberately, they start a new order.

## What changes

[Current checkout](../gameplay/economy.md#buy-and-sell) uses reviewed orders for all three operations. The [purchase journey](../../tests/purchase-journey.test.ts), [bulk sale journey](../../tests/bulk-sale-journey.test.ts), [manual sale journey](../../tests/manual-sale-journey.test.ts) and [browser checks](../../scripts/test-accessibility.mjs) exercise recovery.

## Bulk sale decisions

The maintainer approved these choices for ENG.6b.3c.

1. Reuse the shared order lifecycle and migration 0031. Separate operation signatures, snapshot readers and pending authority.
2. Review every eligible line across the signed category, including an explicit All scope.
3. Require server-side confirmation or cancellation. Keep manual quantities separate.
4. Compare all bound values under one write lock. A changed selection closes the order without gameplay effects.
5. Allow multiple outstanding reviews and reserve no stock.
6. Preserve Buy and manual Sell drafts. Refresh off-page availability and prices and block invalid selections.
7. List purchases and bulk sales together in owner history with stable ordering and historical prices.
8. Reject empty, unsafe or oversized selections as a whole. Allow up to 256 distinct lines and 65,536 UTF-8 bytes.
9. Retire immediate bulk POSTs and isolate new destinations from the old server. Advance the compatibility marker and require a controlled update.

## Manual sale decisions

The maintainer approved these choices for ENG.6b.3d.

1. Extend 0031 with an explicit `manual-sale` operation. Keep existing signatures and snapshots readable. Resolve equivalent retries by signed identity before quoting. Allow 30 minutes to initiate, another 30 to confirm and seven days to recover a receipt.
2. Freeze each selected catalog and inventory row ID, quantity, unit sell price, display name and total proceeds. Category and page only guide navigation.
3. Check sufficient eligible copies under the write lock. Selling two of ten still works if eight remain on that row. A bulk review requires all ten. Apply current remainders, credit and completion atomically.
4. Separate optional browser preview from server review, explicit confirmation and the owner's historical receipt. Only the original sign-in may act on pending work.
5. Close old confirmations on edit or cancellation. Recover all lines, including unavailable ones. Give replacement submissions their own stable identity.
6. Reserve nothing. Independent sales may both succeed. Revalidate each manual or bulk order against the result of any earlier trade.
7. Keep the editable selection separate from other drafts. Clear only the completed order's draft. Preserve native correction and revalidate after bulk sales.
8. Correct the PR #115 reopening issue for both sale types. Explain known refusals immediately. When the reason is absent or unknown, say the review closed without selling. URL feedback grants no authority.
9. Reject unsafe values and selections over 256 lines or 65,536 UTF-8 bytes. Retire direct manual sales and isolate new forms from the earlier build. Require the [controlled transition](../development/database.md#emporium-orders).

## From draft to receipt

- **Draft.** Keep editable Buy and Sell selections separate in the browser, following [ADR 0003](../development/decisions/0003-item-collection-navigation.md). Preserve current-page entry without JavaScript and cross-page selection with JavaScript. Keep the current page usable if storage fails. Preserve correctable selections and clear only the draft matching a completed order. After a bulk sale, keep the manual draft and revalidate affected lines.
- **Review.** Both native and JavaScript-enhanced forms require itemized review and explicit confirmation. The server creates a unique pending order for the owner. Repeating the same review request recovers that order. Freeze the normalized selection (consistent item IDs and quantities) and server-derived unit prices. Editing cancels or supersedes the old confirmation. A new review gets a new identity even for identical contents.
- **Tabs and history.** Independent orders can coexist. A duplicated tab carrying the same order shares its outcome. Double submissions, Back, Forward and Refresh cannot repeat effects or revive superseded orders. Never infer identity from contents or timing alone.
- **Authority.** Preserve request origin, authentication and expedition guards. Only the originating sign-in can confirm pending work. Logout, session expiry or replacement ends that authority. The owner can sign in again to recover completed receipts during retention. Other accounts cannot inspect or confirm an order.
- **Lifetime.** Pending orders expire 30 minutes after review. Keep completed receipts for seven days after completion. Limit the work in each automatic cleanup pass. Cancelled, superseded, rejected, expired, unknown or purged confirmations cannot start another transaction or create an order.
- **Recent transactions.** Give owners a small Emporium list of their completed purchases, manual sales and bulk sales during retention. Show each item, quantities, original unit prices, totals and completion times. Distinguish historical values from current balances. Keep no permanent ledger or analytics.

## Confirming an order

1. Check the owner and request against the order. If already completed, return the saved result before checking current funds or item ownership. Later play cannot change that receipt.
2. For a valid pending order, recheck applicable stock, ownership, permanent-item limits, equipment, protection, funds and safe integer limits. Reject any change in reviewed contents or unit prices, up or down. Never substitute, partially fill or silently reprice. A known business refusal leaves gameplay unchanged and requires fresh review.
3. Commit completion, inventory and gold in one database transaction so all three succeed together. Roll back all related writes on technical failure. If the outcome is uncertain, resolve it against the same order. Never automatically create a replacement.

**Manual sales** cover only the selected quantities. Recheck their availability and prices. **Sell all** must show every eligible line across every page of the [authorized category](../../src/services/inventory/item-rules.ts). Bind the category and each catalog item ID, inventory stack ID, eligible quantity and unit sell price. The catalog ID identifies the kind of item. The stack ID identifies the player's specific inventory row.

Recompute the entire eligible category inside the transaction, reserving equipped copies and excluding protected stacks. Any mismatch refuses the whole sale without writes and requires fresh review. Equal totals can hide substitutions. Ignore changes outside the category. An exactly restored selection on the original stacks can pass while the review is valid. Deleting and reacquiring a stack changes its ID. A completed confirmation only recovers its receipt.

## Storage and rollout

Use one dedicated game SQLite table for pending orders and completed results. Use ordinary indexed columns for ownership, lifecycle and uniqueness. Validate item details as size-limited, versioned JSON so readers can identify the format. Keep authentication in the session store. Omit raw session IDs and unnecessary personal data. Preserve and isolate malformed or unsupported records. Never rerun an unreadable result. Keep unrelated play and logout available.

The [tracked migration](../../drizzle/0031_commerce_orders.sql) preserves existing saves. Verify the schema at startup and plan a [controlled update](../development/workflow.md#review-application-deployment-compatibility). Test the actual candidate and fallback releases on disposable copies with existing saves and sessions, old forms reaching new code, new confirmations reaching older code, restarts and backup restoration. An older release may open the database yet repeat a completed trade. Compatibility and rollout approval remain open.

## Acceptance examples

These examples describe expected outcomes. See the [engineering record](engineering-foundations-roadmap.md#commerce-decisions) for historical results. Follow the [separate milestone gates](engineering-foundations-roadmap.md#eng6--integrated-review). For each scope, assert persisted state under concurrency, rollback, restart and migration. Exercise history, native and enhanced forms, keyboard use and accessibility.

| Scope     | Exercise                                                                                                                                                              | Expected result                                                                                                                                                                                                     |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ENG.6b.3b | Start with 125 gold and three Lesser Potions. Confirm one at 5 gold, lose the response and retry. Then place a deliberate second order.                               | Retry returns the original receipt at 120 gold and four potions. The second order leaves 115 gold and five. Also recover after spending the last gold or acquiring a permanent item.                                |
| ENG.6b.3b | Duplicate a review and confirm concurrently from two tabs. Then try independent orders. Edit a review or change a unit price up or down.                              | The duplicate produces one order and one effect. Both independent orders can succeed if affordable. If only one is affordable, refuse the other without partial changes. Block the edited or repriced confirmation. |
| ENG.6b.3c | Review one spare sword for 10 gold. Separately add a spare, substitute an equal-value item, change eligibility or recreate the stack.                                 | Refuse each stale sale without writes. An unrelated fish leaves a weapons review valid. Accept unchanged multi-page selections and exactly restored values on the same stacks. Retry returns only the receipt.      |
| ENG.6b.3d | Sell two of ten fish manually and retry. Run a separate bulk sale with a manual draft present.                                                                        | Eight fish remain after retry. The bulk sale preserves the draft and revalidates affected lines.                                                                                                                    |
| All three | Fail the completion write. Separately lose the redirect after commit and restart. Exercise sign-in changes, wrong-owner access, expiry, cleanup and damaged receipts. | Roll back the failed write completely. Recover the committed result after restart. Enforce access and retention limits without replay.                                                                              |

Keep current economy values. Exclude per-copy tracking, new merchants, trading, general retry infrastructure and unrelated refactoring.
