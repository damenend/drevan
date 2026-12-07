# Use paginated item lists and keep Emporium drafts in the browser

**Status.** Accepted for V2 and implemented. [V2.4 UX follow-up](../../planning/v2-implementation-roadmap.md#v24-ux-follow-up)

## Item presentation and navigation

The earlier item tables made players read across columns on narrow screens, where icons, descriptions, effects, and eligibility were difficult to associate with a quantity or action. The shared item figure and list keep those details together. Each workflow supplies its own controls and context because buying, selling, and equipping have different consequences. Expedition rewards reuse the compact figure. [Item design patterns](../../design/design-system.md#character-management)

Curious Emporium exposes Buy and Sell as links within one location. Putting both lists on the same page made access to selling depend on the length of the purchase catalog. URL-addressable views let players go directly to either task and use browser history while keeping the same location art, description, and balance. Category and page links use their own labels. The optional usable-equipment filter supports immediate upgrades while leaving future gear visible by default. It uses the same requirement results as equipping, includes other item types, and is available on Buy and in The Quarters.

Numbered pages with Previous, Next, First, and Last links make large collections predictable. Infinite scrolling would introduce loading and focus behavior and make it harder to resume a place in a collection. Express reads the requested view and filters, collects the relevant stock or inventory in stable order, applies the filters, and slices 15 rows. SQLite paging can become worthwhile for substantially larger catalogs. For the current scale, filtering the loaded collection keeps the requirement logic in one place and limits the HTML sent to the browser.

## Transaction state and checkout

The store browser module keeps two drafts in `sessionStorage`, one for Buy and one for Sell, using catalog item IDs as keys. The server supplies an opaque digest of the sign-in session to scope the drafts. Names and prices come from rendered rows and are useful for previewing hidden selections. Visiting a page that contains a selected item refreshes its preview data. The server reads current prices and quantities from SQLite when checkout runs. Last-seen prices can differ from current prices after a catalog change, and an item that no longer qualifies can make the full transaction fail. Players can remove it from the selection review.

Drafts survive page, category, eligibility, and workflow changes, as well as refresh and departures from the Emporium in the same tab and sign-in session. The next sign-in gets a new scope, and its first Emporium visit removes the old drafts from that tab. Closing the tab normally ends its browser storage session. On success, the server returns the submitted receipt in the redirect. A matching receipt clears the completed workflow once, leaving the other draft intact. A failed submission leaves the draft available for correction.

The bar keeps totals and the submit action within reach while scrolling. Its optional inline review lists all selections and provides removal controls. On short viewports, including when an on-screen keyboard takes up enough room, the bar returns to the document flow. In The Quarters, actions operate on one item immediately and report their result in the relevant section.

A server-held draft would require writes for quantity adjustments and rules for collisions between tabs. A client-rendered collection would add its own navigation and data-fetching lifecycle. Native links and form submissions keep full-page rendering and server validation consistent with the rest of the game. When browser storage is unavailable, the enhancement works for the active document. Without JavaScript, each rendered page can still submit its own quantities. [Rendering architecture](../architecture.md#rendering-and-browser-behavior)
