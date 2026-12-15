# Fishing V2 implementation roadmap

**Status.** F2.0 is pending maintainer review. F2.1 starts after maintainer approval of the foundation and resolution of the [engine decisions](fishing-v2.md#decisions-before-f21). All later milestones are planned. The [design](fishing-v2.md) owns gameplay requirements. The [candidate catalog](fishing-v2-content-catalog.md) owns proposed content, and the [balance plan](fishing-v2-balance-plan.md) owns tuning and evidence. [Gameplay priorities](roadmap.md#2a-expand-driftwater-progression) · [Alpha baseline](../audits/2026-12-15-f20-fishing-baseline.md)

Milestone dependencies govern acceptance. Preparatory work may overlap after its input contracts are stable. Record the reviewed PR, test commands, evidence, and any approved deviations before closing each milestone.

## Milestones

### F2.0. Specification and baseline

- **Dependencies.** Completed [character V2](v2-implementation-roadmap.md) and the approved fishing epic brief.
- **Deliver.** The design, dependency order, candidate content, balance plan, baseline consumer audit, and navigation updates in one documentation PR.
- **Verify.** Cross-check implemented behavior against source and existing tests. Review docs, links, and the documentation-only diff. Run repository checks against the baseline and record results.
- **Accept when.** The maintainer approves these documents and the F2.1 rule decisions have a recorded disposition. This milestone authorizes neither deployment nor gameplay changes.

### F2.1. Ecological rules engine

- **Dependencies.** Accepted F2.0 and confirmed eligibility, roll stages, and modifier contracts.
- **Deliver.** A pure TypeScript cast resolver with injected random draws and fixture definitions. Validate habitat, capability, tag and probability data. Resolve the eligible pool, bite, normalized outcome, and optional bait preservation without database access.
- **Verify.** Test exact thresholds, valid empty pools, malformed definitions, single- and multi-entry pools, bounded positive weight modifiers, combined requirements, affinity without eligibility, ordinary unbaited access and positive weights, targeting direction, normalized sums, and a monotonic bite curve with a positive floor. Verify that abundance leaves conditional shares unchanged and designated Luck modifiers preserve Ruins behavior and avoid unintended hostility. Compare seeded frequencies against analytical probabilities.
- **Accept when.** Representative fixtures exercise ordinary, hostile and peaceful special outcomes, identical inputs and seed reproduce outcomes, and the live alpha path is unaffected.

### F2.2. Persistence and core casting

- **Dependencies.** F2.1 and a reviewed full-stack outcome policy.
- **Deliver.** Additive fishing state and transactional line casting with character XP, constrained inventory grants, personal abundance, Central day rollover, and stale-submission protection. Define the typed outcome and persistent handoff for later encounter and Journal consumers. Use fixture content on the integration branch.
- **Verify.** Exercise migration with legacy characters and owned fish, zero or extreme abundance, consecutive and concurrent casts, stale tabs, duplicated posts, write rollback, refresh, and midnight in both Central offsets and over New Year. Prove server-side XP and inventory bounds and isolation from Recall.
- **Accept when.** Valid unbaited casts remain possible after depletion, failed writes leave the action retryable, and each accepted action records its intended effects once.

### F2.3. Equipment, bait and economy

- **Dependencies.** F2.1 modifier contract and F2.2 cast transaction. Review immediately available, inexpensive Emporium starter gear, safeguards against permanent lockout, and stock and buyback policy.
- **Deliver.** Support the two fishing slots, selected bait and purpose-specific item effects. Connect Quarters, inventory and Emporium ownership and spare-copy rules. Seed starter and representative specialty entries through existing catalog workflows. Final initial content is delivered in F2.4.
- **Verify.** Cover starter access for new and existing players with low gold and for players who dispose of starter gear, equip without ownership, blocked sale of equipped copies, sale of spare copies, bait versus sell races, no automatic unbaited fallback after depletion, bait preservation, empty casts, startup catalog validation, refreshed seed IDs, and retail versus resale prices.
- **Accept when.** Starter gear is reachable for fresh and existing players, every cast uses the current owned setup, and fishing equipment leaves conventional combat stats unchanged.

### F2.4. Habitats and content catalog

- **Dependencies.** F2.1–F2.3 interfaces and reviewed identities and habitat relationships.
- **Deliver.** Four initial habitats, the ordinary creatures and legacy mappings, the approved rod, hook and bait counts, and validated outcome definitions for five hostiles and the peaceful special. Provide provisional rarity, rewards, affinities, descriptions, art and stock data. Encounter execution follows in F2.5.
- **Verify.** Validate unique keys, category counts, item references, art and text, eligibility reachability, each habitat's starter pool, cross-habitat bait links, and old-stack preservation on repeat seed.
- **Accept when.** Ordinary casts work across all four habitats in disposable fixtures. Hostile and peaceful special definitions pass catalog and eligibility checks before F2.5 implements their interactions.

### F2.5. Aquatic encounters

- **Dependencies.** F2.2 encounter handoff, F2.3 scoped modifier support, F2.4 encounter definitions, and reviewed entry, pre-engagement loadout, exit and reward policies.
- **Deliver.** Persist the pending encounter, show its choice, and resolve release or shared-engine combat. Record durable resolution and capture observations for F2.6. Resolve Aether Whale as a peaceful sighting with Journal discovery and character XP under the reviewed eligibility and repeat reward rules.
- **Verify.** Cover persistence without rerolls across navigation, refresh, logout and restart, duplicate engage or release, concurrent cast or Ruins entry, equip or HP changes, win, defeat and draw, unavailable combat at zero HP, reward rollback, and conventional combat parity. Verify the peaceful path grants XP according to policy, records discovery, and never enters combat. Test retries and repeat sightings separately.
- **Accept when.** Combat remains optional, a pending choice survives session turnover, and a terminal encounter changes HP and grants rewards at most once.

### F2.6. Fishing Journal

- **Dependencies.** F2.2 cast outcomes, F2.4 durable identifiers, F2.5 encounter outcomes, and approved observation visibility and retention.
- **Deliver.** Persist firsthand discoveries, ordinary catches, successful configurations and hostile victories. Render observed habitats and reviewed clues using catalog descriptions and art.
- **Verify.** Exercise distinct catch, release, sighting and victory events, repeated configurations, both bait kinds, stale replay, restart, account isolation, and inventory bought, sold or consumed. Upgrade a fixture with existing fish and verify its new Journal begins empty.
- **Accept when.** Observations reflect committed firsthand outcomes and remain available after inventory and session changes. Reads confer no rewards or eligibility.

### F2.7. Integrated Driftwater experience

- **Dependencies.** F2.2–F2.6 and reviewed player-facing copy.
- **Deliver.** Integrate location selection, abundance, setup and remaining bait, cast results, pending encounter controls and the Journal. Retire Cast net and its route, reports, fixtures and UI hooks. Update the Quarters Luck preview, Admin, Emporium, navigation, and implemented gameplay documentation at activation.
- **Verify.** Test native forms and enhanced casts for equivalent writes, duplicate and stale requests, expired sessions, network uncertainty, target and focus changes, status announcements, portrait and landscape layouts, keyboard, forced colors, and meaningful images. Run `yarn test:a11y` and manual keyboard and screen-reader checks.
- **Accept when.** The main loop, recovery and optional encounters work with and without JavaScript. The previous net form cannot spend bait or grant V2 rewards. All baseline consumers have a disposition.

### F2.8. Balance and integrated verification

- **Dependencies.** F2.7, representative conventionally equipped combat baselines, and an approved measurement protocol.
- **Deliver.** Seeded comparisons, analytical checks, timed playtests, an evidence record, and reviewed tuning for XP, gold, Luck, gear, bait, encounters and depletion.
- **Verify.** Reconcile expected and realized rewards, run persona and extreme cases, test multi-day behavior, and rerun integration and accessibility checks after tuning. Apply the [balance plan](fishing-v2-balance-plan.md).
- **Accept when.** The maintainer accepts the exact tuned catalog and dispositions for benchmark misses, poor outcomes, and meaningful trade-offs.

### F2.9. Release candidate and deployment

- **Dependencies.** Accepted F2.8, a reviewed exact release candidate, and explicit maintainer authorization for rollout.
- **Deliver.** Reviewed migration and catalog refresh, compatibility decision, tested rollback targets, deployment checklist, candidate evidence, and post-activation verification. Use the existing controlled update and recovery procedures.
- **Verify.** Run clean locked build, hosted `validate`, compiled production and browser checks. Rehearse with paired restored game and session databases, current production schema and data shapes, an already signed-in browser, legacy fish inventory, and post-activation V2 writes. Exercise both rollback paths described below.
- **Accept when.** The operating procedure verifies backup, service identity, persistent sessions and saves, and the first live casts and encounter and Journal paths. Record the actual SHA, evidence, and any accepted limitations before resuming routine automation.

## Engineering contracts

**Status.** Proposed implementation boundaries for the later milestones. Approve gameplay choices at the owning milestone and keep code simple enough to fit the existing Express, Drizzle, SQLite and typed server-rendered architecture.

### Persistence and identifiers

| State                               | Proposed owner and invariant                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Catalog definitions                 | Versioned TypeScript definitions and existing item catalog. Use immutable keys for locations and creatures and immutable item mappings for bait and equipment. Names, illustrations, weights, display order, and per-database numeric item IDs can vary. Validate uniqueness and all references at catalog initialization and production startup as applicable. Preserve keys across renames and keep old keys interpretable after retirement. |
| Setup and freshness                 | One row per player holds the selected setup, including owned rod and hook item references, explicit unbaited or selected bait, and a revision. A bait selection is a preference with no reserved stock.                                                                                                                                                                                                                                        |
| Abundance                           | One row per player and location holds the last Central day key and bounded depletion state. A missing or older row reads as replenished. Reset lazily using the existing Central calendar helper, using one authoritative time inside the write. Clamp stored depletion to its maximum while the bite floor allows further casts.                                                                                                              |
| Pending encounter and latest result | Persist a single pending encounter per player with stable identity, revision, source location and cast setup, and a bounded latest action receipt. Use SQLite game state for recovery. A session report or fragment is display data.                                                                                                                                                                                                           |
| Journal                             | One discovery row per player and creature, with first-seen and bounded lifetime totals. A separate aggregate records observed configurations by creature, location, rod, hook and bait, using an explicit unbaited key. Deduplicate at that grain, retain first and last observation if needed, and paginate. Keep an observed habitat for a sighting even if no item was granted.                                                             |

Keep catalog keys separate from existing item IDs. Map each legacy species to its existing named item row in a checked migration or seed reconciliation. Retain the foreign-key identity and counts of owned stacks. Follow the existing per-player, per-item stack constraint and item grant limit. Fishing equipment slots refer to owned items. One equipped copy is unavailable for sale and other copies follow explicitly approved buyback rules. The maintainer favors inexpensive starter gear available immediately at Curious Emporium. F2.3 will verify initial access and recovery after sale or at low gold so a player cannot permanently lose access to casting. Idempotent grants of a nonsellable starter pair for new and existing characters remain an alternative proposal.

### Actions and stale requests

Use an immediate SQLite write transaction for a cast. Check authenticated player, expedition state, pending encounter, submitted revision and Central day, current setup and bait inventory inside the transaction. Validate IDs against the reviewed catalog and ownership, and use the shared parser and route-specific bounds for submitted integers. Server state determines every weight, price and award. Serialize competing casts and integrate equipment, bait consumption, sale, and guarded activity transitions with the same current-state checks.

For an accepted cast, commit the revision, bait charge or preservation, result, inventory grant, XP, depletion and any encounter or Journal writes that apply together. A failed required write rolls back everything. The proposed full-stack policy for F2.2 is a resolved release with any applicable bait charge and firsthand sighting, with zero catch count, catch XP, or depletion. Test both a normal full stack and bait consumption that frees space in the same stack. Fail closed when a required catalog row is missing. Keep gold and XP changes within the existing safe-integer limits. Awards should report the amounts actually saved.

Require the expected revision and day on a cast and the expected encounter ID and revision on a choice. Duplicate and stale requests return a safe refresh or latest receipt without a second charge or RNG roll. A day rollover refreshes the form rather than spending a new day's bait from an expired page. An interrupted response can be reconciled by GET against persisted state. Use the existing origin and authentication checks and shared error rendering. Retired net submissions return a safe refresh or unavailable response without mutation. Test separate sessions and concurrent requests.

### Encounters and observations

Proposed V2 transition: **cast → pending → released, won, defeated, or drawn**. Engage resolves the shared simulator and terminal transition in one transaction, so a persisted mid-battle state is unnecessary for automatic combat. Pending survives navigation, refresh, logout, midnight and restart without a reroll. Release grants no combat rewards, applies no HP change and refunds no bait. Before engagement, show expected risk and confirm current HP and eligible loadout in the transaction. Record cast setup for observations. Reject conflicting encounter or expedition starts in both directions. F2.5 will decide whether fishing loadout changes are allowed before engagement and whether combat reads the cast setup or the current owned setup. Flexible preparation lets players respond to an unexpected threat. Using the cast setup for combat limits the ability to use one setup for targeting and then switch to stronger combat gear without that trade-off. Also review whether healing and conventional equipment changes remain available and how to communicate refreshed stats. Preserve the expedition guard and recheck conflicts at the write boundary.

Apply rod and hook effects only to the aquatic combat inputs of the existing player battle resolver. Keep natural stat growth, conventional equipment, class passives, Dexterity and post-battle HP rules shared. Emphasize XP for hostile victories, with additional existing rewards subject to F2.5 review. Save the terminal report, HP, the rewards that apply, and the victory observation together. Confirm draw and defeat recovery and approved full-stack loot behavior before activation. Proposed default leaves abundance unchanged for hostile and peaceful encounters.

Record the firsthand discovery as part of the originating cast, including a hostile encounter before the player chooses and a peaceful sighting when shown. Save any Aether Whale XP granted under the reviewed repeat policy with the cast, so a retry cannot award it again. Increment ordinary catches only for earned items and hostile victories only for committed wins. Associate successful configurations with the source cast using the setup that produced the outcome. Treat a bait fish as the bait item on that cast. Use reviewed disclosure rules for clues and requirements and preserve observations independently of ownership. Purchase, transfer, consumption and sale produce no fishing history.

## Integration and activation

1. Keep production gameplay milestones F2.1–F2.8 on a dedicated reviewed integration branch with PRs targeting that branch and fixture or isolated staging databases. Keep the integration branch off the live deployment target. Keep it current with `main` without merging provisional code into `main`. F2.0 can be submitted to `main` for review. A documentation-only merge may still start routine deployment, so F2.0 ends at PR submission.
2. Classify each milestone against the currently active SHA and inspect the full release diff before candidate approval. Documentation is eligible by path. Isolated pure code can be compatible when unreachable and persistence-neutral. F2.2–F2.7 introduce new state, catalog values, protected paths, or request and session contracts. Treat the combined release as a controlled application update. Add a deliberate persistence contract marker before the release PR targets `main`, and leave it in place after rollout. The marker protects against an incompatible cumulative diff crossing automation even if later changes touch only eligible paths. [Classifier and persistence marker](../development/deployment-automation.md#deployment-eligibility)
3. Prefer additive migrations and a repeatable seed refresh. Retain legacy fishing counter columns and existing fish rows during the initial transition. Leave character XP, HP, class, aptitudes, inventory, and unrelated activity dates intact. Initialize abundance and Journal lazily. Validate constraints, indexes, migration order, catalog mappings and startup checks on fresh and restored copies. Preserve sessions where compatible and discard or ignore only legacy fishing flash data by its explicit version or shape. Check both directions of save and session compatibility.
4. At F2.9, pause both live automation controls before the production merge under the established procedure. Require successful hosted `validate`, review the exact candidate against the actual active SHA, rehearse the migration and catalog refresh, and verify a paired off-server backup before activation. Test whether the prior release can start, load both databases, and safely play after V2 writes. Use code-only rollback only with a target that passes these checks. Otherwise use a separately rehearsed compatible rollback build or restore both pre-update databases with the old release. Restoring the pair discards progress since the snapshot and requires an explicit operator decision. Resume routine automation only after verifying the new active baseline and with maintainer authorization. [Controlled update](../development/deployment-updates.md) · [Recovery](../development/deployment-recovery.md)
