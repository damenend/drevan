# Engineering Foundations for returning developers

Mira clicks **Confirm purchase**. Her connection drops. Should she buy the potions again?

Open **Recent transactions** first. A server can finish the purchase before the browser gets its answer. That small gap explains much of Engineering Foundations. We want the player to know what happened, the next request to respect what already happened and a contributor to be able to prove both.

**Quick path.** Follow [one order](#a-follow-one-order), check [what survives a restart](#b-what-survives-a-restart) and try the [lost reply test](#d-prove-a-fix). For a specific change, jump to the [milestone reference](#milestone-reference). The [roadmap](../planning/engineering-foundations-roadmap.md) owns status and approvals.

| Chapter                                                                             | Question                                                    |
| ----------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| [A · Follow one order](#a-follow-one-order)                                         | Which part of the server decides whether to charge?         |
| [B · What survives a restart](#b-what-survives-a-restart)                           | Why can two sale reviews have different outcomes?           |
| [C · Work out a fight](#c-work-out-a-fight)                                         | Where do the displayed numbers come from?                   |
| [D · Prove a fix](#d-prove-a-fix)                                                   | What would catch a second charge?                           |
| [E · Read a simulation](#e-read-a-simulation)                                       | Can two weapons win equally often and still feel different? |
| [F · Protect a character during an update](#f-protect-a-character-during-an-update) | What can we trust after an interruption?                    |
| [G · Take an idea through review](#g-take-an-idea-through-review)                   | Which decisions and tests does a change need?               |

Mira is a synthetic character from the integrated review at [the #122 revision](https://github.com/damenend/drevan/commit/1b2af721b02fa0923d95aa95525fffcfc6da96e4). Her journey used controlled random draws, real requests and disposable databases. Examples that change her circumstances are labeled separately.

## A. Follow one order

Mira starts with 125 gold. Training brings in 350 and hospital visits cost 30, leaving 445. Her cart includes three Patrol Longbows, armor, a sword, fishing supplies and ten Lesser Potions. She sees **290 gold** on the review page and still owns **445**. Only confirmation takes her to **155**.

```text
Browser form → signed-in game router → store route → purchase service
                                                           ↓
Receipt page ← browser follows redirect ← saved order and inventory
```

The browser uses HTTP, the request and response protocol of the web. `POST` is the method the form uses to submit a change. A **route** handles a particular web address and request method. A **service** applies the rules for that action. Follow the [request walkthrough](architecture.md#example-request-for-a-potion-purchase) with these files open.

1. **Ask for a review.** The browser sends item IDs and quantities to `POST /game/store/review`. The server checks where the request came from. The [game router](../../src/routes/game/index.tsx) requires a signed-in player and redirects an active explorer back to The Ruins. The [store route](../../src/routes/game/store.tsx) reads the form. Editing a displayed price in the browser cannot set the cost.
2. **Save the quote.** The [order helpers](../../src/services/commerce/orders.ts) check a signed form value that ties this request to a player, sign-in and operation. The signature lets the server detect tampering. [Emporium pricing](../../src/services/commerce/emporium.ts) uses catalog data. The server saves a pending order with a snapshot of the quoted lines. A duplicate submission can find that order. A pending quote reserves neither gold nor items.
3. **Decide once.** `POST /game/store/confirm` identifies the order. The [purchase service](../../src/services/commerce/purchases.ts) checks its state while it has the database write turn. A still-pending order needs the original sign-in, current eligibility, matching prices and enough gold. If a price changed, the old review closes without a debit. Review the corrected selection before paying.
4. **Save together.** A **transaction** groups database changes. The debit, every inventory grant and completion record all become durable together when the transaction **commits**. This all-or-nothing property is called **atomicity**. A failed grant rolls the group back. A legitimate refusal can save a closed status while leaving the player’s property untouched.
5. **Show the answer.** The redirect tells the browser which page to fetch. Losing that reply cannot undo a commit. Retrying the same completed order returns its receipt. Even two confirmations arriving together cannot both take the pending turn. A deliberate second purchase starts a new review with its own identity.

There are three clocks. A **draft** is the editable basket. The initial form has 30 minutes to start a review. The pending review then has 30 minutes to confirm. A completed receipt is recoverable for seven days from completion. The owner can sign back in to read history. A replacement sign-in cannot act on an old pending order, and a different player cannot claim it. Editing a purchase or manual sale closes the old review. A stale tab cannot confirm its replacement. Expired or cancelled orders cannot be revived by a link. When the result is uncertain, check history before starting another order.

## B. What survives a restart

Mira equips one bow. Her stock still says three. If the game treated the equipped bow as an extra item, she could sell three and keep fighting with a fourth.

SQLite stores structured data in a file. A **table** holds records called rows. An ID identifies a row. Here is a simplified view of the [game tables](../../src/db/schema.ts) after equipping.

```text
users       Mira, ID 1 ── equipped_weapon_id 20 ─────┐
                │                                    ↓
inventory   user_id 1, item_id 20, quantity 3 → items 20, Patrol Longbow
                └─ one stack, one copy in use, two spare
```

The catalog describes the item. The inventory row records ownership, quantity and protection. The equipped slot points to the catalog item. The server saves remaining health points (HP), lifetime experience points (XP), class and invested aptitude ranks. It calculates level, maximum HP and Attack Power when needed. A **session** lets the server recognize the signed-in browser. A separate session store can preserve that recognition across a restart. Losing a session can require a new login while the character remains safe.

A **migration** changes the database structure or converts existing records. [Migration 0031](../../drizzle/0031_commerce_orders.sql) added the shared order table, including owner, sign-in reference, operation, status, times and snapshot. A **catalog refresh** updates definitions such as gear requirements. Even with the same tables, a refresh can change what a player may equip. A **backup** preserves an earlier copy for recovery. A transaction cannot bring back yesterday’s values after a valid but mistaken update has committed. See [database development](database.md).

### One stack and two sale rules

Mira protects her Sword +1. She sells one spare bow manually for 27 gold, then sells the remaining eligible weapon surplus for another 27. She now has 209 gold, one equipped bow and the protected sword. The server checks the category and every eligible stack across pages. The [item rules](../../src/services/inventory/item-rules.ts) cover eleven sale categories. Keeping them separate from database access also lets the page render item labels without opening a connection. An unknown category cannot quietly expand to everything.

| What changed after review?                                     | [Manual sale](../../src/services/commerce/manual-sales.ts)    | [Bulk sale](../../src/services/commerce/bulk-sales.ts) |
| -------------------------------------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------ |
| A new eligible item appears in scope                           | Keep it. Only requested copies matter.                        | Close the review. The complete selection changed.      |
| More copies arrive in the same selected stack                  | Sell the quoted quantity if still eligible at the same price. | A different eligible count needs another review.       |
| The selected row disappears and an identical stack replaces it | Reject the replacement.                                       | Reject it even if the total matches.                   |

**Independent review extension.** In a separate run, Mira reviewed one Murkfin manually and all eligible stock in bulk. Both confirmations redirected back to the expedition, even after restarting on tile 14. After exit, new armor and materials invalidated the bulk review. Gold stayed at 691. The original fish still qualified. Selling it once brought her to **692**. A retry left two Murkfin and **692** gold. The original journey without that extra sale ended at **691**.

A [browser draft](../../src/client/store.ts) is editable input. Keep Buy and manual Sell selections separate. Preserve corrections across pages, recheck availability after bulk sales and clear only the matching completed draft. Two tabs can share a replacement form value yet have different selections. Matching a receipt must account for the actual lines even when their order differs. With JavaScript off the current page still has a working form. See the [commerce decisions](../planning/commerce-design.md) and [economy rules](../gameplay/economy.md).

When the reason is known, explain a gold limit, empty category or changed selection. A reopened rejection with no reliable reason simply says the review is closed and nothing sold. A message in the URL can never authorize payment.

### A readable file can contain an impossible trip

Suppose a map update moves a wall. Tile 14 can be safe in one version and unusable in another. A valid SQLite file can store either number. The [expedition reader](../../src/services/ruins/state.ts) must also recognize the saved floor definition and validate the position, other visits and rewards. A **revision** identifies the current step in an expedition. [Movement](../../src/services/ruins/ruins.ts) checks the revision again inside the transaction so yesterday’s open tab cannot repeat today’s fight.

- Resume a supported older visit with its own layout. Preserve an unknown or contradictory active save, block unsafe actions and keep help or logout reachable. Never silently start over.
- A recorded clear bonus needs a completed visit on a version that awards it, even on a floor already left. Older valid completions can lack a recorded bonus.
- A [past summary](../../src/services/ruins/summary.ts) describes a finished trip. Isolate unreadable history so it cannot trap the player or pay again. Keep the active-save checks in place.

Mira resumed at tile 14, revision 15. She finished Floor 1 with 49 tiles explored and 12 victories. Exit at revision 62 cleared the active visit and saved one summary. The 482 gold already included the clear bonus. Adding that bonus again would break the ledger. The [offline save checker](../../scripts/check-ruins-saves.mjs) lets an operator flag incompatible visits on a copy before an update. See [The Ruins](../gameplay/ruins.md) and [save compatibility](database.md#ruins-topology-save-compatibility).

## C. Work out a fight

Mira returns as a level 4 Ranger. The numbers below explain existing game rules that Foundations made easier to verify. The equipment work kept the rules consistent across pages and actions.

### Build the player

1. **Count lifetime XP.** The [cost to leave level L](../../src/services/character/progression.ts) is `15 × L × (L + 3)` XP. Levels 1, 2 and 3 cost 60, 150 and 270. Level 4 starts at 480. Mira earned `350 + 37 + 500 = 887` XP from training, fishing and the expedition. That leaves 407 of the next 420 XP.
2. **Start with [natural stats](../../src/services/character/stats.ts).** Before gear, Attack Power is `10 + (L − 1)`, maximum HP is `25 + 3 × (L − 1)`, Speed is 5 and Defense is 0. At level 3 Mira had 12 attack and 31 maximum HP. Level 4 raises those to 13 and 34. Raising a limit leaves current HP alone. Lowering it clamps HP to the new limit.
3. **Check owned gear.** Verify slot, level and class. The level 3 [Patrol Longbow](../../src/db/ruins-loot-catalog.ts) adds 3 attack for a Ranger. Armor +2 gave Mira 4 Defense. Read the effects, since the name alone cannot tell you the numbers. [Equipment calculations](../../src/services/inventory/equipment-stats.ts) handle older single effects and newer gear with several modifiers. When a modifier list exists, it supplies the complete set. Adding the old effect again could double a bonus.
4. **Apply aptitudes and class.** From level 2, invested ranks and gear can affect Luck (selected finds and fishing), Dexterity (critical hits) and Endurance (potion healing). A class passive is an automatic effect. From level 3 a player can choose a class. A Ranger’s Piercing Shot ignores 25% of Defense before any extra penetration. See [character progression](../gameplay/character.md) and [class passives](../../src/services/character/class-passives.ts).

### One illustrative hit

These rolls are invented for teaching. Use level 3 Mira with the bow against a hypothetical enemy with 4 Defense, 20 HP and no defensive passive.

- Attack Power is 15. Roll an integer from half rounded up to full attack, here 8 through 15. Suppose the roll is 11. Assume a critical hit. Its `11 × 1.5` rounds **up** to 17. Ordinary critical chance starts at 5% and caps at 25% with bonuses. An Arcanist would also check Arcane Surge after the critical step.
- Piercing Shot leaves effective Defense `4 × 0.75 = 3`. Keep fractional Defense when it occurs. Reduction is `0.6 × Defense / (Defense + 10)`. Damage is `17 × (1 − 1.8 / 13) ≈ 14.65`, rounded to the nearest whole point, **15**. A defender with Iron Resolve applies that reduction after this rounding and rounds again. Each damage rounding has a minimum of one.
- The enemy has 5 HP left. A hit alone earns no victory reward. In Dominion, winning against a level 3 dummy would award 30 XP and 30 gold if both fit. The rule is ten times the **dummy’s** level for each. Losses and draws pay zero. Remaining HP carries through.

**Who swings next?** Both fighters are ready at time zero. Use at least 1 Speed. Above 5, effective Speed is `sqrt(5 × raw Speed)`. The chance to go first is your share of both effective speeds combined. Equal speeds give each side half. Later attacks recur every `100 / effective Speed` simulated time units. Ties use an even roll and the second fighter must survive to act. After 1,000 attacks with both still alive the battle ends in a draw. Follow [combat rules](../gameplay/combat.md), [player inputs](../../src/services/combat/player-battle.ts) and the [battle loop](../../src/services/combat/battle.ts).

### Why a potion says 10 and restores 2

In [the Ruins supplies panel](../../src/views/pages/game/ruins/RuinsPage.tsx), Mira had 29 of 31 HP. With no healing bonus, her Lesser Potion showed 10 HP capacity. Only two HP were missing. The game restored two and consumed one potion.

```text
capacity = base + round up(base × combined healing bonus capped at 30%)
gain     = smaller of capacity and missing HP for a valid use
```

For a hypothetical 7.5% bonus, the extra 0.75 HP rounds up to one. Capacity becomes 11. Check [getPotionCapacity](../../src/services/character/aptitude-effects.ts) and [useInventoryItem](../../src/services/inventory/inventory.ts). Preview and use agree given the same inputs. A later request reads current HP and gear again. Full health needs no potion. At zero HP the player needs revival. Health, stack consumption and expedition use accounting must succeed together.

Across the trip, `31 − 47 damage + 50 restored = 34` HP. Potions reconcile too, `3 + 10 bought + 3 found − 11 used = 5`. Check the [healing and rollback tests](../../tests/game-routes.test.ts).

**Where reuse stops.** [Equipment reads](../../src/services/inventory/equipment.ts) for Buy, active Ruins supplies and the signed-in Registry profile went from two lookups to one each in [#117](https://github.com/damenend/drevan/pull/117). Reuse one calculation for one player’s display. Viewing someone else’s equipped profile still needs two owners. A later equip, heal or fight needs fresh inputs in its own transaction. Carry the applicable class through reconciliation, the step that makes equipped items and remaining HP agree with the new situation.

## D. Prove a fix

Mira’s balance after a retry is more useful evidence than a green success banner. A **regression test** gives a known mistake a way to fail again if someone reintroduces it.

### Try the lost reply test

From the repository root after [local setup](getting-started.md), run this focused test.

```sh
yarn node --import tsx --test tests/purchase-journey.test.ts
```

Find **native duplicate review and confirmation** in the [purchase journey](../../tests/purchase-journey.test.ts). It uses a smaller, separate fixture, a set of known starting data prepared for the test.

| Step                                                        | Gold | Lesser Potions | What it catches                                               |
| ----------------------------------------------------------- | ---: | -------------: | ------------------------------------------------------------- |
| Start and submit the same review twice                      |  125 |              3 | A duplicate order or a charge during review                   |
| Confirm, discard the redirect and send two retries together |  120 |              4 | Another debit, duplicate grant or changed stack protection    |
| Review again with a new identity and confirm twice          |  115 |              5 | Treating every identical basket as the first purchase forever |

The [shop fixture](../../tests/commerce-fixture.ts) creates temporary storage and a local server. It arranges cleanup as it acquires resources so an assertion failure still closes the server and databases and restores the environment. Run the test alone, then with the suite. A passing test that needs an earlier test’s inventory will fail the first check. A clock left frozen by a test or a leaked connection can break the second.

**A readability check.** Can a new contributor point to who owns the item, where its price comes from and which writes must succeed together? Give those rules names. Keep the value numeric until the view formats it. Explain why the transaction includes order completion. A comment that just says “update gold” leaves the next editor guessing about retries.

### Match evidence to the question

| Question                                | Start here                                                                                                                                                                                                                                               |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Does one rule round correctly?          | [Aptitude tests](../../tests/aptitude-effects.test.ts) and [battle tests](../../tests/battle.test.ts) use known inputs.                                                                                                                                  |
| Did the form, guard and database agree? | [Independent journeys](testing.md#independent-journeys) and [route tests](../../tests/game-routes.test.ts) check responses alongside saved values. Separate database connections can compete for one order.                                              |
| Can a player continue after a restart?  | [Compiled runtime checks](../../tests/production-runtime.test.ts) run the built application in real processes. A connected journey can also follow the same character from purchase to expedition, restart and sign-in.                                  |
| Can someone use the page?               | [Chromium checks](../../scripts/test-accessibility.mjs) exercise the browser, keyboard, focus, narrow layouts, enlarged text and native and enhanced forms. [Human review](../design/accessibility.md) covers assistive technology and physical devices. |

**Counting results.** One test can make many assertions. A browser scan evaluates a particular page state. Scanning the same page at another width can uncover a different issue. At [CI #214](https://github.com/damenend/drevan/actions/runs/51839317901) the repository suite passed 409 tests, a separate compiled run passed four checks and the browser recorded 191 scans. Keep those counts separate.

The browser runs **axe**, an automated accessibility checker. Confirmed violations fail the run. When a background image prevents a reliable contrast measurement, the [report](../../scripts/accessibility-report.ts) keeps the reason, control, page and selector so someone can inspect it. Zero violations still left 593 occurrences in 39 groups across 94 states. A group can contain many occurrences. For a concrete fix, the purchase history link on the confirmation page had to reach at least 24 by 24 CSS pixels at a 320-pixel viewport.

**Two other ways a green run can mislead you.**

- The build can regenerate correct CSS even when Git contains stale output. [Continuous integration (CI)](../../.github/workflows/ci.yml) checks that both `public/css/main.css` and its source map `main.css.map` are tracked and match the checked-out commit after the build. Follow the [Sass repair steps](workflow.md#verify-generated-sass-outputs).
- A Git **worktree** is a checkout with its own working files and staging area. Other worktrees share repository history and branch pointers. A **hook** is a script Git runs at a step such as committing. Git can pass the real repository and staging paths to a test through environment variables. Changing into a temporary folder alone once let test commits reach the contributor’s branch. [Deployment fixtures](../../tests/deployment.test.ts) clear inherited Git settings. The [isolation regression](../../tests/deployment-isolation.test.ts) checks both checkouts, including staged and unstaged edits and branch pointers, across success and forced build failure.

See [testing](testing.md) for broader checks. Competing confirmations test correctness under overlap. Simulations sample outcomes. Neither measures how many real players the production server can support.

## E. Read a simulation

Mira wins a fight with a bow. Would a slightly weaker bow matter? First decide whether the question is about one fight or an entire trip with limited supplies.

A **seed** selects a repeatable sequence of random draws. Compare the same set of seeds while changing one input. Keep the revision, catalog, class, ranks, enemies and supply policy recorded. Different decisions can consume different numbers of draws. Matching seeds makes a useful comparison without guaranteeing identical fights. The **sample size** tells you how many trials support a result. One lucky seed can hide a costly weakness.

### The Breach Bow comparison

Historical [ENG.6b.5](https://github.com/damenend/drevan/pull/118) equipment audit on the [#117 base](https://github.com/damenend/drevan/commit/8764e8e78ea442c8a5b01c7012677facd68e5843) with the analysis changes applied. This was a level 5 hybrid Ranger with two Dexterity and two Endurance ranks. Both bows gave 33% penetration. The bow’s penetration modifier is 800 hundredths of a percentage point, adding 8 percentage points to the Ranger’s 25%. Only the bow’s attack bonus changed for this comparison.

| Scenario                                                                    | [Current Breach Bow](../../src/db/ruins-equipment-catalog.ts) +3 | Experimental +2 |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------: | --------------: |
| Level 5 dummy wins                                                          |                                                    1,000 / 1,000 |   1,000 / 1,000 |
| Mean gold after recovery and restocking, 100 prepared Floor 2 trips per bow |                                                           302.59 |          264.19 |

For Floor 2 version 5, seeds 28000–28099, each trip started with eight Lesser Potions. The [trip calculation](../../scripts/analysis/balance.ts) subtracts recovery costs from gold earned to get `cashNet`. It then charges the shop price for each potion needed to get back to eight to calculate `replacementNet`. Finding potions reduces that bill. The mean difference was **38.40 gold per trip**. A held item can have resale value without giving Mira spendable gold. A dummy win rate misses the cost of surviving several fights. Try the [four-trip sample](simulations.md#try-four-trips) to learn the report format. Ask players whether those choices feel worthwhile before proposing a balance change.

### A bite is only one step

Under the [fresh Spring starter assumptions](simulations.md#read-the-reports), about 0.45% of bites yield a Supreme Flounder. About 35% of casts get a bite. Using those rounded inputs, `0.35 × 0.0045 ≈ 0.001575`, or about **0.16% per cast**. With identical independent casts, the chance of missing it 100 times is `(1 − 0.001575)^100 ≈ 85%`. Catches deplete abundance, so that fixed-chance example cannot promise a waiting time in actual play.

The question “How long did successful attempts take?” excludes attempts that never reached the event. In the corrected ENG.6b.5 [fishing control](../../scripts/analysis/fishing-sessions.ts), 12 of 120 `specimen-ray` sessions reached the Thermal Ray target. Among those 12, the mean first target encounter was at cast 35. In the same 120 sessions nobody reached the next level, so the mean wait to level up was unavailable. Writing zero would make failure look instant. A measured zero, such as a real trip with no recovery bill, belongs in its average. Report the event count and total attempts alongside the average among observed events.

### Choose the right model

Use the [simulation guide](simulations.md) for disposable paths, current modes and historical revisions. Select scratch storage **before** importing code that opens SQLite. [Current analysis inputs](../../scripts/fixtures/combatants.ts) use equipped stats, invested ranks and class effects. [Analysis tests](../../tests/analysis-tools.test.ts) check the Dominion command itself, including Ranger penetration and Arcanist Surge. An old Precision passive could produce plausible numbers for the wrong fighter.

The [fishing analysis entry point](../../scripts/analysis/fishing-odds.ts) runs its campaign only when invoked directly, so importing a helper for a test cannot start that campaign. [Maintained HTTP journeys](../../scripts/playtests/signed-in.mjs) follow review, confirmation and receipt checks. `yarn typecheck:analysis` checks maintained TypeScript tools. Older experiments preserve earlier assumptions, including different combat effects and immediate checkout. Use the [historical boundaries](simulations.md#historical-boundaries) before comparing reports. Changing an old script to mimic today’s rules would make its old results harder to reproduce.

## F. Protect a character during an update

Imagine a connection drops while a new build is starting. The player needs to know whether it is safe to keep playing. A successful build answers only the first of four questions.

| Question                 | Evidence to look for                                                                                                    |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| Did the code build?      | CI checked a specific Git commit. Its full identifier is called a SHA.                                                  |
| Which version is active? | Match the release SHA, the deployment result and the identity reported by the running application.                      |
| Is the game healthy?     | Check startup, a health request and a short player journey, including sign-in.                                          |
| Could we recover Mira?   | A verified off-server copy, compatible application and rehearsed recovery with known progress and session consequences. |

### How a change reaches a player

```text
Feature branch → reviewed pull request (PR) → merge into main
                                                ↓
                                main validation and release review
                                                ↓
                              eligible routine or controlled update
```

Only pushes to `main` start push CI. An eligible validated update may run through `deploy-alpha` when GitHub and server safeguards allow it. Check the [release guide](releases.md) and [everyday deployment](deployment-automation.md#everyday-deployment) before any manual action. Record an already active verified update once. A skipped job grants no permission.

The [planner](../../scripts/deployment/plan.mjs) compares the active and proposed commits, checks whether the latter descends from the former and looks at the complete difference. A documentation tip can follow a migration. An estimate excluding some audit screenshots is advisory. It does not change the installed policy. A change to saved formats, dependencies or protected code needs [controlled review](deployment-updates.md). Changes to server permissions, services or schedules need separate infrastructure approval.

### What happens if a controlled update stops?

The following safeguards describe [integrated tooling awaiting separate activation](deployment-automation.md#controlled-operations). Current host configuration is unknown.

1. **Rehearse on copies.** Try the exact releases and conversion. Check character progress, items, active trips and unexpired sessions. A legitimate fishing **backfill** adds missing historical observations for existing encounters. The compiled reader must still understand the pending fish. A malformed encounter or unexpected XP loss should stop the trial.
2. **Authorize the exact change.** Approval ties the plan to the exact starting release, proposed release and reviewed conversion. A reviewed plan has a limited lifetime and can be used once. A lock keeps two workers from changing the game together. A persistent maintenance gate keeps gameplay closed across interruptions. After writes stop, verify a fresh paired backup and repeat the trial against that copy. Players could have made progress since the first rehearsal.
3. **Check before reopening.** The [execution service](../../scripts/deployment/execute.mjs) verifies authorization and release identity through the final private health check. A safe failure before source writes can return to the verified previous version. Once writes may have changed the data, keep the game closed until the outcome is established. An interrupted terminal or conflicting status record is a reason to investigate. A restart must respect the saved hold, a persistent instruction to keep gameplay closed. Check the last confirmed step before interpreting a success message.

**If interrupted**, start with the [emergency card](deployment-recovery.md#emergency-card). Reconcile the job, recorded operation, maintenance gate, running release and last verified backup before considering another attempt. Preserve evidence and obtain the required recovery decision. [Controlled tests](../../tests/controlled/control.test.mjs) exercise an interruption, expired authorization and drift during the final probe.

### Two different recovery points

| Copy                          | What it protects                                                                             | What to ask                                                                           |
| ----------------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Planned hourly game-only copy | Progress between releases, even while the game is active                                     | How old was the data when captured? Could the reader resume the saved trip?           |
| Stopped pre-update pair       | Game and session databases from the same maintenance window, tied to the application version | Can the previous code read later writes, or would recovery require its matching pair? |

An upload alone proves little. Read the encrypted copy back from off-server storage, verify its contents and check that the game understands them. An unsupported expedition must leave the previous good recovery point intact. Measure age from **capture**, even if verification finishes much later. The [retention preview](deployment-automation.md#retention-preview) shows which verified points cover hourly, daily, weekly and monthly windows. It grants no deletion authority.

In the [ENG.6b.6a.3 replacement rehearsal](https://github.com/damenend/drevan/pull/121), the restored character had 1,100 gold. The later copy had 1,300. Restoring the older point would lose 200 gold. The prepared Ubuntu machines shared physical hardware. This measured neither independent host failure nor live capacity. Choosing a game recovery point gives no permission to restore sessions. After an incident, start with fresh sessions and have players sign in again. For a planned rollback, restoring the matching session backup requires separate maintainer approval because it can bring back revoked sign-ins. See [code rollback versus data restore](deployment-recovery.md#decide-whether-to-switch-code-or-restore-data).

An independent monitor needs to notice a silent host. Track backup age, failed integrity checks and delivery problems separately. A delayed success cannot erase a newer failure. Suppress repeat alerts for the same incident and report recovery when evidence supports it. Preserve genuine incidents and initialize from verified records. Never import unpublished prototype monitor state. See [monitoring precautions](deployment-automation.md#monitor-outside-the-game-host) and [recovery tests](../../tests/controlled/recovery.test.mjs). Actual provider permissions, notification delivery, platform qualification and activation remain open.

## G. Take an idea through review

Start with what the player should see and what must stay true when the request fails. Use the [documentation index](../README.md) to find the owner of that rule.

Use the [local setup](getting-started.md) to select the Node version in `.nvmrc` and Yarn version in `package.json`. Check where the database points before any local setup. Keep personal development data separate from disposable checks.

**Small example.** Clarify the wording of a potion’s capacity. Follow [chapter C](#why-a-potion-says-10-and-restores-2) from calculation to display. Check a wounded player, full HP and a failed write. Run the relevant tests, `yarn check` and the browser suite for the visible change. If Sass changes, rebuild and review both tracked outputs.

**Consequential example.** A future bow could reuse a supported slot and modifier. Review its catalog identity, price, rank requirements, acquisition, balance and behavior on existing saves. A bow that stores a charge between fights needs design decisions first. Who owns the charge when the stack sells? What does an older save mean? Can the previous release read a new charge? Resolve persistence, migration, rollback and balance before implementation. If Mira can compare the bow with her weapon, check the preview against the [equipment comparison rules](../gameplay/economy.md#compare-equipment).

### From request to decision

1. **Assess and scope.** Agree on examples, exclusions and the target. In the usual handoff, ChatGPT prepares a brief and Codex implements and verifies it. The maintainer can also assign work directly. Start from the verified tip of `main` and target it unless the maintainer designates another branch. Read [repository instructions](../../AGENTS.md) and the [implementation skill](../../.agents/skills/drevan-implementation/SKILL.md).
2. **Implement and show evidence.** Prefer the smallest change that owns the rule. Run a focused check, then broader checks. `yarn check` covers formatting, lint, types and repository tests. `yarn test:watch` includes controlled tests. `yarn test:a11y` exercises the browser separately. Include new files in the review patch and explain untested cases.
3. **Review independently.** ChatGPT reviews the actual changes and evidence. The maintainer decides acceptance and publication separately. A reviewer should be able to reproduce both the intended path and a refusal.
4. **Publish only with approval.** Follow the [Git hook workflow](workflow.md#git-hooks-and-commits). Different Git clients can call different hooks. A successful secret scan alone cannot prove project checks ran. Preserve managed scanning and existing hooks. If uncertain, run `.husky/pre-commit` directly before committing. Review staged and working changes since Yarn sees both.
5. **Verify the PR.** Check [current branch requirements](workflow.md#branches-pull-requests-and-ci). Inspect the temporary merge’s parents and tree, the complete snapshot of files. Repeat after either tip changes. Require green `validate` and `dependency-review` and separate maintainer merge approval even when GitHub requires zero approving reviews.
6. **Verify integration.** Check the actual merge commit, parent, tree, target tip and any new runs. Keep release selection, deployment and recovery decisions separate. The [alpha.4 deployment](../audits/2026-12-26-alpha-4-private-playtest.md) shows how these steps worked for Foundations and Ruins V2.

For a readable handoff, write down the starting state, the action, the expected saved values and what a retry should show. Those four facts would have caught a second charge even if both screens looked perfect.

## Milestone reference

Use the [original audit](../audits/2026-12-23-architecture-audit.md) for the D numbers. Links in the first column show the changes as reviewed. Later fixes can change what you see in a current file. The [roadmap](../planning/engineering-foundations-roadmap.md#integrated-review-and-acceptance) separates integration from acceptance.

### The first seven changes

| Milestone and risk                                                                             | Why it mattered and where to check                                                                                                                                                                                                                                | Watch for                                                                                  |
| ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| ENG.1 [#101](https://github.com/damenend/drevan/pull/101) · D6 workflow                        | Conflicting instructions could send a contributor to the wrong branch. Walk a UI change through [G](#g-take-an-idea-through-review), the skill and the test matrix.                                                                                               | Tool preferences stay personal. Check the actual target.                                   |
| ENG.2a [#102](https://github.com/damenend/drevan/pull/102) · D4 Sass                           | A clean build hid stale player styles. [CI](../../.github/workflows/ci.yml) compares both outputs. Only a synchronized tracked pair passed the missing, untracked and stale controls.                                                                             | Commit both generated files after Sass changes.                                            |
| ENG.2b [#103](https://github.com/damenend/drevan/pull/103) · D3 accessibility                  | Dropping uncertain results hid work for reviewers. [Report tests](../../tests/accessibility-report.test.ts) distinguish clean, mixed and incomplete findings.                                                                                                     | Check contrast and interaction by hand.                                                    |
| ENG.3 [#104](https://github.com/damenend/drevan/pull/104) · D1 recovery                        | A fallback map could overwrite a player’s visit. [Route tests](../../tests/game-routes.test.ts) exercise old layouts, invalid positions, blocked actions and logout.                                                                                              | Preserve unknown saves for investigation.                                                  |
| ENG.4 [#105](https://github.com/damenend/drevan/pull/105) · D2 equipment                       | Importing a view could open SQLite. [Slot rules](../../src/services/inventory/equipment-rules.ts) and [sale categories](../../src/services/inventory/item-rules.ts) work from values. [Fresh imports](../../tests/item-view-imports.test.ts) leave SQLite closed. | A new display filter needs a separate sale eligibility decision.                           |
| ENG.5 [#106](https://github.com/damenend/drevan/pull/106) · D7 independence and D8 readability | A shared setup obscured failures. The [sword journey](../../tests/equipment-journey.test.ts) owns its resources and shows refusals, success and the HP cap. The browser fixture keeps one Architect’s Signet after the native boss fight.                         | Use [named steps](architecture.md#follow-an-equip-request) and test cleanup after failure. |
| ENG.5a [#107](https://github.com/damenend/drevan/pull/107) · Git isolation                     | A fixture could move real branches. [D](#d-prove-a-fix) explains how the regression compares both worktrees and their staging areas.                                                                                                                              | Repeat with the actual client’s hook environment.                                          |

### From the first review to the final integration

| Milestone                                                                                                                                         | Why it mattered and where to check                                                                                                                                                                                                                                                             | Watch for                                                                          |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| ENG.6a and ENG.6b · [#107](https://github.com/damenend/drevan/pull/107) checkpoint, [#109](https://github.com/damenend/drevan/pull/109) extension | Testing seven PRs together and reviewing their differences from [#100](https://github.com/damenend/drevan/pull/100) exposed gaps beyond individual tests. The [extended plan](../planning/engineering-foundations-roadmap.md) separates reward and receipt safety from new commerce decisions. | The ENG.6d row links to the separate acceptance decisions.                         |
| ENG.6b.1 [#108](https://github.com/damenend/drevan/pull/108) · D1                                                                                 | A contradictory clear award could pay twice. [State tests](../../tests/ruins-state.test.ts) check older visits and bonuses on previously visited floors.                                                                                                                                       | Review flagged saves before rollout.                                               |
| Separate [#110](https://github.com/damenend/drevan/pull/110) → [#111](https://github.com/damenend/drevan/pull/111)                                | Build tooling pulled in an affected archive reader. Updating `node-gyp` changed locked `tar` from 7.5.22 to 8.1.12. [Trace install exposure](workflow.md#dependency-exposure-during-installs) and inspect the lockfile.                                                                        | Only the backport #111 is in the epic’s direct history.                            |
| ENG.6b.2 [#112](https://github.com/damenend/drevan/pull/112) · D1                                                                                 | A broken receipt could block unrelated play. [B](#a-readable-file-can-contain-an-impossible-trip) and the route tests separate malformed history from active state.                                                                                                                            | Isolation does not repair the stored receipt.                                      |
| ENG.6b.3a [#113](https://github.com/damenend/drevan/pull/113) · D5 commerce                                                                       | Duplicate clicks needed an agreed meaning. [Design examples](../planning/commerce-design.md) separate one intent from a deliberate repeat.                                                                                                                                                     | Check all three operations when shared rules change.                               |
| ENG.6b.3b [#114](https://github.com/damenend/drevan/pull/114) · D5, D3                                                                            | [A](#a-follow-one-order) and [D](#try-the-lost-reply-test) trace migration 0031, expiry, atomic checkout and retry. Browser checks guard the narrow history link.                                                                                                                              | A new review can spend again.                                                      |
| ENG.6b.3c [#115](https://github.com/damenend/drevan/pull/115) · D5                                                                                | [Bulk tests](../../tests/bulk-sale-journey.test.ts) reject an equally priced replacement or changed eligible set.                                                                                                                                                                              | Reopened messages were corrected in #116.                                          |
| ENG.6b.3d [#116](https://github.com/damenend/drevan/pull/116) · D5                                                                                | [Manual tests](../../tests/manual-sale-journey.test.ts) allow extra copies. Browser checks cover reordered lines and different tab drafts. Both sale types give neutral feedback for an unknown refusal.                                                                                       | Recheck availability after other sales.                                            |
| ENG.6b.4 [#117](https://github.com/damenend/drevan/pull/117) · D2                                                                                 | Repeated display reads wasted work. [C](#why-a-potion-says-10-and-restores-2) and the equipment reads route test show which player was queried.                                                                                                                                                | Never share calculated gear across owners or writes.                               |
| ENG.6b.5 [#118](https://github.com/damenend/drevan/pull/118)                                                                                      | Old effects and invented waits distorted balance evidence. [E](#e-read-a-simulation) follows the class controls, seeded reports and corrected missing-event counts.                                                                                                                            | Results depend on the selected policy and revision.                                |
| ENG.6b.6a.1 [#119](https://github.com/damenend/drevan/pull/119)                                                                                   | A small final commit could hide protected changes. [Planner tests](../../tests/deployment-plan.test.ts) cover ancestry, restrictions and screenshot estimates.                                                                                                                                 | Advice grants no deployment permission.                                            |
| ENG.6b.6a.2 [#120](https://github.com/damenend/drevan/pull/120)                                                                                   | Partial writes or an expired plan could expose damaged progress. [F](#f-protect-a-character-during-an-update) covers progress comparisons, the final private probe and interrupted completion.                                                                                                 | Rehearse the actual release pair.                                                  |
| ENG.6b.6a.3 [#121](https://github.com/damenend/drevan/pull/121)                                                                                   | An unusable backup or reordered notification could hide loss. [Pair drill](../../tests/controlled/pair.mjs) checks fishing conversion. [Hourly drill](../../tests/controlled/hourly.mjs) protects the last good point.                                                                         | Independent monitoring, retention and provider setup need qualification.           |
| ENG.6b.6b [#122](https://github.com/damenend/drevan/pull/122) · D6                                                                                | Watch mode missed controlled tests. Onboarding now covers both suites and [hook installer tests](../../tests/controlled/install-hooks.test.mjs) preserve existing setups.                                                                                                                      | GitHub epic protection was a separate settings action.                             |
| ENG.6b.7 [#123](https://github.com/damenend/drevan/pull/123) · D1–D8 and ENG.5a                                                                   | Integrated play, failure probes and independent review checked how the fixes interact. The [release guide](releases.md) prevents duplicate manual updates. The PR was blocked during validation and clear after both checks.                                                                   | Verify current requirements and active identity separately.                        |
| ENG.6c                                                                                                                                            | This guide connects the earlier changes. Try tracing the [lost reply](#a-follow-one-order), [potion](#why-a-potion-says-10-and-restores-2) and [interrupted update](#f-protect-a-character-during-an-update).                                                                                  | Accepted and integrated in [#124](https://github.com/damenend/drevan/pull/124).    |
| ENG.6d                                                                                                                                            | The maintainer accepted ENG.6. The [Foundations pause](../planning/engineering-foundations-roadmap.md#eng6d-clearance) lifted at `5b7ae42`.                                                                                                                                                    | R2.8c and [R2.9](../planning/ruins-v2-implementation-roadmap.md#r29-gates) closed. |
