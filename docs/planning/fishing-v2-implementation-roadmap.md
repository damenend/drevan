# Fishing V2 implementation roadmap

**Status.** F2.0–F2.7 are complete. F2.8a established the seeded baseline in PR #63. F2.8b.1 merged in PR #74. F2.8b.2 merged in PR #75. F2.9 is complete. The Fishing V2 implementation epic closed after verified private deployment of `0.1.0-alpha.3`. [Activation record](../audits/2026-12-17-f2-9b-alpha-deployment.md) The maintainer approved controlled deployment ahead of extended playtesting, with follow-up work tracked in the [general playtest plan](playtesting.md#fishing-v2-post-deployment-playtesting). The [design](fishing-v2.md) owns gameplay requirements. The [content catalog](fishing-v2-content-catalog.md) owns the implemented provisional content, and the [balance plan](fishing-v2-balance-plan.md) owns tuning and evidence.

Milestone dependencies govern acceptance. Preparatory work may overlap after its input contracts are stable. Record the reviewed PR, test commands, evidence, and any approved deviations before closing each milestone.

## Milestones

### F2.0. Specification and baseline

**Complete.** [PR #54](https://github.com/damenend/drevan/pull/54) merged at `450fe26`. On December 15, 2026, the maintainer explicitly approved the foundation and all [ecological rule decisions](fishing-v2.md#ecological-rule-decisions) and authorized F2.1. The [baseline audit](../audits/2026-12-15-f20-fishing-baseline.md) holds the alpha verification results.

- **Dependencies.** Completed [character V2](v2-implementation-roadmap.md) and the approved fishing epic brief.
- **Deliver.** The design, dependency order, candidate content, balance plan, baseline consumer audit, and navigation updates in one documentation PR.
- **Verify.** Cross-check implemented behavior against source and existing tests. Review docs, links, and the documentation-only diff. Run repository checks against the baseline and record results.
- **Accept when.** The maintainer approves these documents and the F2.1 rule decisions have a recorded disposition. This milestone authorizes neither deployment nor gameplay changes.

### F2.1. Ecological rules engine

**Complete.** The maintainer accepted [PR #55](https://github.com/damenend/drevan/pull/55), which merged into `epic/fishing-v2` as `12eebcd5151393cc977853942a6b63eefc8f45b0` after its hosted validation passed.

- **Dependencies.** Accepted F2.0 and confirmed eligibility, roll stages, and modifier contracts.
- **Deliver.** A pure TypeScript cast resolver with injected random draws and fixture definitions. Validate habitat, capability, tag and probability data. Resolve the eligible pool, bite, normalized outcome, and optional bait preservation without database access.
- **Verify.** Test exact thresholds, valid empty pools, malformed definitions, single- and multi-entry pools, bounded positive weight modifiers, combined requirements, affinity without eligibility, ordinary unbaited access and positive weights, targeting direction, normalized sums, and a monotonic bite curve with a positive floor. Verify that abundance leaves conditional shares unchanged and designated Luck modifiers preserve Ruins behavior and avoid unintended hostility. Compare seeded frequencies against analytical probabilities.
- **Accept when.** Representative fixtures exercise ordinary, hostile and peaceful special outcomes, identical inputs and seed reproduce outcomes, and the live alpha path is unaffected.

#### Implemented engine contract

The [pure TypeScript service](../../src/services/fishing-ecology.ts) accepts a catalog, a cast setup, and a required caller-supplied random function. It validates the entire catalog and the selected inputs before making any draws. Stable catalog keys are lowercase alphanumeric identifiers with optional hyphen separators. A habitat lists creature keys and weights. Each creature can require multiple capabilities and at most one specific bait. The resolver combines the rod and hook capabilities and checks every explicit requirement before applying modifiers. A valid habitat with no eligible creatures produces an empty result.

| Calculation | F2.1 contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bite        | Multiply habitat base probability, rod factor, hook factor, bait factor, and abundance, in that order. Clamp once at 1. A valid empty pool has zero bite probability.                                                                                                                                                                                                                                                                                                                                                                                             |
| Abundance   | With floor `m`, successful ordinary catch count `c`, and half-depletion count `h`, use `m + (1 - m) / (1 + c / h)`. At zero catches the multiplier is 1. At `h` it is halfway to the floor. This rational curve approaches a positive floor without exponentiation. Counts and `h` are safe integers with `c >= 0` and `h >= 1`.                                                                                                                                                                                                                                  |
| Selection   | Multiply each eligible base weight by the rod, hook, bait, and designated Luck factors in that order. Each source can target one creature or tag. An omitted or unmatched affinity contributes 1. Use conditional shares `weight / sum(weights)`. Sort by increasing adjusted weight and break ties by habitat entry order, so tiny intervals are added before larger ones. Compare the selection draw to the cumulative normalized cutoffs. Per-cast probability is bite probability times the conditional share. The empty share is one minus bite probability. |
| Luck        | For a designated Rare, Epic, or Legendary outcome, apply `min(1 + rareRewardBonus, 100)` to its weight. Other outcomes keep their original weights, including unmarked rare hostiles. Normalization can still change their relative shares. The aptitude service, legacy fishing and Ruins formulas are unchanged.                                                                                                                                                                                                                                                |
| Bait        | For a baited cast, combine rod and hook preservation chances as `rod + (1 - rod) × hook`. Evaluate once and return `preserve` or `consume`. Unbaited casts return `unbaited`.                                                                                                                                                                                                                                                                                                                                                                                     |

Numerical guardrails are inclusive bounds of `[1e-100, 1e100]` for base weights, `[0.01, 100]` for bite and affinity factors, and `[1e-12, 1]` for base bite probability. The abundance floor is `[1e-6, 1)`, and preservation chances are in `[0, 1]`. Effective Luck is a finite nonnegative bonus. These limits keep accepted products and normalized shares positive and representable. They establish no approved content or tuning values. Extremely small theoretical chances still depend on the precision of the caller's random source.

Each draw must be in `[0, 1)`. Draw for bite when the pool is nonempty, draw for selection on a bite even with a single eligible outcome, and draw last for preservation on any baited cast, including a miss or empty pool. A draw exactly at a cutoff advances to the next interval or misses. The result identifies an empty, ordinary, hostile, or peaceful outcome and the intended bait disposition. The caller owns resource changes and decides whether an ordinary roll becomes a successful catch. Replenishment is represented by supplying a catch count of zero.

#### Verification

- `yarn node --import tsx --test tests/fishing-ecology.test.ts` passes all 14 focused tests. All definitions live in [synthetic fixtures](../../tests/fishing-ecology.test.ts).
- The seeded test checks 50,000 casts each for a fresh pool and a pool with six successful ordinary catches. The fixture's base bite is 0.5, minimum abundance multiplier is 0.25, and half-depletion count is six. Independent expected bite probabilities are 0.5 and 0.3125. The eligible creature weights are 4, 2, 1, and 1. The observed empty, creature, and bait-preservation counts are all within six binomial standard deviations of their expected means. These coefficients are provisional fixtures.
- `yarn check` passes formatting, lint, type checking, and 164 tests with Node 26.13.1 and Yarn 4.18.1. The Linux-only deployment lock test was skipped on macOS. Legacy fishing, aptitude, and Ruins tests use their original paths.

#### Review follow-ups

- F2.3 and F2.8 verify that strong bite bonuses leave meaningful depletion. A large multiplier can keep the result at the bite cap even at extreme depletion.
- Before approving content in F2.4, set practical probability limits labelled for the chosen random source. F2.2 uses a 53-bit grid, which still cannot resolve every interval permitted by the provisional ecological bounds.
- F2.3 reviews whether real equipment requires more than one affinity per item. The engine keeps one creature or tag affinity per source.
- F2.2 measured 50,000 in-process resolutions of a synthetic 21-creature catalog with four habitats at about 437 ms on local Node 26.13.1, including catalog validation and selection. This single warm-run measurement covers the pure resolver only. Retain validation on each cast until a real bottleneck or a startup validation requirement warrants splitting it.

### F2.2. Persistence and core casting

**Complete.** The maintainer accepted [PR #56](https://github.com/damenend/drevan/pull/56), which merged into `epic/fishing-v2` as `f01240148d0671af4763868417454037525139fc`.

- **Dependencies.** Accepted F2.1 and the full-stack release policy specified for F2.2.
- **Deliver.** [Migration 0023](../../drizzle/0023_fishing_v2_core.sql), the [transactional cast service](../../src/services/fishing-v2-cast.ts), and a [typed receipt](../../src/services/fishing-v2-receipt.ts) for encounter and Journal handoffs. Test-only catalog definitions and explicit setup rows exercise the service without reaching the alpha route.
- **Verify.** Test fresh and legacy migrations, Central rollover, concurrency, repeated or stale submissions, full stacks, reward bounds, shared gameplay regressions, and rollback at each required write.
- **Accept when.** The maintainer reviews the committed-state and recovery contracts, tests show that each action saves its intended effects once, and the deployed alpha remains outside the F2.2 path.

#### Implemented persistence contracts

| State               | Ownership and lifecycle                                                                                                                                                                                                                                                                                                                                              |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `fishing_state`     | One setup per character. It holds stable habitat, rod, hook and bait keys, a nonnegative safe-integer action revision, the latest receipt, and an optional pending hostile revision. A missing setup requires provisioning. F2.2 callers seed setups in disposable fixtures.                                                                                         |
| `fishing_abundance` | One row per character and habitat. It holds the last Central date with a successful ordinary catch and the corresponding count. The composite primary key enforces uniqueness. User deletion cascades to both fishing tables.                                                                                                                                        |
| Latest cast receipt | One versioned JSON record per character, limited to 2,048 characters. It saves the accepted action's revision, Central day, original setup, bait disposition, and discriminated outcome. Ordinary catches carry the item ID, unit count, actual credited XP and levels gained. Other creature outcomes retain the stable creature key and setup for later consumers. |

The migration creates two empty tables and leaves existing rows and columns intact. It preserves the legacy allowance, all item identities including the three alpha fish, and both game and session continuity assumptions. It infers no previous discoveries from inventory. This milestone needs no production catalog refresh. The existing alpha routes and session payload do not call the service or depend on these tables. [Migration notes](../development/database.md#fishing-v2-core-persistence)

#### Cast transaction and recovery

1. The server supplies the authenticated character ID and trusted catalog bindings. The request carries only an expected revision, Central day and habitat. The service begins an immediate SQLite transaction and reads the current player, setup, pending hostile state and matching abundance. It checks the expedition guard inside the write boundary.
2. Current gear and bait map to existing item rows and must be owned. An exhausted selected bait returns an explicit status. The engine validates the supplied ecology and selected cast inputs before any mutation. The service derives effective Luck from current aptitudes and eligible conventional gear. A mapped catch item must exist as a fish and its fixture XP must be a nonnegative safe integer. Missing or invalid required definitions fail the transaction.
3. Apply the bait disposition first so consuming a fish as bait can free room in the corresponding catch stack. On a successful ordinary grant, use the shared inventory and progression rules to credit one item and bounded XP. Level derives from the resulting lifetime XP. There is no direct gold award. A stack already at the shared safe-integer limit after bait use produces a recorded release with a firsthand observation, zero catch XP and no depletion. A grant failure below the stack limit is an error and rolls back.
4. On an actual ordinary grant, save the count for the current Central day. A missing or older row reads as zero through the shared `America/Chicago` calendar helper. Sample the date once after entering the transaction. A new day writes a fresh count only on its first successful ordinary catch. A count at `Number.MAX_SAFE_INTEGER` saturates while cast resolution continues. Misses, releases, hostile and peaceful outcomes leave the counter alone. The Recall Beacon still uses its own state and the shared date semantics.
5. Save the receipt and advance the revision in the same transaction as bait, inventory, XP and abundance. An immediate lock serializes competing writes. A failed required write rolls the whole action back. A revision at the safe-integer limit returns an explicit exhausted status.

A submitted day different from the server's current Central day requires refresh, even if it refers to a previously accepted cast. On the current day, a request with the immediately preceding revision replays the latest committed receipt when the receipt matches the current saved revision, day and habitat. Older revisions, mismatched locations and stale forms require refresh. A read after refresh or restart can fetch the latest receipt by authenticated character ID even across the day boundary. Replaying or reading it performs no roll and spends nothing.

The default server random source takes 53 uniform bits from Node's cryptographic random bytes, producing draws in `[0, 1)` at intervals of `2^-53`. Tests inject a clock and deterministic draws. Very small theoretical selection intervals can still fall between available draws. Real content requires the practical bounds review above.

#### Handoffs and release boundary

- **F2.3.** Owns starter access, setup changes, trusted gear and bait bindings, and equipped-copy and sale rules. Setup mutations must invalidate older cast forms by advancing the action revision and respect the pending encounter rules. Fixture catch XP and effects establish no balance targets.
- **F2.5.** The cast commits a durable hostile discovery and a pending revision together. Engage or release resolves the indexed observation in the same write that clears the pending revision. Peaceful sightings and their XP commit in the originating cast. New peaceful receipts include presentation data, actual XP and first-sighting status. Earlier peaceful receipts replay in their original shape and award nothing. The latest receipt remains a short-term replay surface.
- **F2.6.** The receipt provides one cast's firsthand outcome, including releases. It is a bounded recovery record and can be overwritten by later casts. Journal integration must save lasting observations alongside the actions that earn them. Existing ownership and the migration create no discovery history.

The protected schema path and new stored contract belong to the eventual **controlled Fishing V2 application update**. F2.2 remains on the epic branch. It requires no changes to live controls, sessions, or deployment automation. The F2.9 candidate must assess the cumulative diff and rehearse forward migration and rollback. [Integration and activation](#integration-and-activation)

#### Verification

- `yarn node --import tsx --test tests/fishing-v2-cast.test.ts` passed all 26 tests covering fresh and pre-0023 saves, item and player preservation, ordinary and special outcomes, Central rollover, receipt reopen and replay, competing writer connections, and rollback.
- `yarn db:migrate` applied all migrations and passed on repeat using a disposable game database. The migration fixture upgrades 0022 twice and checks preserved rows and foreign keys.
- `yarn check` passed formatting, lint, type checking, and 190 tests on Node 26.13.1 and Yarn 4.18.1. The Linux-only deployment lock test was skipped on macOS. After `yarn build`, `DREVAN_TEST_COMPILED=1 yarn node --import tsx --test tests/production-runtime.test.ts` passed all four tests. Existing routes, alpha casting, and Recall remain covered by their existing suites.

#### Review dispositions

F2.3 validates available catalog bindings and F2.4 completes ecological relationship validation. F2.5 owns runtime validation of saved receipts and resolution of pending encounter identity, setup revision coupling, and pre-engagement equipment switching. The measured cost of repeated ecological validation was accepted. Revisit it when profiling identifies a bottleneck. F2.3 and F2.8 verify that bite modifiers preserve meaningful depletion. F2.4 establishes practical probability limits for the 53-bit random source.

### F2.3. Equipment, bait and economy

**Accepted.** The maintainer accepted F2.3 through PR #57, merged at `3e03dcb35e8f82011709d15b6678d4b6b1070092`. Equipment effects and prices remain provisional.

- **Dependencies.** Accepted F2.2, the approved equipment and bait identities, and the approved starter purchase and recovery strategy.
- **Deliver.** [Fishing stock](../../src/db/fishing-v2-catalog.ts), [catalog bindings](../../src/services/fishing-v2-catalog.ts), character setup selection, starter recovery, and reserved-copy support in inventory and Emporium. The existing alpha cast route remains in service.
- **Verify.** Cover catalog initialization, invalid definitions, ownership and revisions, merchant and recovery transactions, concurrent requests, fixture casting, and native and accessible item controls.
- **Accept when.** The maintainer reviews catalog and recovery contracts, disposable tests demonstrate atomicity and no resale loop, and the release keeps the new cast service isolated.

#### Catalog and setup contracts

[Migration 0024](../../drizzle/0024_fishing_v2_equipment.sql) adds a unique nullable fishing key to the existing item table. It permits empty location and gear slots so players can select owned equipment before F2.4 supplies a habitat. Existing cast receipts, revisions and pending markers survive the migration. Seeding matches new stock on its fishing key and attaches bait keys to the existing Murkfin and Glassscale rows. Stocks reserve numeric item IDs for inventory ownership and stable keys for setup and ecology. Item names and art remain presentation fields.

Catalog initialization and compiled startup check the full stock, including unselected items. The checks cover required keys and categories, effect bounds, combat-only scope, starter and bait buyback restrictions, stock prices and rarity, and absent level or class restrictions. Reward bindings cover every supplied ordinary creature once and require existing fish items and bounded XP. A creature used directly as bait shares its ordinary reward stack. F2.4 supplies the remaining ordinary creatures and approves all tag and eligibility relationships. F2.5 consumes the Axe Rod's aquatic-only modifier. Conventional combat continues to read weapon, armor and accessory slots.

The Quarters provides native rod, hook and bait selections. Each form submits a revision and item ID. The immediate transaction rechecks ownership, inventory type, pending encounters and expedition membership. A valid no-op leaves the revision untouched, and a stale form requires refresh. A meaningful selection advances the cast revision. A pending hostile locks setup changes temporarily. F2.5 owns the final policy. An exhausted selected bait remains selected and cannot be cast until the player chooses available bait or explicitly goes unbaited.

The Quarters, Emporium preview and checkout use the shared equipped-copy availability check. Rods and hooks reserve one owned copy. Eligible spares remain sellable, and the shared consumption helper also protects the equipped copy. Bait is a preference and reserves no inventory, so selling a selected bait fish can exhaust it. F2.7 owns the complete Driftwater interface.

#### Starter acquisition and recovery

The starter pair costs a provisional total of 15 gold at Curious Emporium. Recovery checks the character's usable rod and hook ownership and the current price of missing pieces inside an immediate transaction. A character who can afford the missing set buys it normally. Otherwise recovery grants only the missing basic pieces. It leaves gold and setup untouched. A second request sees the existing equipment and grants nothing.

Purchased and recovered starter pieces use the same stack. Both starter items have no buyback, including spare copies, so unused recovery cannot generate repeatable gold. This is the simpler alternative to tracking each copy's provenance. Revisit this trade-off with the maintainer if a new acquisition policy requires it. Dedicated bait has no buyback. Specialist fishing equipment can be sold below its retail price, and ordinary bait fish use their normal sale prices.

#### Fixture balance

In the fixture, base bite probability is 0.5, the depletion floor is 0.25, and the abundance multiplier reaches 0.625 after six ordinary catches. Bread Ball with Barbed Hook yields a fresh capped bite probability of 1, then 0.78125 after six catches and 0.546875 after eighteen. The catalog binding rejects a habitat where the strongest configured combination still caps bite probability at the curve's half-depletion point. F2.4 should use this check when authoring habitats. F2.8 should inspect the length of the early saturation plateau and tune rates across representative play sessions.

| Bait and hook                     | Fresh bite | Bite at six catches | Expected bait gold per cast |
| --------------------------------- | ---------: | ------------------: | --------------------------: |
| Bread Ball and Barbed Hook        |          1 |             0.78125 |                           1 |
| Bread Ball and Retention Hook     |          1 |               0.625 |                        0.75 |
| Amplified Lure and Barbed Hook    |      0.625 |            0.390625 |                          15 |
| Amplified Lure and Retention Hook |        0.5 |              0.3125 |                       11.25 |

The retention hook costs 20 gold more. Bait savings alone recover that difference after 80 Bread Ball casts or six Amplified Lure casts, rounded up. The comparison excludes extra catches from Barbed Hook and assumes the fixture bait prices and repeated baited casts. Amplified Lure's exceptional encounter value is still open. Keep one affinity per item until real content demonstrates a need for more.

#### Verification and release boundary

The [equipment and bait tests](../../tests/fishing-v2-equipment.test.ts) check fresh and upgraded seeding, stocked and reserved copies, recovery and checkout rollback, separate writer connections, fixture probability math, and trusted catalog casts. `yarn check` passed 206 tests on Node 26.13.1 and Yarn 4.18.1. The Linux-only deployment lock test was skipped on macOS. `yarn build` and all four compiled production-runtime tests passed. `yarn test:a11y` passed 91 checks, including native forms, focus, stock filters and reserved gear. Migration and seed commands passed twice against a disposable fresh file, and the upgrade fixture preserved the pre-0024 save. This schema and catalog transition uses the eventual [controlled release procedure](#integration-and-activation). F2.3 requires no live deployment or automation changes.

### F2.4. Habitats and content catalog

**Accepted.** The maintainer accepted F2.4 in PR #58, merged at `171db9106ed612c41d7963159c6fcef4c4ac6afd`. The [F2.4 balance evidence](fishing-v2-balance-plan.md#f24-preliminary-evidence) records the original 21-creature baseline.

F2.3 review dispositions

- Explicit rod and hook unequip remains assigned to F2.7.
- F2.4 assigns rarity metadata to all fish, including the three legacy catches.
- F2.4 separates ordinary catch identity from direct-use bait permissions.
- Production startup requires the complete seeded catalog. F2.9 owns the controlled release and rollback rehearsal.

- **Dependencies.** F2.1–F2.3 interfaces and reviewed identities and habitat relationships.
- **Deliver.** Four initial habitats, the ordinary creatures and legacy mappings, the approved rod, hook and bait counts, and validated outcome definitions for five hostiles and the peaceful special. Provide provisional rarity, rewards, affinities, descriptions, art and stock data. Encounter execution follows in F2.5.
- **Verify.** Validate unique keys, category counts, item references, art and text, eligibility reachability, each habitat's starter pool, cross-habitat bait links, and old-stack preservation on repeat seed.
- **Accept when.** Ordinary casts work across all four habitats in disposable fixtures. Hostile and peaceful special definitions pass catalog and eligibility checks before F2.5 implements their interactions.

### F2.5. Aquatic encounters

**Accepted.** PR #59 merged at `94e36cea37aab78c73b283605c2b7de96ff7a5a1`. Numerical balance remains provisional. The [catalog](fishing-v2-content-catalog.md#encounters) contains eight fixed hostile profiles, hunting gear, and signature drops. The [balance evidence](fishing-v2-balance-plan.md#f25-preliminary-evidence) covers the first simulation pass. F2.5 supplied the encounter actions and player-safe presentation contract. F2.7 connects them to The Driftwater.

Migration 0025 adds one observation row per character and source cast revision. A pending record includes the fixed opponent, bait and gear effects, and committed item IDs. The terminal row keeps the battle report, credited rewards, and outcome. F2.6 can query the same rows for firsthand discoveries, victories, peaceful sightings, and cast configurations. Startup requires the schema and refreshed seed. The seed reconstructs F2.4 pending records from their original receipts using the first F2.5 combat profiles. Those receipts had no creation timestamp. Ordinary species records and first-catch XP belong to F2.6.

- **Dependencies.** F2.2 encounter handoff, F2.3 scoped modifier support, F2.4 encounter definitions, and reviewed entry, pre-engagement loadout, exit and reward policies.
- **Deliver.** Persist the pending encounter, show its choice, and resolve release or shared-engine combat. Record durable resolution and capture observations for F2.6. Resolve Aether Whale as a peaceful sighting with Journal discovery and character XP under the reviewed eligibility and repeat reward rules.
- **Verify.** Cover persistence without rerolls across navigation, refresh, logout and restart, duplicate engage or release, concurrent cast or Ruins entry, equip or HP changes, win, defeat and draw, unavailable combat at zero HP, reward rollback, and conventional combat parity. Verify the peaceful path grants XP according to policy, records discovery, and never enters combat. Test retries and repeat sightings separately.
- **Accept when.** Combat remains optional, a pending choice survives session turnover, and a terminal encounter changes HP and grants rewards at most once.

### F2.6. Fishing Journal

**Accepted.** The maintainer accepted F2.6 when authorizing the F2.7 integration. [PR #60](https://github.com/damenend/drevan/pull/60) merged at `5dfad51`. The F2.6 authenticated read-only route was `/game/fishing-journal`. It introduced habitat collection progress, filters, and entries for known species. F2.7 links the collection from The Driftwater and presents discovery feedback after a cast. The current cast contract saves first species and habitat discovery, newly unlocked stages, and credited XP so a replay preserves the original feedback.

[Migration 0026](../../drizzle/0026_fishing_v2_journal.sql) adds ordinary catch counts keyed by character, creature, habitat, rod, hook, and bait. An empty bait key represents an unbaited catch. The first date on each configuration and the saturated count are updated in the cast transaction with inventory, depletion, XP, and the receipt. A first successful catch is a species with no existing ordinary aggregate. The query and insert share the immediate write lock. No ordinary backfill is inferred. The Journal groups existing F2.5 encounter rows at read time and retains their original terminal outcomes and nullable timestamps. If a qualifying encounter has an unknown timestamp, its first date remains unknown. Both observation sources last for the character’s lifetime.

- **Dependencies.** F2.2 cast outcomes, F2.4 durable identifiers, F2.5 encounter outcomes, and approved observation visibility and retention.
- **Deliver.** Persist firsthand discoveries, ordinary catches, successful configurations and hostile victories. Render observed habitats and reviewed clues using catalog descriptions and art.
- **Verify.** Exercise distinct catch, release, sighting and victory events, repeated configurations, both bait kinds, stale replay, restart, account isolation, and inventory bought, sold or consumed. Upgrade a fixture with existing fish and verify no ordinary history is inferred and F2.5 observations remain visible.
- **Accept when.** Observations reflect committed firsthand outcomes and remain available after inventory and session changes. Reads confer no rewards or eligibility.

### F2.7. Integrated Driftwater experience

**Merged in [PR #62](https://github.com/damenend/drevan/pull/62).** Native screen-reader, physical touch and hands-on keyboard verification remain outstanding. The signed-in Driftwater page uses the existing V2 cast and encounter transactions. The [gameplay reference](../gameplay/activities.md#the-driftwater) describes habitat selection, qualitative abundance, tackle changes, bait exhaustion, encounter recovery, and Journal configuration application. The [integration audit](../audits/f2-7-driftwater/README.md) records baseline consumer dispositions, screenshots, and verification.

The four habitats and Aether Whale have dedicated illustrations. Hostile encounters use the shared enemy artwork. F2.8 owns integrated playtesting and numerical tuning, including outstanding F2.5 and F2.6 findings. F2.9 owns release migration, rollback rehearsal, and controlled rollout authorization.

- **Dependencies.** F2.2–F2.6 and reviewed player-facing copy.
- **Deliver.** Integrate location selection, abundance, setup and remaining bait, cast results, pending encounter controls and the Journal. Retire Cast net and its route, reports, fixtures and UI hooks. Update the Quarters Luck preview, Admin, Emporium, navigation, and implemented gameplay documentation at activation.
- **Verify.** Test native forms and enhanced casts for equivalent writes, duplicate and stale requests, expired sessions, network uncertainty, target and focus changes, status announcements, portrait and landscape layouts, keyboard, forced colors, and meaningful images. Run `yarn test:a11y` and manual keyboard and screen-reader checks.
- **Accept when.** The main loop, recovery and optional encounters work with and without JavaScript. The previous net form cannot spend bait or grant V2 rewards. All baseline consumers have a disposition.

### F2.8. Balance and integrated verification

The design refinement in [PR #71](https://github.com/damenend/drevan/pull/71) and the DA.9 follow-up in [PR #72](https://github.com/damenend/drevan/pull/72) are complete, with manual checks recorded in the [closeout](../audits/2026-12-16-design-refinement-closeout.md). [PR #73](https://github.com/damenend/drevan/pull/73) completed the [engineering audit](../audits/2026-12-16-engineering-audit.md) and preserved fishing rules and persistence contracts.

| Stage   | Status and scope                                                                                                                                                                                       |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| F2.8a   | Complete. [Seeded measurement protocol and baseline](../audits/2026-12-15-f2-8a-fishing-balance-baseline.md).                                                                                          |
| F2.8b.1 | Merged in PR #74. [Historical paired balance trials](../audits/2026-12-17-f2-8b-1-fishing-balance-experiments.md).                                                                                     |
| F2.8b.2 | Merged in PR #75. Common and Uncommon catch XP increased. [Verification and dispositions](../audits/2026-12-17-f2-8b-2-fishing-balance-verification.md).                                               |
| F2.8c   | Deferred to private alpha after activation. [Maintainer playtesting checklist](fishing-v2-f2-8c-playtest-checklist.md) for timed comparisons, outstanding balance decisions, and manual accessibility. |
| F2.8d   | Remaining non-blocking refinements move to focused PRs on the [gameplay roadmap](roadmap.md#2a-expand-driftwater-progression).                                                                         |

- **Dependencies.** F2.7, representative conventionally equipped combat baselines, and an approved measurement protocol.
- **Deliver.** Seeded comparisons, analytical checks, timed playtests, an evidence record, and reviewed tuning for XP, gold, Luck, gear, bait, encounters and depletion.
- **Verify.** Reconcile expected and realized rewards, run persona and extreme cases, test multi-day behavior, and rerun integration and accessibility checks after tuning. Apply the [balance plan](fishing-v2-balance-plan.md).
- **Accept when.** The maintainer accepts the exact tuned catalog and dispositions for benchmark misses, poor outcomes, and meaningful trade-offs.

### F2.9. Release candidate and deployment

**Status.** Complete on December 17, 2026. F2.9a verified upgrade and paired restore on restored alpha data. F2.9b activated `0.1.0-alpha.3` at `e5785fe7339a19b7b575f40bbe854f2774dfc294` and verified the protected backup, running identity, and private alpha smoke checks. [Activation record](../audits/2026-12-17-f2-9b-alpha-deployment.md)

- **Dependencies.** Accepted F2.8a and F2.8b, a reviewed exact release candidate, and explicit maintainer authorization for rollout. F2.9a prepares and rehearses the release. F2.9b owns activation after maintainer review. [F2.9a audit](../audits/2026-12-17-f2-9a-release-readiness.md)
- **Deliver.** Reviewed migration and catalog refresh, compatibility decision, tested rollback targets, deployment checklist, candidate evidence, and post-activation verification. Use the existing controlled update and recovery procedures.
- **Verify.** Run clean locked build, hosted `validate`, compiled production and browser checks. Rehearse with paired restored game and session databases, current production schema and data shapes, an already signed-in browser, legacy fish inventory, and post-activation V2 writes. Exercise both rollback paths described below.
- **Accept when.** The operating procedure verifies backup, service identity, persistent sessions and saves, and the first live casts and encounter and Journal paths. Record the actual SHA, evidence, and any accepted limitations before resuming routine automation. The implementation epic may close after successful deployment and post-activation verification.

## Engineering contracts

**Status.** Proposed implementation boundaries for the later milestones. Approve gameplay choices at the owning milestone and keep code simple enough to fit the existing Express, Drizzle, SQLite and typed server-rendered architecture.

### Persistence and identifiers

| State                               | Proposed owner and invariant                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Catalog definitions                 | Versioned TypeScript definitions and existing item catalog. Use immutable keys for locations and creatures and immutable item mappings for bait and equipment. Names, illustrations, weights, display order, and per-database numeric item IDs can vary. Validate uniqueness and all references at catalog initialization and production startup as applicable. Preserve keys across renames and keep old keys interpretable after retirement. |
| Setup and freshness                 | One row per player holds the selected setup, including owned rod and hook item references, explicit unbaited or selected bait, and a revision. A bait selection is a preference with no reserved stock.                                                                                                                                                                                                                                        |
| Abundance                           | One row per player and location holds the last Central day key and bounded depletion state. A missing or older row reads as replenished. Reset lazily using the existing Central calendar helper, using one authoritative time inside the write. Clamp stored depletion to its maximum while the bite floor allows further casts.                                                                                                              |
| Pending encounter and latest result | Persist a single pending encounter per player with stable identity, revision, source location and cast setup, and a bounded latest action receipt. Use SQLite game state for recovery. A session report or fragment is display data.                                                                                                                                                                                                           |
| Journal                             | Ordinary catch counts are grouped by character, creature, habitat, rod, hook and bait. Hostile and peaceful outcomes use F2.5 observations. Read operations derive lifetime progress, habitat discovery, and grouped configurations without awarding anything.                                                                                                                                                                                 |

Keep catalog keys separate from existing item IDs. Map each legacy species to its existing named item row in a checked migration or seed reconciliation. Retain the foreign-key identity and counts of owned stacks. Follow the existing per-player, per-item stack constraint and item grant limit. Fishing equipment slots refer to owned items. One equipped copy is unavailable for sale and other copies follow explicitly approved buyback rules. The [starter recovery contract](#starter-acquisition-and-recovery) defines access after sale or at low gold.

### Actions and stale requests

Use an immediate SQLite write transaction for a cast. Check authenticated player, expedition state, pending encounter, submitted revision and Central day, current setup and bait inventory inside the transaction. Validate IDs against the reviewed catalog and ownership, and use the shared parser and route-specific bounds for submitted integers. Server state determines every weight, price and award. Serialize competing casts and integrate equipment, bait consumption, sale, and guarded activity transitions with the same current-state checks.

For an accepted cast, commit the revision, bait charge or preservation, result, inventory grant, XP, depletion and any encounter or Journal writes that apply together. A failed required write rolls back everything. The F2.2 full-stack policy is a resolved release with any applicable bait charge, zero catch count, zero XP and zero depletion. F2.6 awards no ordinary Journal observation for a full-stack release. Test both a normal full stack and bait consumption that frees space in the same stack. Fail closed when a required catalog row is missing. Keep gold and XP changes within the existing safe-integer limits. Awards should report the amounts actually saved.

Require the expected revision and day on a cast and the expected encounter ID and revision on a choice. Duplicate and stale requests return a safe refresh or latest receipt without a second charge or RNG roll. A day rollover refreshes the form rather than spending a new day's bait from an expired page. An interrupted response can be reconciled by GET against persisted state. Use the existing origin and authentication checks and shared error rendering. Retired net submissions return a safe refresh or unavailable response without mutation. Test separate sessions and concurrent requests.

### Encounters and observations

The implemented transition moves from cast to pending, then to released, won, defeated, or drawn. A single immediate transaction resolves the automatic fight and its rewards. A pending encounter survives navigation, logout, midnight and restart. The setup is locked while the encounter is pending. Its rod and hook keep the existing one-copy reservations. Conventional gear, shopping and healing remain available. Dominion and Ruins entry check for a pending encounter inside their write transactions.

Engagement reads current HP and conventional equipment and uses the aquatic effects committed at cast time. Release is available at zero HP and consumes the encounter without a bait refund or rewards. A full signature stack skips that item grant. Hostile and peaceful results leave abundance unchanged.

Record the firsthand discovery as part of the originating cast, including a hostile encounter before the player chooses and a peaceful sighting when shown. Save any Aether Whale XP granted under the reviewed repeat policy with the cast, so a retry cannot award it again. Increment ordinary catches only for earned items and hostile victories only for committed wins. Associate successful configurations with the source cast using the setup that produced the outcome. Treat a bait fish as the bait item on that cast. Use reviewed disclosure rules for clues and requirements and preserve observations independently of ownership. Purchase, transfer, consumption and sale produce no fishing history.

## Integration and activation

1. Keep production gameplay milestones F2.1–F2.8 on a dedicated reviewed integration branch with PRs targeting that branch and fixture or isolated staging databases. Keep the integration branch off the live deployment target. Keep it current with `main` without merging provisional code into `main`. F2.0 was reviewed and merged through a documentation-only PR to `main`.
2. Classify each milestone against the currently active SHA and inspect the full release diff before candidate approval. Documentation is eligible by path. Isolated pure code can be compatible when unreachable and persistence-neutral. F2.2–F2.7 introduce new state, catalog values, protected paths, or request and session contracts. Treat the combined release as a controlled application update. Add a deliberate persistence contract marker before the release PR targets `main`, and leave it in place after rollout. The marker protects against an incompatible cumulative diff crossing automation even if later changes touch only eligible paths. [Classifier and persistence marker](../development/deployment-automation.md#deployment-eligibility)
3. Prefer additive migrations and a repeatable seed refresh. Retain legacy fishing counter columns and existing fish rows during the initial transition. Leave character XP, HP, class, aptitudes, inventory, and unrelated activity dates intact. Initialize abundance and Journal lazily. Validate constraints, indexes, migration order, catalog mappings and startup checks on fresh and restored copies. Preserve sessions where compatible and discard or ignore only legacy fishing flash data by its explicit version or shape. Check both directions of save and session compatibility.
4. At F2.9, pause both live automation controls before the production merge under the established procedure. Require successful hosted `validate`, review the exact candidate against the actual active SHA, rehearse the migration and catalog refresh, and verify a paired off-server backup before activation. Test whether the prior release can start, load both databases, and safely play after V2 writes. Use code-only rollback only with a target that passes these checks. Otherwise use a separately rehearsed compatible rollback build or restore both pre-update databases with the old release. Restoring the pair discards progress since the snapshot and requires an explicit operator decision. Resume routine automation only after verifying the new active baseline and with maintainer authorization. [Controlled update](../development/deployment-updates.md) · [Recovery](../development/deployment-recovery.md)
