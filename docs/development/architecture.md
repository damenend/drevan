# Application architecture

Express is the web server framework. It receives each HTTP request and sends it through middleware, which performs shared steps such as reading a session or checking the request origin. A route matches a method and path, such as POST to `/game/store`. The handler for that route decides which game action to call and which response to send.

TypeScript services hold rules shared by multiple actions. Drizzle is the object-relational mapper (ORM). It translates typed table operations into SQL for SQLite, the engine that stores data in local files. For a game action that changes multiple records, a transaction commits all related changes together or rolls them back together. [Database development](database.md)

React renders typed TSX components into HTML on the server. A browser receives a complete page and can use its links and forms immediately. Small JavaScript modules enhance selected interactions through the DOM. Drevan has no browser React application or shared client-side React state.

```mermaid
flowchart LR
    Browser["Browser"]
    Express["Express middleware and route"]
    Rules["TypeScript service"]
    DB["Drizzle and SQLite"]
    View["React HTML renderer"]
    Browser -->|"GET or form POST"| Express
    Express --> Rules
    Rules -->|"Read or write"| DB
    Express --> View
    View -->|"HTML"| Browser
    Express -->|"Redirect after save"| Browser
```

## Requests, authentication, and sessions

Authentication establishes who a player is. Signup stores an Argon2 password hash and creates the character and starter inventory together. Login checks the password against the hash. A session remembers the signed-in player between requests. The browser sends a signed session ID cookie, and the server uses that ID to find the session and load the player. Authorization checks whether that player may perform the requested action, for example, whether their expedition status permits opening the shop. [Account routes](../../src/routes/auth.tsx) · [Authentication middleware](../../src/middleware/auth.ts) · [Game router](../../src/routes/game/index.tsx)

[`src/app.ts`](../../src/app.ts) configures parsing, static files, sessions, and error handlers. Production validates the game schema and checks the [required catalog rows](database.md#set-up-a-fresh-local-database) before opening the listener. The [public router](../../src/routes/index.ts) mounts the homepage, account actions, and game routes. The homepage shows login by default. `/?view=register` opens signup. Validation and credential or duplicate-account errors render the relevant form and status, restoring the submitted email and, for signup, the name and valid avatar choice. Password fields remain blank. Signup with a missing starter catalog goes through the [shared error handler](../../src/middleware/errors.tsx) with a 503.

The [authentication middleware](../../src/middleware/auth.ts) loads the player from the session's user ID. [Login and signup](../../src/routes/auth.tsx) replace and save the session before redirecting. Login returns the player to a saved expedition when one exists. The [game router](../../src/routes/game/index.tsx) requires authentication and controls which actions are available during expeditions. The Registry and player profiles expose game IDs, names, and levels to signed-in players. Profiles also show the chosen avatar.

Production uses a [separate SQLite session store](../../src/db/session-store.ts) at `SESSION_DB_PATH`. Signed session cookies use Secure, HttpOnly, and SameSite=Lax. Persisted sessions expire after seven days of inactivity. Expired rows are rejected on lookup and pruned on startup and hourly. Logout and deleted accounts invalidate the stored session. Development defaults to an in-memory session with a browser-session cookie. See the [deployment guide](deployment.md#4-create-private-settings-and-check-shared-storage).

State-changing requests require the same browser origin, verified from Origin or the Referer fallback. An origin is the scheme, hostname, and port the browser uses for the page. Production submissions also require HTTPS through the directly connected loopback proxy.

Login allows 10 submissions per five minutes per client IP before further attempts receive HTTP 429. The limit covers successful, failed, and invalid submissions and runs before account lookup and password verification. The public homepage allows 120 requests per minute per client IP, shared across the login and registration views. Express resolves the client IP through the existing trusted loopback proxy in production. The two limits use separate in-memory counters, which reset when the process restarts. Clients sharing an address also share a budget.

## Rules and persistence

Route handlers parse input, call shared rules or persistence services, and render or redirect. The [database connection](../../src/db/index.ts) uses better-sqlite3 and Drizzle with foreign keys enabled. A transaction groups related writes so a failed inventory update can roll back the matching gold deduction, for example. Read current ownership and balances within the transaction when they control eligibility.

The [battle simulator](../../src/services/battle.ts) runs without SQLite and returns a structured log. Dominion training and The Ruins use [`resolvePlayerBattle`](../../src/services/player-battle.ts) inside the encounter's transaction. It loads effective stats and computes persistent HP and reward changes for the encounter to save. Character state uses [one level-derived stat calculation](../../src/services/character-stats.ts) for the request snapshot, combat, inventory healing, and Sanctum. Effective stats include the modifiers from owned, eligible gear. Healing and encounters read XP, HP, and equipped slots inside their write transactions. The Conclave and catalog refresh use the shared equipment reconciliation to clear ineligible slots and cap HP in the same write. Playtests with explicit combatants can call `simulateBattle` directly. The same simulator is a candidate for future PvP with separate snapshots and persistence rules. [PvP design](../planning/gameplay-philosophy.md#dominion-and-asynchronous-pvp)

[Fishing ecology](../../src/services/fishing-ecology.ts) and [Ruins encounter data](../../src/services/ruins-map.ts) also support use independently of SQLite.

On the Fishing V2 integration branch, the [cast service](../../src/services/fishing-v2-cast.ts) commits inventory, depletion, XP, discoveries, and the latest receipt in a single immediate transaction. A hostile encounter persists separately so later actions can read its committed creature and resolve it through the shared battle engine. The [setup service](../../src/services/fishing-v2-setup.ts) validates the requested slots, current ownership, and revision before writing a setup. The [Journal](../../src/services/fishing-journal.ts) hides unobserved species and habitat relationships and applies only configurations found in the signed-in character's observations. All these routes use the shared expedition guard.

The [Ruins floor catalog](../../src/services/ruins-floors.ts) owns stable floor keys, geometry, paired stairs, fixed interaction definitions, and population settings. A graph traversal checks that every walkable tile is reachable from the entrance. Checkpoints and stair landings are on that same connected graph. The [map service](../../src/services/ruins-map.ts) owns enemy definitions, placement, and movement checks. Generated instances are saved separately from their shared combat definitions. The [Ruins loot tables](../../src/services/ruins-loot.ts) roll item names and quantities independently of combat and SQLite. The [reward service](../../src/services/ruins-rewards.ts) resolves those names to seeded item IDs and adds stacks within the movement transaction. A catalog row missing from an older seed is skipped. Run the [catalog refresh](database.md#review-existing-player-data) to enable the new drops.

The [Ruins discovery definitions and placement](../../src/services/ruins-discoveries.ts) exclude generated enemy squares. The [expedition service](../../src/services/ruins.ts) reserves SQLite’s write lock before reading the player and checking the submitted revision. Moving onto the first staircase writes the character’s unique floor unlock with the move. A later travel submission resolves its arrival from the server catalog and creates a visit only if that floor has yet to be generated. The current tile remains the guard used by other game modules. The versioned visit stores the current floor and each floor’s explored squares, enemies, discovery claims, and clear status. First visits use the latest definition. Return visits resolve the exact saved definition version, including the original Floor 2 map.

A move saves map changes, inventory grants, character balances, and the new revision together. A fixed interaction is resolved from the character’s current tile and floor version. Opening the locker saves the inventory grant, summary event, claim and revision in one transaction. Capacity failures leave the claim available. The apparatus returns repeatable feedback without writing a claim. Completion compares exploration against the connected walkable area and is marked on the cleared floor, preventing repeat awards. Successful potion use updates the shared trip counters in the inventory transaction. Walking out, Recall, defeat, and draw save the summary and clear temporary trip state in the same write. Unlock rows remain available for direct entry or subsequent travel.

Training, native fishing submissions, and Ruins actions save before redirecting, so refreshing the destination does not repeat the action. Training and victorious Ruins fights use session-backed reports that the next eligible page reads and clears. The Driftwater reads its latest receipt and encounter result from the game database. A Ruins victory report also checks the saved expedition revision before display. A Ruins fight that ends the expedition saves the final battle with the latest summary in SQLite. The summary route loads that report on demand and refreshing it is read-only. Other routes can redirect with simple feedback in the URL, such as Emporium checkout.

The [inventory service](../../src/services/inventory.ts) provides stack grants for purchases, fishing, and Ruins rewards and handles item use and equipment writes. The [Quarters handler](../../src/routes/game/quarters.tsx) and [Emporium service](../../src/services/emporium.ts) use the same [equipment rules](../../src/services/equipment.ts) to count spare copies. The Emporium shares catalog eligibility rules between its listings and checkout. Purchase and sale transactions check current prices, ownership, and gold before updating inventory and gold together. Both reserve SQLite write access before reading stock. A second purchase of the same permanent tackle therefore sees the first purchase before it can charge gold. Bulk sales reuse the collection category matcher and recompute the payout from all eligible stacks in that category. A purchase rolls back if any inventory grant fails to update a stack.

## Example request for a potion purchase

1. The player enters a quantity in the [Emporium form](../../src/views/pages/game/EmporiumPage.tsx) and submits `POST /game/store`. The browser supplies form values. The server checks the origin, loads the signed-in player, and checks access to Nexaris locations.
2. The [store handler](../../src/routes/game/store.tsx) parses item IDs and quantities. The [purchase service](../../src/services/emporium.ts) reads current catalog prices, gold, and inventory within a transaction. A Lesser Potion costs 5 gold in the current seed. The server calculates the charge using that catalog price.
3. Through Drizzle, the service deducts gold and adds the potions to inventory in SQLite. Both writes take effect together. If an inventory grant fails, the deduction is rolled back.
4. The handler sends a `303` redirect. The browser then makes a GET request, which renders the updated Emporium page and the result message. Refreshing that page repeats only the GET. [Integration tests](../../tests/game-routes.test.ts)

## Rendering and browser behavior

Routes and HTTP error handlers pass typed page components to [the response renderer](../../src/views/render.tsx). It renders the [TSX document shell](../../src/views/layouts/MainLayout.tsx) to HTML, then sends it with the caller’s status. The browser receives ordinary links and forms and runs the existing site scripts. Page components receive the fields they display. The Ruins map uses a [presentation function](../../src/presentation/ruins-map.ts) for visible markers and legal movement controls. It receives the current floor definition, player position, and explored tiles. See the [rendering decision](decisions/0001-typed-server-rendering.md) and [historical migration checklist](rendering-migration.md).

[The Sass entry point](../../src/scss/main.scss) organizes shared tokens, base rules, layout, components, pages, and utilities. It builds to [tracked CSS and its source map](../../public/css/). [Static art](../../public/images/) is generally WebP.

The Quarters and Emporium share an [item list](../../src/views/components/ItemList.tsx) and [item figure](../../src/views/components/ItemFigure.tsx). Each page supplies quantities, prices, and actions. The [equipment service](../../src/services/equipment.ts) evaluates each gear requirement for display and uses the first unmet one for equip feedback. The [Emporium service](../../src/services/emporium.ts) reads item details with its existing stock queries. Expedition summaries render compact item figures from saved snapshots.

[Browser modules](../../src/client/) add cart feedback, map navigation, form feedback, result focus, and accessible table scrolling to native controls. TypeScript emits them as browser modules into `dist/client`, and Express serves that directory under `/js/`. The browser uses the resulting JavaScript directly. The [Emporium cart script](../../src/client/store.ts) keeps purchase and sale drafts in tab-scoped storage and includes off-page quantities in standard form submissions. The server validates the full transaction using current data. The [collection helper](../../src/presentation/item-collections.ts) resolves URL filters and clamps pagination. When the player filters by eligibility, requirements determine which rows count toward the page. Otherwise only visible rows have their requirements evaluated. Inventory actions use a 303 redirect to return to a Quarters section or the active expedition with feedback. [Item collection and draft decision](decisions/0003-item-collection-navigation.md) · [Item design patterns](../design/design-system.md#character-management)

The [Driftwater enhancement](decisions/0002-driftwater-line-casts.md) renders the same server state as the native page for a cast or encounter action. The browser replaces the current fishing controls, qualitative abundance, result, Journal progress, and character status together. A normal GET recovers committed data after a lost response. The Driftwater and Fishing Journal share the [fishing action contract](../../src/routes/game/fishing-actions.ts) for session-scoped forms, feedback codes, and redirects. The Driftwater route owns the result URL token, which describes whether the current request should show a completed receipt. Pending encounters come from SQLite and take priority over the presentation token.

## Tests

See the [testing guide](testing.md) for unit, HTTP integration, production process restart, and Chromium accessibility coverage. Test runners use separate disposable SQLite files and loopback listeners.
