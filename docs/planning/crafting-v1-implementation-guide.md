# Building Crafting V1

**C1.2 · Developer guide · December 28, 2026**

Start with one player, one recipe and one question. Can the player afford Gatelatch? Once you can answer that in a test, you can show the answer in Nexaris. Only then will you let the player spend anything.

Use the [approved scope](crafting-v1.md) and [six recipes](crafting-v1-catalog.md) for game rules. The steps below recommend a way to build them against Drevan at `500ee9d`. Names marked **new** are suggestions. Existing files are linked. The short examples are sketches. You write the feature.

**Your first sitting.** Work through steps 1–3. Stop when a test can explain why one missing Ferrite Ore matters. There is no need to finish a page or design tables today.

- **Steps 1–3.** Set up a practice save, trace a purchase and write one rule.
- **Steps 4–6.** Add one item, load its ingredients and display a read-only page.
- **Steps 7–8.** Remember a goal, give clues and compare equipment.
- **Steps 9–12.** Save a review, spend safely, connect the forms and test failures.
- **Steps 13–14.** Add the other recipes and verify the complete feature.

## 01. Make a practice save

Use a fresh terminal in the Drevan folder containing `package.json`. These commands give the game and sessions their own temporary files. Keep this terminal open. A new terminal forgets these settings.

1. Run `git status -sb`. Leave the local design edits intact. Use a separate clean feature branch or worktree from the current main branch for code. Follow the [branch workflow](../development/workflow.md#branches-pull-requests-and-ci) and keep the design notes handy.
2. Run `nvm use`. If dependencies are missing, follow [local setup](../development/getting-started.md). Then run this block in zsh.

```sh
scratch="$(mktemp -d)" || exit 1
export NODE_ENV=development DOTENV_CONFIG_PATH="$scratch/no.env"
export DATABASE_URL="$scratch/game.sqlite"
export SESSION_DB_PATH="$scratch/sessions.sqlite"
export HOST=127.0.0.1 PORT=3100
printf '%s\n' "$DATABASE_URL" "$SESSION_DB_PATH"
```

3. Verify two different paths inside the new temporary folder. Stop if either path points to an existing save. Run each command separately and check its result.

```sh
yarn db:migrate
yarn db:seed
yarn node --import tsx --test tests/equipment-modifiers.test.ts
```

**Why this works.** A migration creates tables. The seed fills the shared catalog. A new character still needs to acquire items. Resetting the practice database between steps would hide mistakes in how existing saves upgrade.

**Checkpoint.** Look for a successful migration, `Database seeded!` and passing tests. Save the printed folder path for this exercise. If you reopen the terminal, restore the same exports with that folder and verify it again before any database command.

## 02. Follow one purchase through Drevan

You already have a working example. Run `yarn dev`, open the address it prints and create a throwaway character. From Nexaris, review a single potion purchase at Curious Emporium. Cancel it. Then repeat and confirm. Stop the server with Control+C before changing the database.

Follow these symbols in your editor. Reading just the named functions is enough.

1. In [store.tsx](../../src/routes/game/store.tsx), find the POST handler for `/review`. A **route** takes a browser request, identifies the player and passes the choice to a service.
2. In [purchases.ts](../../src/services/commerce/purchases.ts), find `reviewPurchase`. A **service** decides what the game allows. Notice where it gets a price and saves the terms.
3. Find `finishPurchase` in the same file. Locate the completed-order check, gold deduction, item grant and final status change. Notice that they share `tx`, the transaction.
4. Open [PurchasePage.tsx](../../src/views/pages/game/PurchasePage.tsx). A **view** receives data and renders HTML. Find the value that ties the Confirm button to a specific review.

**Try it on paper.** A shopper spends gold and receives a potion. A crafter spends gold and two kinds of ore. Mark the extra writes on your sketch. Which ones must be undone if the final item cannot be added?

**Checkpoint.** You can explain in your own words why a review can be cancelled for free, and why a browser refresh must never charge for the same purchase twice.

## 03. Teach one function about Gatelatch

Write your first test before you connect to SQLite. A **pure function** takes ordinary values and returns an answer. You can call it with two numbers from a test just as easily as with quantities from Inventory.

1. In a **new** `src/db/crafting-catalog.ts`, sketch a recipe with the stable key `gatelatch`, two Copper Ore, two Ferrite Ore, a 15 gold fee and one Gatelatch as output. Keep the recipe separate from what Gatelatch does when worn.
2. Create **new** `tests/crafting.test.ts`. Borrow the test and assertion imports from [equipment-modifiers.test.ts](../../tests/equipment-modifiers.test.ts). Start with the example below. Let the test fail for the missing behavior.
3. Add a small rule in **new** `src/services/crafting/preview.ts`. Work out the shortfall for one ingredient, then apply it to each line and the fee.

```text
When 2 Ferrite Ore are required and 1 is usable
expect 1 missing

missing = max(0, required - usable)
```

4. Try zero, exactly two and five. Then try five protected copies. A protected stack still belongs to the player, but contributes zero usable units.

```sh
yarn node --import tsx --test tests/crafting.test.ts
```

**Checkpoint.** The same test file can show why two of each ore with 14 gold is short by one gold, why 15 works and why extra ore never produces a negative shortfall. No app or database is needed.

## 04. Put one finished item in the catalog

The recipe says how to make Gatelatch. The item says what the player owns. Drevan already knows how to store and equip an accessory with several bonuses.

1. Find a two-bonus accessory in [ruins-equipment-catalog.ts](../../src/db/ruins-equipment-catalog.ts). Define Gatelatch in the new crafting catalog using the same item shape. Give it a brief description and the existing accessory image.
2. Set type `accessory`, Common rarity, level 2 and no class restriction. Use `attack_power` of 1 and `max_hp` of 3 in `equipmentModifiers`. Set purchase `price` to `null` and `sellPrice` to 12. Zero would make it free in the shop.
3. In [seed.ts](../../src/db/seed.ts), follow the mapping for `namedEquipment`. Add the new gear once, with no enemy drop. Include it in `requiredCatalogItems` in [db/index.ts](../../src/db/index.ts). The existing item table needs no new column for this.
4. Verify the practice paths again. Run `yarn db:seed`, inspect the row, then repeat. On macOS this query only reads the file.

```sh
sqlite3 -readonly "$DATABASE_URL" \
  "SELECT id, name, price, sell_price FROM items
   WHERE name = 'Gatelatch';"
```

**Checkpoint.** Both reads show one row with the same ID, a blank purchase price and a sale price of 12. It is absent from Buy. If a test fixture cannot find it, check whether that fixture actually runs the full seed.

## 05. Read what the character can spend

Move from pretend numbers to real stacks. Keep the arithmetic from step 3. Give it a reader that can run both during a normal page request and inside a later transaction.

1. Read `getPlayerInventory` and `getInventoryQuantity` in [inventory.ts](../../src/services/inventory/inventory.ts). The first joins the item and stack to show protection. The second accepts a database handle but returns only a number. Your reader needs both ideas.
2. In **new** `src/services/crafting/recipes.ts`, accept a database reader, signed-in character ID and known recipe key. Resolve ordinary items by canonical catalog name and fishing items by `fishingKey`. Look up numeric IDs in this database.
3. Start with the recipe lines and match the player's stacks to them. A missing stack means zero owned. A missing catalog row means the recipe is unavailable. Never drop the missing line and accidentally make the recipe cheaper.
4. Return each line's owned, protected, usable, required, missing and remaining counts. Include the fee, gold balance, output quantity and room for it. Reuse the item sale prices to show the value given up.

```text
Inventory   3 Copper Ore, 2 Ferrite Ore, 40 gold
After       1 Copper Ore, 0 Ferrite Ore, 25 gold
Value       14 gold in ore plus the 15 gold fee
```

**Checkpoint.** Preview twice. Both answers match and the database stays unchanged. Protect Ferrite and verify the player sees two owned, zero usable and two needed. The fee still reads 15, never 29.

## 06. Show a read-only Artificer page

Start with a page you can inspect. A player should be able to open the page and explain what they still need before a single button can spend anything.

1. Create **new** `src/routes/game/crafting.tsx` with a GET handler. Follow [quarters.tsx](../../src/routes/game/quarters.tsx) for `getAuthenticatedPlayer(res)` and `renderPage`. Call your reader with the authenticated player ID.
2. Mount the router at `/crafting` beside `/store` in [game/index.tsx](../../src/routes/game/index.tsx), below authentication and the expedition guard. The full path becomes `/game/crafting`.
3. In **new** `src/views/pages/game/CraftingPage.tsx`, take typed props. Reuse [ItemFigure](../../src/views/components/ItemFigure.tsx) and [ItemListEntry](../../src/views/components/ItemList.tsx). Show the output, required level, ingredients, fee and one plain sentence about what is missing.
4. Add The Artificer to Character & supplies in [NexarisPage.tsx](../../src/views/pages/game/NexarisPage.tsx). Extend the Nexaris links test in [game-routes.test.ts](../../tests/game-routes.test.ts). Use existing formatting and native HTML.

**Try it.** Start `yarn dev` in the practice terminal. Check a new character with no ore, then buy a Shovel and mine both Floor 1 deposits. Return to Nexaris. Does the page show the change without a browser script?

**Checkpoint.** A signed-in visitor can see Gatelatch even when broke. A guest goes to sign-in. A player inside The Ruins returns to the expedition. Refreshing changes nothing.

## 07. Remember one tracked recipe

A bookmark should survive signing out. Saving only the recipe key keeps the counts accurate when the player sells, protects or collects ingredients elsewhere.

1. In [schema.ts](../../src/db/schema.ts), consider a **new** `craftingGoals` table with one row per character. Use `userId` as the primary key, reference the user with cascading deletion and store a recipe key. No row means no goal. Compare the ownership pattern in `fishingState`.
2. Stop the server. Follow the [migration guide](../development/database.md#add-a-column-or-change-a-table). After editing the schema, run `yarn db:generate`. Read the new SQL and metadata. Expect an added table. Investigate unrelated drops or rewrites before continuing.
3. Add the table to `verifyGameSchema` in [db/index.ts](../../src/db/index.ts). Verify your temporary path and run `yarn db:migrate` against the same practice save. Keep the SQL, snapshot and journal together.
4. Add Track and Clear as POST actions. Accept a known key, take ownership from the session and check expedition status at write time. Replace the single goal or remove it. Redirect with HTTP 303 so the browser loads the page using GET.

**Try it.** Put the tracked recipe first. Ignore an obsolete key safely. Never reserve resources or change protection. With only one recipe you can still test tracking, clearing and signing back in. Test switching once a second recipe exists.

**Checkpoint.** Your original character still has the same gold and items. The goal survives another login, a second player cannot see it and selling an ore updates the first player's shortfall.

## 08. Add clues and equipment comparisons

The player can see every recipe. What they have learned about the world is a different question. Start with the [catalog clues](crafting-v1-catalog.md#hints-for-a-tracked-recipe) and only claim an actual past discovery when there is a record for it.

1. For ore, give the floor and Shovel hint. Floor access proves access. The latest expedition summary can be replaced. Neither gives a permanent mining history.
2. For a Core, `ruinsBossVictories` can establish a previous Architect victory. For ordinary fish, `fishingCatchObservations` records species, habitat and setup. Search [schema.ts](../../src/db/schema.ts) for those names. Buying a Glassscale does not count as catching it.
3. For gear, prepare the requirements with [getEquipmentRequirements](../../src/services/inventory/equipment-rules.ts). Follow the Buy view in [store.tsx](../../src/routes/game/store.tsx) to call [compareEquipment](../../src/presentation/equipment-comparison.ts) using the authenticated player, the item with requirements and the shared Lesser Potion lookup.
4. Pass the result to `ItemListEntry`. An unmet level can suppress the comparison. Keep the item's bonuses and requirements visible. That player can still craft. Bait needs no gear preview.

**Try it.** Compare Gatelatch while wearing a Wayfarer Band. Replacing +5 maximum HP with +3 means losing 2 maximum HP while gaining 1 Attack Power. The existing comparison can warn about current HP loss.

**Checkpoint.** A level 1 character can review a future level 2 accessory. A comparison never equips, heals or changes the character. The clue still helps someone who has never mined.

## 09. Save a review without spending

A review is a promise about what Confirm will do. A **snapshot** is a copy of those terms. If the recipe changes while the player is reading, ask them to review the new terms.

1. Read [orders.ts](../../src/services/commerce/orders.ts). Its saved orders accept three shop operations and validate their shapes. I recommend a separate **new** `craftingReviews` table so old shop receipts and their readers can stay as they are. Follow step 7 for the migration and startup check.
2. Sketch one row. Give it a unique review ID, owner, sign-in reference, status, review and expiry times, terms and room for a completion receipt. Index expiry for cleanup. Validate the saved shape and its version when reading.
3. In **new** `src/services/crafting/reviews.ts`, reuse `purchaseBuyer`, `reviewForm` and `readForm` with a distinct crafting scope for the form helpers. Issue one token per recipe form and bind the scope to its key. Check the issue time separately. Follow `startReview` for the order of checks.
4. Save the recipe key, exact input IDs and counts, fee, output ID and quantity, and the terms shown for that result. Include affected balances if you promise exact remainders. Replaying one request must find the same review. A different recipe with that ID is invalid.

**Suggested defaults.** Match the shop's 30-minute review window and seven-day receipt retention. Reject future or expired new requests. Clean up expired rows without allowing an old form to recreate them. Keep these policies separate from crafting speed.

**Checkpoint.** Review twice with the same token. You get one pending record, zero deductions and no item. Cancel it. Confirming that cancelled review must do nothing.

## 10. Make a confirmation safe to retry

A **transaction** makes related database writes succeed or fail together. A saved completion record handles a different problem. If the response disappears, the same request can return the same result without spending twice.

1. Open `finishPurchase` in [purchases.ts](../../src/services/commerce/purchases.ts). For your **new** `finishCraft` service, keep all reads and writes inside one immediate transaction. Use the supplied `tx` throughout.
2. Load the review for the authenticated owner and sign-in. Reject an invalid record. Return an existing completed receipt before checking ingredients again. For pending reviews, check expiry, current expedition state and the exact terms against a fresh preview.
3. On a stale or blocked review, explain what changed before making any gameplay writes. For a valid review, use this outline.

```text
within one transaction, after validation
    debit the fee and consume each ingredient
    grant the full output
    store the receipt and mark this review completed
    if a required write fails, throw to roll back
```

4. Guard the fee against insufficient gold. Guard each decrement by owner, item, sufficient quantity and protection. Remove empty rows. Check affected row counts and the boolean from `grantInventoryItem`. Change only a still-pending review to completed.

**Watch out.** [consumeInventoryUnit](../../src/services/inventory/inventory.ts) consumes one and allows protected fish as bait. Crafting needs its own protection check. Keep fishing behavior intact. Returning an error value after a partial write can commit it. Throw inside the transaction and handle the error outside.

**Checkpoint.** Start with 40 gold and two of each ore. After two confirmations of the same review, expect 25 gold, no ore rows, one Gatelatch and one receipt. Equipment and HP stay unchanged.

## 11. Connect the review and receipt

Work from the browser inward. Use ordinary HTML forms and a server redirect after every POST. Keep the service in charge of all numbers.

1. Add Review to the recipe page. POST the recipe key and its review token to `/game/crafting/review`. Reject unknown keys, arrays and missing values. Derive the character from the authenticated request. Never accept a submitted fee, item grant or owner.
2. Redirect to an owner-checked GET for the review. Render the exact inputs, remainders, output, fee and resulting gold. Show protected stacks as unavailable and link to The Quarters. Explain that unprotecting also permits sale.
3. Wire separate Confirm and Cancel forms to POST actions. Submit the saved review ID. Load it through the service from steps 9–10. A malformed, expired or foreign ID must reveal no other player's data.
4. Redirect success to a receipt GET. Read the saved result even after later inventory changes. Provide a link to Inventory using the [existing collection query](../../src/presentation/item-collections.ts). Make another craft start a fresh review.

**Example receipt**

```text
You made Gatelatch.
Spent 2 Copper Ore, 2 Ferrite Ore and 15 gold.
25 gold left after this craft
```

**Try it.** Open the same review in two tabs. Confirm in one, then confirm in the other. Refresh the receipt after selling the accessory. It should still describe the original craft. Offer a way back to the latest receipt if you lose that tab.

**Checkpoint.** Review, cancel, confirm and retry all work with JavaScript disabled. Keyboard focus reaches the result or a useful error. Refreshing the receipt never posts a new action.

## 12. Try to break your first recipe

Start with [purchase-journey.test.ts](../../tests/purchase-journey.test.ts). Its [fixture](../../tests/commerce-fixture.ts) sets temporary paths before importing the app. It creates only a small shop catalog. Supply your own test items or use the `seedCatalog` example in [game-routes.test.ts](../../tests/game-routes.test.ts).

Create **new** `tests/crafting-journey.test.ts`. First add one success and one failure. Read the saved rows after each request, even when the page looks right.

| Try this                                           | What must be true afterward                              |
| -------------------------------------------------- | -------------------------------------------------------- |
| Start with 15 gold and exactly two of each ore     | Zero gold, no ore rows, one item. No automatic equip.    |
| Protect or sell an input after review              | No craft. Keep the player's latest protection or sale.   |
| Spend the fee elsewhere or enter The Ruins         | No craft and no additional deduction.                    |
| Change the recipe or fill the output stack         | The old review cannot spend anything.                    |
| Force the item grant to fail after the debit       | The fee and every ingredient return. No success receipt. |
| Confirm twice or race Cancel against Confirm       | At most one completed craft. No partial changes.         |
| Try another player, a stale form or a cancelled ID | No inventory change or private receipt disclosure.       |

```sh
yarn node --import tsx --test tests/crafting-journey.test.ts
```

**Hint.** Search the purchase tests for a failing SQLite trigger. A trigger is a database action you can use in a disposable fixture to force a write failure. A refusal before any write cannot prove rollback.

**Checkpoint.** A deliberate second craft works with fresh supplies and a fresh review. A repeated confirmation of the first one still returns the first receipt. Prove both in the same test.

## 13. Add the other five recipes

Start with Rot Shrimp. It will quickly reveal whether you accidentally assumed every output is new gear or always arrives in a quantity of one.

1. Resolve the existing `rot-shrimp` key from [fishing-catalog.ts](../../src/db/fishing-catalog.ts). One Plague Shrimp, one Bog Shrimp and 2 gold give four bait units. Check the **whole batch** fits. Three existing units become seven. The result stays purchasable and has no buyback.
2. Add Springglass Pendant. Test the caught and purchased versions of Glassscale. Both can pay for the recipe. Only a real observation unlocks a past fishing location.
3. Add Aetherweave, the Containment Regulator and Spinewheel one at a time. Use the [catalog table](crafting-v1-catalog.md#starting-catalog) for quantities and stats. Include each new gear item in seeding and startup checks. Reuse the existing material names and [fish keys](../../src/db/fishing-content.ts).
4. Validate all six definitions. Reject unknown inputs, repeated ingredient lines, duplicate recipe keys, invalid counts, missing output rows and unsafe arithmetic. Seed twice and check that existing inventory IDs and protected flags survive.

**Try it.** Give a test character three Cores and enough other ingredients. Track the Regulator, then spend two Cores on Spinewheel. The tracked Regulator should now show one owned and two missing. A protected Core stack cannot be spent.

**Checkpoint.** Every recipe appears, including unaffordable ones. Only five new equipment rows exist. Tracking switches between goals. A second recipe uses the same review, confirmation and receipt path as the first.

## 14. Walk through it as a player

Take one fresh character and one disposable character with existing stockpiles. Keep the older save from step 1 for the migration check. Follow the [C1.0 playtest scenarios](crafting-v1.md#how-to-judge-the-first-playable-version) before tuning numbers.

1. On a narrow screen, find a missing ingredient in under a minute. Use the keyboard, then repeat without JavaScript. Check headings, clear focus, errors and long names. Add the journey to the [accessibility runner](../../scripts/test-accessibility.mjs) so the check visits your new page.
2. Try both routes to the bait. Fish, mine, sell, protect and craft. Equip the result later. Check that switching gear does not restore HP. Ask when the Signet still wins a slot.
3. Run the checks below from the root. If Sass changed, run `yarn sass:build` first and review both generated files. For browser setup and failures see the [testing guide](../development/testing.md).

```sh
yarn check
yarn test:a11y
git status --short
git diff --check
```

4. Review new files as well as the diff. Test the upgrade and seed on a disposable copy. Include the [production runtime tests](../../tests/production-runtime.test.ts), startup catalog verification and the [compatibility review](../development/workflow.md#review-application-deployment-compatibility). The database changes need a controlled update. Keep deployment separate.

**Before review.** Update the implemented gameplay and database guides only for behavior that now works. Record what you tried, what surprised you and what still needs a human playtest.

**Checkpoint.** You can demonstrate one successful craft, one refused craft and one harmless retry. You can explain which code made each decision. That is a good point to ask for a review.
