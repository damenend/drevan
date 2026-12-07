# V2 implementation roadmap

**Current phase.** The maintainer concluded the gameplay freeze on December 7, 2026, after reporting that the second solo alpha playthrough was complete with no additional findings. V2 development is authorized. See the [playtest record](playtesting.md#second-solo-alpha-playthrough).

## Ownership and milestone status

This roadmap owns V2 execution order, dependencies, milestone status, and completion criteria. The [V2 design record](character-progression-and-itemization-v2.md) owns approved direction, proposed mechanics, and design rationale. Use [open questions](open-questions.md) for related unresolved choices, the [gameplay roadmap](roadmap.md) for broader priorities and deployment gates, and the [gameplay references](../gameplay/README.md) for implemented rules.

**Ready** means work can start. **Planned** means a prerequisite is outstanding. **In progress** means work has started, including partial delivery. **Blocked** identifies an unresolved prerequisite that prevents further work. **Complete** means the completion criteria are met and the required evidence is recorded. Milestone order governs what can be completed. Preparatory work can overlap when it relies on stable contracts.

| Milestone                                                | Scope                                       | Prerequisites                                      | Status                                                                         |
| -------------------------------------------------------- | ------------------------------------------- | -------------------------------------------------- | ------------------------------------------------------------------------------ |
| [V2.0](#v20-baseline-and-freeze-closeout)                | Baseline and freeze closeout                | Maintainer authorization received                  | In progress. Freeze closed. Mobile reproduction and consumer inventory remain. |
| [V2.1](#v21-combat-progression-and-save-contracts)       | Combat, progression, and save contracts     | V2.0                                               | Planned                                                                        |
| [V2.2](#v22-natural-progression-and-shared-combat-stats) | Natural progression and shared combat stats | V2.1                                               | Planned                                                                        |
| [V2.3](#v23-class-identity-and-earlier-selection)        | Class identity and earlier selection        | V2.2                                               | Planned                                                                        |
| [V2.4](#v24-equipment-foundation-and-rarity)             | Equipment foundation and rarity             | V2.3                                               | Planned                                                                        |
| [V2.5](#v25-aptitudes)                                   | First set of aptitudes                      | V2.4 and working hooks for the selected effects    | Planned                                                                        |
| [V2.6](#v26-early-equipment-catalog-and-acquisition)     | Early equipment catalog and acquisition     | V2.4. Also V2.5 if catalog items modify aptitudes. | Planned                                                                        |
| [V2.7](#v27-integrated-gameplay-verification)            | Integrated gameplay verification            | V2.5 and V2.6                                      | Planned                                                                        |
| [V2.8](#v28-candidate-release-and-solo-playtest)         | Candidate release and solo playtest         | V2.7 and maintainer candidate selection            | Planned                                                                        |

## V2.0. Baseline and freeze closeout

The planning review used pre-V2 checkout `b90f07f33b622d95839e3aa9a8471531fff7d00c`. On December 7, 2026, `yarn check` passed with the planning edits on Node 26.13.1 (111 tests). The [playtest record](playtesting.md#second-solo-alpha-playthrough) holds the maintainer’s separate report.

- Record any gaps in the baseline checks and complete the inventory of affected consumers across auth, signup, stat and combat services, The Quarters, Conclave, Admin, Registry profiles, inventory and shops, Sanctum, Dominion, The Ruins, seeds, migrations, tests, and balance scripts.
- Try to reproduce the first playthrough's [mobile item-table observation](playtesting.md#first-alpha-playtest-findings) in the current stacked layout, including how item names wrap in the inventory and shop. Record the page, device or viewport, orientation, and observed behavior. Track a reproducible defect for a focused fix, or record the limits of the attempt if it does not recur. A separate fix can proceed alongside V2.1.

**Done when.** The freeze closeout, baseline SHA and check results, affected consumers, and mobile reproduction outcome are recorded. Any reproducible defect has a tracked disposition for integrated verification.

## V2.1. Combat, progression, and save contracts

- Agree on natural Attack Power and maximum HP by level, the initial XP policy, and common rules for Defense, Speed, critical hits, initiative, attack intervals, rounding, minimum damage, and capped fights. Define how base stats, existing gear bonuses, and retained class passives combine, including bounds and invalid inputs. Use controlled rolls and matched fixtures to compare starting and early milestone builds, boundaries, lethal openers, and representative later builds. Review the [combat audit findings](../audits/2026-12-05-character-and-combat-mathematics.md#address-now) that touch these contracts and record which the replacement addresses.
- Decide when current HP changes as maximum HP changes. Specify the ordering when XP from a fight or a Ruins completion bonus crosses a level, along with equip and unequip, healing, revival, and defeat behavior. Test what a player sees immediately after the action and on the next request.
- Approve how saves transition. Cover lifetime XP and derived level, classes, old base and allocated stats and unspent points, current HP, gear, inventory, gold, active expedition state, saved summaries, and sessions. Decide whether an expedition resumes or must be resolved before upgrading. Define the treatment of retired allocations before removing their storage. If credits carry forward into a later aptitude system, define what must be retained now and settle the award rules before V2.5. An alpha reset requires separate maintainer approval before any destructive operation.
- Specify the compatibility rules for existing weapons and armor under shared stats. Account for item IDs referenced by inventory and equipped slots and names used by seeded stock and Ruins loot. Decide upgrade order, backup and restore checks, and which release can run against the upgraded save. See [database development](../development/database.md#review-existing-player-data).

**Done when.** The design record captures the approved core rules, expected outcomes for representative cases, and the save-transition policy. Pending class, equipment, and aptitude decisions stay with the milestone that needs them. V2.2 owns execution of the save transition on disposable data.

## V2.2. Natural progression and shared combat stats

- Make one server-side model authoritative for derived stats. Update the consumers identified in V2.0, including database-backed HP calculations, player snapshots, training and Ruins opponents, and character displays. Keep the existing class gate and weapon and armor slots playable while their replacements are prepared.
- Switch XP awards, persistent HP, healing, and encounter reports to the agreed contracts. Cover a level gained in Dominion, a level gained during a Ruins encounter, and a level gained from a floor completion bonus. Keep result, reward, and state updates consistent if a request fails or is repeated.
- Implement the approved schema and catalog transition. Run checked-in migrations and catalog refreshes on fresh and representative existing disposable saves, including an active expedition and an older summary. Verify equipment ownership, loot lookups, character and session continuity under the approved policy, and repeatable catalog refreshes. Keep any approved reset procedure separate from normal deployment.
- Retire obsolete allocation UI, forms, client code, routes, and data access once the transition works. Update the expedition guard and in-expedition actions together so removed allocation paths cannot remain active. Update live balance scripts or label them historical with their original assumptions.

**Done when.** Fresh characters and representative transitioned saves can complete the normal account, leveling, combat, gear, healing, and expedition flows. Tests cover derived stats, combat boundaries, data transition, persistence, and affected requests. Reachable gameplay uses the new model throughout.

## V2.3. Class identity and earlier selection

- Confirm the earlier Conclave gate and class-change policy before implementing them. Level 3 remains the preferred first test. Apply the gate to direct requests, preserve existing classes according to the transition policy, and check that Unaligned characters remain viable.
- Keep the three passive identities and use controlled encounters under the new combat model to evaluate their provisional values. Update class selection, profiles, and battle descriptions to reflect how class identity works.
- Establish the class-change path that V2.4 will use to revalidate gear when class eligibility is introduced.

**Done when.** A fresh character sees the unlock, can choose any of the three classes at the agreed level, and can see its passive in combat. Tests cover the gate, changes, and passive outcomes. Later gear restrictions have an identified enforcement point in the class-change transaction.

## V2.4. Equipment foundation and rarity

- Support handcrafted direct modifiers and one weapon, armor, and accessory slot. Prove the rules with a few representative pieces. Keep equipped copies protected in both ordinary and bulk sales.
- Apply ownership, slot and eligibility checks to equip and replacement. Enforce the approved behavior for gear that becomes ineligible after a class change or catalog refresh. Apply slot and HP changes together when a piece changes maximum HP.
- Resolve rarity labels and the role of Unique before applying visible text and accessible colors across relevant equipment, merchants, inventory, and loot views. Check narrow layouts and forced colors. Add weapon categories or reusable effect handling when a selected item needs them.

**Done when.** Tests cover all three slots, class eligibility and class changes, modifiers, HP changes, ownership, sale protection, and catalog refresh. Representative equipment can be purchased or looted and used through the normal flows. Rarity remains readable in the tested layouts.

## V2.5. Aptitudes

- Approve a bounded initial set with distinct benefits, working activity hooks, and meaningful point costs. Use representative gear from V2.4 to prove any equipment interaction needed at this stage. The candidates in the design record remain open until selected. Settle terminology, earning, caps, resets, and any carried-forward credits before exposing the system.
- Compare the effects at similar investment levels and check stacking with equipment and class effects. Include the costs and benefits of switching builds between activities. Defer effects whose underlying activity or item support is absent.
- Implement persistent earning, spending, previews, and approved reset behavior. Decide explicitly whether points can be spent during expeditions and apply that rule in both the UI and the guarded routes.

**Done when.** Players can choose between understandable specializations whose effects are observable. Tests cover earning, spending, caps, resets, stale or duplicate submissions, effect interactions, and the expedition policy. Implemented aptitude rules appear in the gameplay references.

## V2.6. Early equipment catalog and acquisition

- Set provisional modifier budgets, prices, and reward relationships for reachable play, especially levels 1–10. Give merchants dependable upgrades and offer alternatives through play, including class-identity weapons and useful accessories. A catalog with direct modifiers can progress alongside V2.5.
- Refresh Floor 1 drops and merchant stock together with their acquisition checks. Preserve or explicitly transition later placeholder items and existing copies. Keep Gravewhisper in the [design record](character-progression-and-itemization-v2.md#gravewhisper) for a suitable acquisition and effect context.

**Done when.** Players can earn, buy, equip, and sell the intended items at the expected stages. Representative gear produces useful build choices and observable differences in early encounters. Prices, descriptions, loot references, and upgrade and refresh checks agree with the live catalog.

## V2.7. Integrated gameplay verification

- Play a fresh character through the early class and equipment milestones and the level 1–10 path. Use focused alternate sessions or fixtures for other classes. Compare training, fishing, Floor 1, recovery, and acquisition using the [activity reward comparison method](playtesting.md#activity-reward-comparisons).
- Verify persistence, permissions, stale and repeated requests, catalog updates, and browser and accessibility flows. Revisit the mobile finding tracked in V2.0. Retest combat rules with the matched fixtures when formulas change.
- Make bounded fixes needed for the integrated loop. Track larger activity and content work in the [gameplay roadmap](roadmap.md#development-sequence). Update the owning gameplay documentation and keep prior audit evidence tied to its revision.

**Done when.** Results cover early progression, classes, gear, aptitudes, recovery, and the current activities together. Material defects are resolved or accepted by the maintainer with their impact recorded. The maintainer agrees the build is ready for candidate selection.

## V2.8. Candidate release and solo playtest

- Select a candidate with the maintainer and follow the [release checklist](../development/releases.md), [deployment gates](roadmap.md#alpha-deployment-gates), and [update and rollback procedure](../development/deployment-updates.md). Verify the exact SHA, CI, compiled runtime, backup and restore compatibility, and persistent game and session data. Obtain approval before deploying or applying a destructive transition.
- Start a new [freeze](playtesting.md#code-freeze) when the maintainer selects a candidate for solo testing. Begin the extended private playtest after the applicable gates are satisfied. Record the candidate and observations, and compare them with the earlier alpha evidence. Keep the dedicated [Floor 1 assessment](roadmap.md#6b-verify-floor-1-exploration-and-reduced-markers-medium) in its own verification record.

**Done when.** The approved candidate has documented release and applicable deployment evidence, the solo playtest outcome is recorded, and the maintainer has reviewed the follow-up and freeze decision. Private solo verification leaves public release and external testing to their existing planning process.

## Working through milestones

Use the [contributor workflow](../development/workflow.md) for focused branches and PRs, required checks, and CI. Use the [playtesting guide](playtesting.md) to choose evidence and the [documentation ownership map](../README.md#information-ownership) to record decisions and implemented rules. Update this roadmap with progress, blockers, and completion evidence as the work lands.
