# V2 implementation roadmap

**Status.** Planned implementation sequence; V2 development authorized. Confirm technical dependencies as each milestone begins. The second solo alpha playthrough is complete and produced no new findings, according to the maintainer on December 7, 2026. The maintainer has requested that V2 development begin. This plan does not approve unresolved mechanics, a destructive save reset, or a release date.

## Purpose and ownership

Deliver the approved [character progression and itemization V2 direction](character-progression-and-itemization-v2.md) in small, independently verifiable changes. Character level guarantees fundamental power; class establishes combat identity; aptitudes specialize playstyle; equipment refines the build.

This document owns the implementation order, dependencies, milestone exit criteria, and V2 delivery status. The V2 design record owns design decisions and rationale; [open questions](open-questions.md) owns related unresolved ideas; the [gameplay roadmap](roadmap.md) owns broader priorities; [gameplay references](../gameplay/README.md) describe implemented behavior. Use [playtesting](playtesting.md) for verification methods and the [contributor workflow](../development/workflow.md) for development and PR checks.

## Milestone overview

| Milestone | Scope                                                            | Depends on                             | Status  |
| --------- | ---------------------------------------------------------------- | -------------------------------------- | ------- |
| V2.0      | Close playtest, establish baseline, reproduce mobile issue       | Maintainer authorization               | Ready   |
| V2.1      | Resolve foundational combat and progression contracts            | V2.0                                   | Planned |
| V2.2      | Implement natural progression, shared stats, and data transition | V2.1                                   | Planned |
| V2.3      | Establish class identity and earlier class selection             | V2.2                                   | Planned |
| V2.4      | Establish equipment foundation, accessory slot, and rarity       | V2.2; coordinate with V2.3             | Planned |
| V2.5      | Introduce a bounded set of approved aptitudes                    | V2.2; relevant activity and item hooks | Planned |
| V2.6      | Build a meaningful early-game equipment catalog                  | V2.3–V2.5 as applicable                | Planned |
| V2.7      | Reconcile and validate the complete V2 gameplay loop             | V2.2–V2.6                              | Planned |
| V2.8      | Verify release candidate and resume solo playtesting             | V2.7                                   | Planned |

These are milestones, not necessarily individual PRs. Split any milestone into smaller cohesive changes. V2.3 and V2.4 can overlap after their shared contracts are stable. Do not make a milestone depend on an unimplemented aptitude or speculative effect unless its scope requires it.

## V2.0 — Baseline and transition out of the freeze

- Record the maintainer's second playthrough outcome in the existing playtest journal. Do not invent session metrics or claim formal Floor 1 or deployment verification was completed.
- Update the current-phase language in the gameplay roadmap and freeze record to reflect the maintainer's decision to resume development. Preserve historical evidence.
- Inspect the current checkout, schema, migrations, catalog, calculations, routes, tests, scripts, and gameplay references. Record the baseline commit and existing check results.
- Reproduce the narrow-screen item-name issue from the first playthrough against the current implementation. If present, fix it in a small independent PR; if absent, record what was tested and leave unrelated UI alone.
- Identify every consumer of retired attributes, existing equipment modifiers, class eligibility, and current HP/max HP. Include Admin, profiles, shops, combat, expeditions, seeds, tests, and balance scripts.

**Exit criteria:** Playtest phase is recorded accurately; baseline checks and affected surfaces are known; the mobile issue is fixed or documented with reproduction limits. No new gameplay formula is required yet.

## V2.1 — Foundational mechanics and save-transition decisions

Resolve these contracts before replacing the production progression model. Keep proposed values separate from approved decisions.

- Natural base Attack Power and maximum HP as functions of level; common baseline across classes; existing XP curve retained provisionally unless evidence supports a change.
- Shared Attack Power, Defense, Speed, and critical-hit rules, including initiative, attack intervals, minimum damage, rounding, critical scaling, fight cap, and response opportunities.
- How base stats, equipment, class effects, and future aptitude bonuses combine. Define rounding, stacking, bounds, and invalid input handling where relevant.
- Current HP behavior when maximum HP changes, including level-up, equipment changes, healing, defeat, and class changes. Preserve intended activity-specific HP rules.
- Class unlock and reset contracts, including level 3 as the preferred test threshold and how existing classes and allocations are handled.
- Migration versus explicit maintainer-approved alpha reset: XP, level, classes, allocated and unspent points, current HP, gear, inventory, gold, active expeditions, catalog identifiers, and sessions. Specify backups, verification, and rollback implications. Do not reset or destroy existing data without approval.
- Inventory/equipment contracts needed by the core transition: direct stat modifiers, slot and eligibility rules, and treatment of obsolete catalog records.

Use exact calculations and small deterministic comparisons at representative levels (for example 1, 3, 5, 10, 20, 50, and 100 where useful). Compare offense and survival, ties, criticals, lethal openers, faster and slower builds, and class passive interactions. Use identical fixtures or seeds for before/after comparisons. Run larger simulations only to answer a concrete remaining question.

Record selected decisions in the V2 design record with rationale and evidence. Add an ADR only for consequential technical decisions that warrant one, rather than duplicating gameplay rationale. Record unresolved items as explicit dependencies or deferred questions.

**Exit criteria:** A documented, coherent initial combat model and an approved data-transition policy exist. Expected outcomes and boundaries are testable. No production migration or destructive operation occurs in this milestone.

## V2.2 — Natural progression and universal combat stats

- Implement shared stat derivation in a single authoritative server-side model, backed by deterministic unit tests. Introduce the new calculations before switching consumers where practical.
- Replace Strength, Agility, Intellect, and Fortitude and manual Speed allocation with the agreed model. Character level supplies base Attack Power and maximum HP; Speed remains a combat statistic.
- Update combat snapshots, Dominion training, Ruins encounters, healing, character views, profiles, Admin, equipment calculations, and all dependent services. Adapt existing enemy and equipment definitions so every retained activity is coherent under the new model.
- Implement the approved schema/catalog transition. Keep migration files checked in, test fresh and representative existing databases, and verify data invariants. If the approved path is an alpha reset, make its procedure explicit and separate from normal deployment.
- Remove or retire obsolete allocation forms, routes, terminology, calculations, and seed fixtures only after their replacements and transition path work. Do not introduce placeholder aptitude mechanics just to fill the old interface.
- Reconcile battle math with the approved rules and evaluate whether relevant independent audit findings need to be fixed in this change or tracked separately.

**Exit criteria:** Fresh and approved existing characters work under the same authoritative model. Leveling, equipment, healing, defeat/revival, combat and expedition persistence work; no reachable path depends on obsolete player attributes. Tests cover migration, stat derivation, combat boundaries and affected routes. The game remains playable at the milestone boundary.

## V2.3 — Class identity and earlier specialization

- Implement the agreed earlier Conclave gate (level 3 is the preferred first test), including direct-request validation and clear unlock feedback.
- Preserve Vanguard, Ranger, and Arcanist and their established passive identities: Iron Resolve, Precision, and Arcane Surge. Reevaluate their numeric values only under the new combat model and documented evidence.
- Confirm Unaligned characters are viable and class choice no longer changes the meaning of old offensive attributes.
- Update class selection/change rules and player-facing descriptions, combat narration, and profile presentation. Handle existing classes and any gear eligibility implications according to the approved transition policy.
- Coordinate weapon categories and class-exclusive item eligibility with V2.4. Avoid building separate damage types or ability trees without a concrete need.

**Exit criteria:** A new character can learn combat, unlock class selection at the agreed milestone, choose each class, and see its identity reflected in combat. Class changes cannot bypass gear or progression constraints. Controlled tests cover passive effects, eligibility and affected routes.

## V2.4 — Equipment foundation and rarity

- Support handcrafted fixed direct modifiers on equipment. Keep catalog identities stable and avoid randomized affixes or per-copy item instances without a demonstrated requirement.
- Implement one weapon, one armor, and one accessory slot. Define equip, unequip, replacement, sale protection, inventory ownership, eligibility and stat recalculation server-side.
- Support universal, class-synergistic, and class-exclusive equipment as defined by the approved rules. Add weapon categories only as needed for identity and current mechanics.
- Resolve the rarity taxonomy and whether Unique is a separate classification. Keep rarity independent of item power and tier. Add visible text and accessible color treatment consistently across merchants, inventory, equipment and loot reports; verify narrow layouts and forced colors.
- Use a few representative items to prove each supported behavior. Keep fixed modifiers simple; implement a shared effect mechanism only when a selected concrete item needs it.

**Exit criteria:** The three slots and representative items work end to end; eligibility, transactions, equipped-item protection, stat changes, and rarity presentation have tests. Existing shop and loot flows still work, and the mobile UI is usable.

## V2.5 — Aptitudes

- Decide which initial candidates to ship: Luck, Dexterity, Endurance, and Mastery are candidates, not final requirements. Resolve terminology, earning/unlock rules, allocation costs, caps, reset policy, and effects before implementation.
- Select only effects with working gameplay hooks and meaningful opportunity costs. Defer candidates whose supporting systems do not yet exist; do not expose inert player choices.
- Compare combat benefits, recovery, loot and income, and potential multiplicative stacking with equipment. Test whether activity-by-activity resets or a single investment dominate meaningful alternatives.
- Implement authoritative point accounting and validation, persistent allocations, previews, reset behavior, and relevant activity/combat integrations. Coordinate shared modifier rules with equipment.

**Exit criteria:** Players can choose between implemented, understandable specializations with real benefits. Earning, spending, resetting, caps, invalid requests, and effect interactions are covered by tests. The design record distinguishes implemented aptitudes from deferred candidates.

## V2.6 — Early equipment catalog and acquisition

- Define provisional equipment budgets and price/reward relationships for the content players can actually reach, especially levels 1–10. Preserve or deliberately transition later placeholder catalog entries; do not attempt to balance every level through 100 before playable content exists.
- Add dependable merchant upgrades, a small set of class-identity weapons, useful accessories, and desirable alternatives acquired through play. Give items clear tradeoffs rather than making every rarity tier a strict numerical upgrade.
- Retain the favored Gravewhisper concept for future implementation when its acquisition level and effect have a suitable context. It is not required for the early V2 catalog.
- Revisit Floor 1 loot and merchant stock under the new stat budgets. Verify price, purchase, equip, sell, drop and recovery loops. Avoid unrelated crafting, salvage, enchantment, or procedural item systems.

**Exit criteria:** Early characters have reasons to save, spend, change gear and choose acquisition paths. Representative equipment makes observable differences without producing trivial or impossible encounters. Catalog data and player-facing item text match the implemented mechanics.

## V2.7 — Integrated gameplay and balance verification

- Run fresh-character sessions through the early class and gear milestones, including the original level 1–10 path. Exercise each class with focused alternate fixtures or sessions as appropriate.
- Compare Dominion training, Driftwater fishing, Floor 1 expeditions, healing costs and equipment acquisition. Evaluate time, risk, supplies, gold, XP, upgrades, meaningful choices and player experience. Do not infer reward rates per minute from isolated payout calculations.
- Make bounded compatibility or balance adjustments needed for the V2 core. Record larger fishing expansion, Floor 2, and new economic investments in their existing roadmap milestones rather than silently expanding V2 scope.
- Verify all affected persistence, permissions, stale forms, duplicate submissions, battle and expedition outcomes, catalog refreshes, and narrow-screen/accessibility flows. Rerun focused deterministic comparisons for any changed combat formula.
- Review all gameplay and development references, open decisions, tests and historical audit labels. Record what actually shipped and any known limitations.

**Exit criteria:** The integrated early-game loop is playable and coherent; material defects are resolved or explicitly accepted; remaining balancing and content questions are documented. The maintainer agrees the candidate is worth a new solo playtest. Do not claim every level or future PvP matchup is balanced.

## V2.8 — Candidate release and solo playtest

- Follow the [release guide](../development/releases.md) and [manual deployment/update guide](../development/deployment-updates.md). Verify the exact candidate SHA, CI, compiled application, backup and data-transition procedure, rollback compatibility, and persistent game data.
- Keep the current private deployment architecture and deployment automation deferral unless the maintainer changes that scope. Do not deploy automatically merely because implementation is complete.
- Begin a new gameplay freeze only when the maintainer selects a candidate for testing. Run the updated early-game playtest, record outcomes, and compare with the prior alpha findings.
- Keep outstanding deployment gates and the dedicated first-time Floor 1 verification separate. Record evidence against the actual candidate; do not mark these complete based on a casual playthrough.

**Exit criteria:** The maintainer-approved candidate passes applicable release checks, and the new playtest has an evidence-based follow-up plan. No external launch or beta date is implied.

## Broader gameplay work after the core V2 candidate

The existing gameplay roadmap remains authoritative. After V2 foundations stabilize, revisit the planned fishing expansion (2a), including removal of the alpha cast allowance, catch XP, and meaningful fishing choices; deeper Ruins progression beginning with Floor 2 (20a); and meaningful economic investments. These can be follow-on milestones or separately approved overlapping work when they need stable V2 contracts. Reassess relative activity rewards after players have meaningful purchases and harder content. Registry integration and asynchronous Dominion PvP (11) follow solo progression work and playtesting; rankings, more elaborate safeguards, further floors, crafting, and advanced effects remain separately scoped or exploratory.

## Working agreement for each milestone

1. Inspect current code and the owning documents; identify dependencies and unresolved decisions.
2. Agree on the smallest coherent scope, acceptance criteria, and any new gameplay contracts. Do not promote illustrative values to requirements without review.
3. Use the repository's branch/PR workflow; keep changes focused. Prefer pure calculation tests, route and persistence tests, and targeted browser/manual checks over speculative large simulations.
4. Run the applicable checks, including `yarn check` before committing and `yarn test:a11y` for player-facing UI changes. Follow repository build and stylesheet rules. Validate schema/catalog work using disposable databases.
5. Update the owning documentation to match implemented behavior, record rationale and deferred questions, and update this milestone's status. Report checks, limitations, affected files, and suggested commit subject.
6. Review the result and merge only after the required CI checks pass. Start the next dependent milestone once its prerequisites are satisfied.

A milestone is complete when its acceptance criteria are met, the relevant checks pass, and its documentation reflects the actual implementation. Use explicit statuses for blocked or partially delivered work. Do not batch the entire V2 redesign into one agent task or one PR.
