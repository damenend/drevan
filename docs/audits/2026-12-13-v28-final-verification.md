# V2.8 final automated verification and balance audit

**Date.** December 13, 2026 (Central time). This audit was prepared for maintainer review during the V2.8 gameplay freeze. The [final maintainer disposition](#final-maintainer-disposition) records the subsequent closeout.

## Executive summary

All 90 signed-in characters reached level 10, including 20 per class. The controlled comparisons show that all three classes can handle current early-game encounters with attainable equipment. The Ruins-focused Vanguard finished with a median 6,149 gold, compared with 3,892–4,244 across the three conventional class cohorts. Activity choice and recurring recovery costs explain much of the gap. Dummy 3 retains the previously accepted advantage per simulated attack.

The audit found no P0 or P1 gameplay finding. It records three P2 improvements and two P3 limitations. Local and hosted release validation passed for the gameplay baseline. The [Gate 4 rehearsal](2026-12-13-alpha-manual-update.md) subsequently verified the running private release identity. The maintainer subsequently accepted the completion recommendation.

## Verification baseline

| Evidence                                | Identity or result                                                                                                                                                                                                   |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Local gameplay and release verification | `f5380006f2d86d8bd5bb31f0b9e82b96e0fb2b1c`, clean `main` at the start of the audit                                                                                                                                   |
| Approved candidate                      | `0.1.0-alpha.2` at `5d045f62d41d8f095890c1c7bc5306bcb680cd7e`                                                                                                                                                        |
| Last recorded private activation        | Gate 4 independently verified the original approved candidate and the final active SHA, `d12c114bf0b5ee57ee95c3b4f85974b156d21f1c`. [Rehearsal record](2026-12-13-alpha-manual-update.md)                            |
| Hosted CI                               | The candidate and audited HEAD passed `validate`. HEAD's overall run failed because the Droplet-side switch declined the deployment request after the runner joined the tailnet. The log does not record activation. |
| Runtime and tools                       | macOS arm64, Node 26.13.1, Yarn 4.18.1, Chromium 159.0.8154.6, axe-core 4.14.1                                                                                                                                       |
| Database                                | Migration 0022, `0022_aptitude_allocations`. Fresh disposable game files and isolated sessions for runs.                                                                                                             |
| Catalog                                 | SHA-256 of the name-sorted seeded catalog with generated numeric IDs removed, recorded as `fingerprint` in the [evidence JSON](2026-12-13-v28-evidence.json).                                                        |

There is no candidate-to-HEAD difference in `src/`, `drizzle/`, player assets, manifest or lockfile. The commits add closeout documentation, deployment tooling, the CI deployment job and its tests. The approved candidate's upgrade and rollback results therefore apply to the same migration and gameplay persistence contracts. The automation's service lifecycle is a separate operational contract. [Candidate CI](https://github.com/damenend/drevan/actions/runs/48208970630) · [Audited HEAD CI](https://github.com/damenend/drevan/actions/runs/48582875173) · [Private rollout](2026-12-08-v28-upgrade-rollback-rehearsal.md#private-droplet-rollout)

## Methodology and simulation assumptions

- Combat snapshots use real seeded items, owned equipment rows, the production loadout and aptitude calculations, and the production simulator including live timing ties. Shared loadouts hold gear constant across classes. Specialized loadouts hold the armor and band constant and use the three equal-price 55-gold class weapons. Reported budgets are total purchase prices before resale.
- Snapshots with a purchased loadout are legal and their prices can be compared with the cash recorded in the journeys. Bare, synthetic high-stat builds, independent 100-gold expedition budgets and fully stocked cohorts are diagnostics. Integrated runs supply the viability evidence because they earn and spend their own gold.
- Matchup random streams restart at seed 28,000. Primary matchups use 10,000 bouts, and the larger matrix screens at 500. The raw result gives Wilson 95% intervals for the win proportion, the first observed loss seed, and distributions of damage, attacks, elapsed combat intervals and remaining HP. A 10,000-of-10,000 result has an approximate Wilson lower bound of 99.962%. Each passive is counted when its mechanical effect appears in the log. Different classes may use different numbers of random draws within a bout.
- The Dominion reproduction uses seeds 1–10,000. The Ruins cohorts use 100 seeds beginning at 28,000, production database actions and a sweep of adjacent visible coordinates. Each starts with fresh daily allowances. Integrated runs share seed sets across strategies starting at 38,000. They use real signups and authenticated forms, with SQL reads for observation. The fixed grid sweep is a policy choice and does not read undiscovered enemy or cache positions.
- Combat costs approximate restoration to full HP with Lesser Potions or Sanctum, including revival when needed. Ruins cash excludes the price of stock already on hand. Replacement net subtracts the purchase price of consumed stock that drops did not replace. Potential sale value stays separate from realized cash. Automated requests and combat intervals provide different denominators from human time.

## Automated regression results

| Command                                                                                 | Verification                                                                                                               |
| --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `yarn install --immutable`                                                              | Pass with the pinned lockfile                                                                                              |
| `yarn build` and CI's build-identity assertion                                          | Pass on clean baseline. Compiled identity matched `0.1.0-alpha.2` and the full verified SHA.                               |
| `yarn check`                                                                            | Baseline 149 tests, 148 passed, 0 failed, 1 skipped. Final audit suite 150 tests, 149 passed, 0 failed, 1 Linux-only skip. |
| `DREVAN_TEST_COMPILED=1 yarn node --import tsx --test tests/production-runtime.test.ts` | 3 passed, 0 failed, 0 skipped                                                                                              |
| `yarn test:a11y`                                                                        | 87 scans and interactions passed                                                                                           |
| GitHub-hosted `validate`                                                                | Passed on the candidate and audited HEAD, including Linux, Chromium and compiled startup                                   |

The baseline's skipped test exercises the installed Linux `flock` behavior. The hosted Linux `validate` run covers it. The first default-sandbox attempt failed to bind loopback. The identical suites passed with loopback access. The added regression submits two concurrent sales against the same owned stack and verifies exactly one spare copy is paid out while the equipped copy remains.

| Contract                   | Primary automated evidence                                                                                                                                                                                                                  |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Accounts, sessions, access | Route suite covers transactional signup, login/session replacement, origins and Admin behavior. Compiled suite covers persistent sessions, accounts, restart, isolated accounts, and production Admin denial.                               |
| Progression and combat     | Progression, battle, aptitude effect and route suites cover XP carryover, max level, integer boundaries, initiative, ties, mitigation, critical cutoffs, passive ordering, the 1,000-attack safeguard, and HP preservation.                 |
| Gear and trade             | Route and item suites cover ownership, all slots, requirements, switch reconciliation, protected copies, prices, sale replay, insufficient funds, simultaneous purchases, simultaneous sales, and rollback on failed writes.                |
| Activities and recovery    | Route and domain suites cover all current combat and fishing actions, daily cutoffs and concurrent final casts, Ruins movement and rewards, persistence, stale actions, defeat, clear, Recall and recovery. Bounties remain a roadmap item. |

[Testing guide](../development/testing.md) · [Route suite](../../tests/game-routes.test.ts) · [Production runtime suite](../../tests/production-runtime.test.ts)

## Character progression

| Level | Lifetime XP | XP to next | Natural AP / HP | Points | New availability                     |
| ----: | ----------: | ---------: | --------------: | -----: | ------------------------------------ |
|     1 |           0 |         60 |         10 / 25 |      0 | Sword and Armor +1, Band             |
|     2 |          60 |        150 |         11 / 28 |      1 | Aptitudes, +2 pair, Salvager Charm   |
|     3 |         210 |        270 |         12 / 31 |      2 | Conclave, class weapons, Warden Seal |
|     4 |         480 |        420 |         13 / 34 |      3 | +3 pair                              |
|     5 |         900 |        600 |         14 / 37 |      4 | —                                    |
|     6 |       1,500 |        810 |         15 / 40 |      5 | +4 pair                              |
|     7 |       2,310 |      1,050 |         16 / 43 |      6 | —                                    |
|     8 |       3,360 |      1,320 |         17 / 46 |      7 | +5 pair                              |
|     9 |       4,680 |      1,620 |         18 / 49 |      8 | —                                    |
|    10 |       6,300 |      1,950 |         19 / 52 |      9 | +6 pair                              |
|    15 |      19,950 |      4,050 |         24 / 67 |     14 | —                                    |
|    20 |      45,600 |      6,900 |         29 / 82 |     19 | +7 pair                              |
|    25 |      87,000 |     10,500 |         34 / 97 |     24 | —                                    |
|    50 |     661,500 |     39,750 |        59 / 172 |     49 | +10 pair                             |
|    75 |   2,192,250 |     87,750 |        84 / 247 |     74 | —                                    |
|   100 |   5,148,000 |          — |       109 / 322 |     99 | +15 pair, level cap                  |

Natural Speed is 5 and natural Defense is 0 at every checkpoint. Level 1 starts with 125 gold, three Lesser Potions and a Revival Potion. The Emporium's +1 pair costs 40 gold and a Band raises the starting package to 75 gold. Class-specific snapshots at level 3 cost 120 gold for weapon, armor and Band from scratch. In the journeys, gear purchases use earnings and keep a 25-gold reserve. No level stalled among the sampled strategies. More XP is needed at each step, while upgrade opportunities arrive in tiers. At level 10 ordinary training payouts still support progress, with more bouts required as thresholds grow.

The threshold test evaluates all 100 levels, including the previous XP value and maximum safe integer. The natural stat increments are +1 Attack Power and +3 maximum HP. Level growth and gear can improve potential survivability without restoring current HP. The rank cap is 40 per aptitude, so the level-100 budget of 99 points remains spendable across all three tracks. Extended thresholds and gear slots stay structurally valid beyond the level range exercised through ordinary play.

## Combat engine correctness

The battle tests cover attack ordering, Speed above 5, ties, critical thresholds and multipliers, post-Defense Iron Resolve, Arcane Surge ordering, minimum damage, terminal outcomes and bounded attack counts. Training and expedition routes exercise the same combat and reward services. Real persistent XP and gold deltas reconciled with reported rewards in the audited journeys and expeditions. Extended progression validates each XP threshold from both sides, including exact cap and maximum safe lifetime XP.

The current-equipment matrix ran **8,274,000 bouts** across **5,452 matchups** and observed 0 draws. Primary rows use matched 10,000-seed sets. The synthetic high-HP, one-damage regression reaches the 1,000-attack limit and awards no gold. The sampled bout records supply per-bout XP, gross and estimated net gold, measured HP distributions and first loss seeds. For a concrete loss replay, use seed 28023 with the level-3 shared Unaligned build against the Warden at half HP. That comparison won 95.42% of 10,000 bouts.

## Class balance

These are equal-level, unspent-point Warden matchups with 10,000 bouts per row. The marketplace stock is common to all three classes at the matching tier and each class weapon costs 55 gold. Half-HP starts use half the build's own maximum, so the staff supplies a larger starting buffer. The raw data also includes equal gear and the two starting-HP states at every supported class-selection level through 10.

| Level | Class and weapon         | Start HP | Win rate | Mean HP lost | Critical hits / player attacks | Fights with passive |
| ----: | ------------------------ | -------- | -------: | -----------: | -----------------------------: | ------------------: |
|     3 | Unaligned, Sword +2      | Half     |   95.42% |        12.08 |                          5.14% |               0.00% |
|     3 | Vanguard, Sword +2       | Half     |   96.24% |        12.00 |                          5.14% |               8.47% |
|     3 | Vanguard, Bulwark Hammer | Half     |   98.66% |        11.89 |                          5.14% |               5.02% |
|     3 | Ranger, Sword +2         | Half     |   96.11% |        11.83 |                         10.26% |              15.80% |
|     3 | Ranger, Patrol Longbow   | Half     |   98.56% |        10.95 |                         10.26% |              15.01% |
|     3 | Arcanist, Sword +2       | Half     |   96.66% |        11.83 |                          4.90% |              29.32% |
|     3 | Arcanist, Resonant Staff | Half     |   97.84% |        13.72 |                          4.92% |              33.18% |
|     5 | Unaligned, Sword +3      | Half     |   99.99% |        10.23 |                          5.04% |               0.00% |
|     5 | Vanguard, Sword +3       | Half     |  100.00% |        10.16 |                          5.04% |               7.32% |
|     5 | Vanguard, Bulwark Hammer | Half     |  100.00% |        10.27 |                          5.14% |               4.31% |
|     5 | Ranger, Sword +3         | Half     |   99.99% |        10.02 |                         10.17% |              13.90% |
|     5 | Ranger, Patrol Longbow   | Half     |   99.99% |        10.02 |                         10.17% |              13.90% |
|     5 | Arcanist, Sword +3       | Half     |   99.99% |         9.99 |                          4.97% |              26.02% |
|     5 | Arcanist, Resonant Staff | Half     |   99.95% |        11.82 |                          4.88% |              29.58% |
|    10 | Unaligned, Sword +6      | Half     |  100.00% |         6.85 |                          4.95% |               0.00% |
|    10 | Vanguard, Sword +6       | Half     |  100.00% |         6.80 |                          4.95% |               5.14% |
|    10 | Vanguard, Bulwark Hammer | Half     |  100.00% |         7.91 |                          5.06% |               3.35% |
|    10 | Ranger, Sword +6         | Half     |  100.00% |         6.73 |                         10.15% |              10.31% |
|    10 | Ranger, Patrol Longbow   | Half     |  100.00% |         7.47 |                         10.15% |              11.36% |
|    10 | Arcanist, Sword +6       | Half     |  100.00% |         6.76 |                          4.99% |              20.08% |
|    10 | Arcanist, Resonant Staff | Half     |  100.00% |         8.44 |                          4.92% |              24.04% |

At level 3, all class-weapon cohorts at full HP won 100.00%, 100.00%, 100.00% respectively. Vanguard's logged mitigation depends on post-Defense rounding, and Hammer Defense can exchange killing speed for lower damage per hit. Ranger's passive adds critical probability and the Longbow improves damage at early tiers. The Arcanist's Surge is a separate roll from critical hits and the Staff raises HP. The level-10 Sword can outperform some class weapons strictly on offense. The equipment trade-offs and the signed-in routes give all three classes a viable early path, even where a constrained matchup favors one.

## Aptitude balance

| Rank | Non-Ranger crit chance | Koi chance per cast | Observed Warden Aether | Lesser Potion capacity |
| ---: | ---------------------: | ------------------: | ---------------------: | ---------------------: |
|    0 |                  5.00% |               4.00% |                  3.04% |                  10 HP |
|    1 |                  7.00% |               4.50% |                  3.48% |                  11 HP |
|    2 |                  8.43% |               4.86% |                  3.72% |                  11 HP |
|    4 |                 10.33% |               5.33% |                  4.13% |                  12 HP |
|    9 |                 12.71% |               5.93% |                  4.50% |                  12 HP |

Matched level-3 Ranger Warden bouts from half HP changed from 96.11% wins with points unspent to 96.48% with two Dexterity ranks. Critical frequency changed from 10.26% to 13.84%. The raw matrix includes balanced and Dexterity/Endurance hybrids for the same budgets. Luck changes eligible reward probabilities and preserves each drop's quantity distribution. For example, expected Warden Aether increases from 3.00% to 4.45% at rank 9. Even at rank 9 both rare yields and sale-value gains remain modest relative to expedition awards.

Lesser Potion capacity is 11 at ranks 1–3 and 12 at ranks 4–12. A character missing less HP restores only what is missing. Sanctum and revival use the same cost and health rules at every rank. The simulation's capacity and net measures demonstrate the benefit when the HP loss crosses those thresholds. Potions already on hand, low-defeat training, and a short floor make the savings less noticeable. Free resets permit switching into Luck for fishing and back into combat aptitudes outside expeditions. There is no change cost to offset the small expected sale gain, while the review and confirmation involve extra actions.

## Equipment and itemization

The full seeded equipment list is in the evidence. Swords and armor use level gates 1, 2, 4, 6, 8, 10, and then 20 through 100 by tens. Class weapons unlock at level 3. Wayfarer Band is sold by the Emporium, Salvager Charm is Ruins loot, and Warden Seal is Vanguard-gated Ruins loot. The seed and routes preserve item IDs and ownership across a refresh, cap HP on accessory removal, enforce eligibility on equip and protect the equipped copy during buyback. Floor 1 drops overlap with purchasable gear in the early tiers. Route fixtures cover loot references and catalog refresh. [Economy and equipment](../gameplay/economy.md) · [Catalog seed](../../src/db/seed.ts)

There are 36 seeded equipment pieces. The early items use direct Attack Power, Defense or HP; the catalog has no Speed or aptitude modifier equipment. Current integration tests exercise temporary aptitude modifiers using synthetic gear. Buying Sword +6 at level 10 costs 150 gold, while retaining an owned Hammer costs zero. In the dedicated matched Dominion rerun against Dummy 13, the level-10 Dexterity Vanguard wins 72.67% with Hammer versus 94.17% with Sword +6, averaging 13.79 versus 10.91 attacks. Both won every sampled Dummy 10 bout. Hammer still completed every signed-in Vanguard and Explorer journey. Patrol Longbow and Sword +3 share +3 Attack Power, while the Sword has a later gate and universal eligibility. That overlap limits the value of switching through every merchant tier.

## Dominion

The current reproduction completed 694 matchups at 10,000 bouts each, with all 100 opponents scanned for six universal builds. XP and gross gold have identical rankings because winning awards equal amounts. This table compares full-HP snapshots. The evidence also records the safest measured opponent by damage, and the best potion-recovery net and Sanctum net for every measured build.

| Level | Highest dummy with ≥99% wins | Best XP / bout | Best Sanctum net / bout | Best XP / attack |
| ----: | ---------------------------: | -------------- | ----------------------- | ---------------- |
|     1 |                            5 | D6, 58.96      | D6, 37.21               | D3, 6.55         |
|     2 |                            6 | D6, 59.99      | D6, 41.19               | D3, 7.95         |
|     3 |                            6 | D7, 66.37      | D6, 41.80               | D3, 8.38         |
|     5 |                            8 | D9, 81.91      | D7, 51.58               | D3, 9.94         |
|     8 |                           10 | D10, 99.84     | D10, 66.44              | D3, 11.75        |
|    10 |                           11 | D11, 109.74    | D11, 76.13              | D3, 13.44        |

Dummy 1 was the lowest-damage opponent for full-HP universal builds. Dummy 3 also led Sanctum net per attack at every universal checkpoint. Faster attack sequences and the first opponent Defense and Speed breakpoints explain the result. Harder opponents can pay more per submission. The Trainer policy finished in 79 bouts, compared with 93 for each conventional class, and paid more at Sanctum than the conventional class medians. This is a manageable incentive toward repetition, with several viable strategies and no need for player-relative opponent scaling.

## Ruins

Measured 6,000 production-service expeditions at 100 fresh seeds per cohort. Across all policies 3,688 trips ended by walking out, 2,251 by Recall and 61 in defeat. A normal exit may be a full clear or a partial trip. At a 100/100 observed completion count, the 95% Wilson lower bound is about 96.3%. The 7×7 floor is fixed; enemies and cache positions are generated independently for each seeded entry. All normal exits use explored coordinates. Limited supply starts at zero and Recalls below 60% HP. Conservative starts at three potions, invests in Luck and leaves by the 18th move or earlier below 75%. Full starts with five potions, invests in Dexterity and uses potions below 65%. Prepared starts with 12 and invests in Endurance. Aggressive starts with three, heals below 35%, and splits points between Dexterity and Endurance. Fixtures have 100 gold after initial stocking. The selection below shows matched class builds and supply sensitivity. Counts are out of 100.

| Controlled cohort      | Clears | Defeats | Recalls | Mean tiles | Mean wins | Mean gold | Potions used / left | Mean replacement net |
| ---------------------- | -----: | ------: | ------: | ---------: | --------: | --------: | ------------------: | -------------------: |
| L3 Vanguard, limited   |      8 |       0 |      92 |       20.4 |       5.3 |     192.2 |           1.0 / 0.1 |                174.6 |
| L3 Vanguard, full      |     87 |       0 |      13 |       47.6 |      11.8 |     462.9 |           5.2 / 3.0 |                442.4 |
| L3 Vanguard, prepared  |    100 |       0 |       0 |       49.0 |      12.0 |     477.1 |          5.2 / 10.2 |                461.2 |
| L3 Ranger, full        |     96 |       0 |       4 |       48.4 |      11.9 |     473.1 |           4.8 / 3.7 |                456.1 |
| L3 Arcanist, full      |     79 |       0 |      21 |       46.4 |      11.5 |     449.5 |           5.5 / 2.6 |                424.6 |
| L5 Vanguard, limited   |     18 |       0 |      82 |       26.6 |       6.9 |     252.1 |           1.2 / 0.3 |                233.8 |
| L5 Vanguard, full      |    100 |       0 |       0 |       49.0 |      12.0 |     478.3 |           4.2 / 4.2 |                463.2 |
| L5 Vanguard, prepared  |    100 |       0 |       0 |       49.0 |      12.0 |     477.7 |          3.9 / 11.6 |                466.3 |
| L5 Ranger, full        |     99 |       0 |       1 |       49.0 |      12.0 |     477.6 |           3.9 / 4.6 |                464.2 |
| L5 Arcanist, full      |     94 |       0 |       6 |       48.7 |      11.9 |     471.3 |           4.6 / 4.0 |                451.7 |
| L10 Vanguard, limited  |     60 |       0 |      40 |       40.7 |      10.3 |     396.0 |           1.3 / 1.3 |                375.5 |
| L10 Vanguard, full     |    100 |       0 |       0 |       49.0 |      12.0 |     477.6 |           2.4 / 6.2 |                462.0 |
| L10 Vanguard, prepared |    100 |       0 |       0 |       49.0 |      12.0 |     477.7 |          2.3 / 13.2 |                465.6 |
| L10 Ranger, full       |    100 |       0 |       0 |       49.0 |      12.0 |     477.8 |           2.2 / 6.0 |                462.9 |
| L10 Arcanist, full     |    100 |       0 |       0 |       49.0 |      12.0 |     477.7 |           2.4 / 6.1 |                459.5 |

At level 5, the full Vanguard cohort ended with at least its initial five Lesser Potions on 41 of 100 trips and recovered at Sanctum for 9.4 gold on average. A clear adds 50 gold, 60 XP and one Lesser Potion. Cache and Scavenger drops can refill inventory in addition to that guaranteed award. Low supply changes the outcome even when a character can beat every enemy at full HP. The signed-in Explorer runs show the loop sustains repeated trips after entry at level 5 under the tested supply policy. Their recurring cash gain chiefly comes from encounter gold, followed by clear payouts and selling materials. The gold cache paid once per journey, as expected for a single Central day.

The route and map suites cover the reserved entrance and sealed Floor 2 location, map adjacency, fixed grid reachability, generated encounters and discoveries, and unique reward claims. The audited cohorts reconcile stored XP, gold, HP and item quantities, including stale encounter replay. Full sweeps backtrack through explored tiles and exit at the entrance. The first-time Floor 1 and reduced-marker assessment remains the separate human requirement under milestone 6b. [Ruins rules](../gameplay/ruins.md) · [Dedicated assessment](../planning/roadmap.md#6b-verify-floor-1-exploration-and-reduced-markers-medium)

## Driftwater

| Luck | Catch % | Murkfin | Glassscale |   Koi | Mean gold / allowance | Gold p10–p90 | Gold / cast |
| ---: | ------: | ------: | ---------: | ----: | --------------------: | -----------: | ----------: |
|    0 |  79.96% |  55,953 |     20,097 | 3,911 |                 77.68 |        60–97 |       1.554 |
|    1 |  79.96% |  55,427 |     20,104 | 4,430 |                 80.02 |       62–100 |       1.600 |
|    4 |  79.96% |  54,603 |     20,072 | 5,286 |                 83.84 |       64–105 |       1.677 |
|    9 |  79.96% |  53,996 |     20,041 | 5,924 |                 86.68 |       66–109 |       1.734 |

Murkfin, Glassscale and Astral Koi appear in descending order of catch frequency. The seeded fish rows have no item rarity labels. Expected catch count is 40 per allowance, with expected basal sales of 78 gold. The rank-9 expected proceeds are 86.68 gold. The common seeds hold bite occurrences fixed and increase Koi at the expense of Murkfin. At Luck 0 the approximate binomial 95% half-width for Koi rate is 0.12 percentage points across 100,000 casts. The larger spread in full-day sale proceeds reflects both bites and Koi variance.

The measurement uses 2,000 independent 50-cast allowances per Luck rank from 0 through 9. The net and line routes use the same roll per cast and share the allowance. Existing signed-in tests cover both actions, replay/concurrency at the limit, stock and inventory rollback, Central midnight, seasonal clock shifts and New Year. There is no fishing XP, fee, bait, or active bounty. Gold in this sample is the estimated proceeds from selling all caught fish at catalog prices. The mixed route journeys also measured actual net sale proceeds. [Implemented fishing rules](../gameplay/activities.md#the-driftwater)

## Integrated playthroughs

| Strategy  | Reached 10 | Median gold | Gold p10–p90 | Mean fights | Mean expedition trips |
| --------- | ---------: | ----------: | -----------: | ----------: | --------------------: |
| Vanguard  |      20/20 |     4,244.0 |  4,177–4,281 |        93.0 |                   0.0 |
| Ranger    |      20/20 |     3,889.0 |  3,794–3,966 |        93.0 |                   0.0 |
| Arcanist  |      20/20 |     3,907.0 |  3,829–3,970 |        93.0 |                   0.0 |
| Budget    |        6/6 |     4,307.0 |  4,271–4,394 |        94.0 |                   0.0 |
| Optimized |        6/6 |     3,936.0 |  3,825–3,991 |        96.0 |                   0.0 |
| Explorer  |        6/6 |     6,144.0 |  5,831–6,470 |       165.0 |                  11.5 |
| Trainer   |        6/6 |     3,710.0 |  3,619–3,759 |        79.0 |                   0.0 |
| Mixed     |        6/6 |     5,390.0 |  5,179–5,566 |       158.2 |                  20.5 |

The signed-in journeys reached 900 level checkpoints. Each of the six Budget journeys had one training defeat and recovered. There were no observed progression stalls. The Optimized policy favors faster early payouts per attack, but that local choice did not minimize total bouts or maximize banked gold across the entire journey. Full-expedition play had more movement and combat actions yet higher cash by level 10. The fastest trained progression in terms of combat submissions was the Trainer policy, with a higher recovery bill. Results are sensitive to what a strategy optimizes.

The three class cohorts follow the same dummy policy. They choose Dummy 1 at level 1 and character level +1 thereafter, capped at Dummy 10. They allocate Dexterity, spend on armor, buy a Band and class weapon, use available Lesser Potions, and heal at Sanctum. Vanguard retains the Hammer. Budget holds level-1 gear and invests in Endurance. Optimized opens on Dummy 3 and uses Ranger upgrades. Trainer stays Unaligned and chooses level +2, capped at Dummy 10. Explorer switches to repeated full expeditions at level 5, stocks up to six Lesser Potions, and invests in Endurance. Mixed uses a net cast, balances aptitudes, and alternates short Ruins trips with training once eligible. Every purchase must fit the current balance and recovery reserve. Snapshots are taken after the strategy's gear and aptitude decisions at each level.

## Economy

For the six Explorer seeds, mean earned cash was 6,930 and mean spending was 908 gold, before adding the 125-gold start. Ruins encounters accounted for 70.4% of income, training 13.6%, clear bonuses 8.3%, material sales 7.6%, and the once-daily cache 0.1%. Gear made up 63.3% of spending, Sanctum healing 31.5%, and potion purchases 5.2%. The median cash balance was 6,149 and the observed range was 5,831–6,470. The rounds used an average of 39.3 Lesser Potions, with only 9.5 purchased during play. Initial supplies and found potions carried the rest, with stock left over on some runs.

Conventional Vanguard earned 6,390 gold entirely in Dominion, then spent an average of 2,277 gold. Sanctum accounted for 74.7% of that spending and purchases for the rest. Budget Vanguard saved 535 gold of gear spending but incurred about 445 more gold in healing and revival. Mixed activity finished at median 5,395 gold, with fishing adding an average 71.8 gold once. These are different early activity and spending patterns. In these samples sustained Floor 1 rewards, inexpensive refills and few recurring purchases were enough to produce the maintainer's roughly 6,000-gold outcome. No mature economy or later gold sink was simulated.

The gold ledger reconciles starting cash plus Dominion, encounter, cache and clear awards, and realized fish and material sales, minus equipment, potion, healing and revival purchases. The inventory figure excludes equipped copies and reports buyback value of retained eligible stock. It is excluded from the cash reconciliation. Starter and dropped potions enter inventory and are counted when consumed. Ruins gear left in the bag contributes no cash until sold. The audit found no bounty reward or other implemented repeatable income activity in the current routes. [Economy rules](../gameplay/economy.md)

## Cross-activity comparison

| Activity and measured unit            |                                               XP |                        Cash before recovery | Costs and limits                                                                                                                                   |
| ------------------------------------- | -----------------------------------------------: | ------------------------------------------: | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Level-1 universal build, Dummy 3 bout |                                               30 |                                          30 | 25.10 after modeled full Sanctum recovery. About 4.58 attacks and 35.83 combat-clock units per bout.                                               |
| Explorer journey, complete floor loop | About 470 per trip after the level-5 entry point | About 475 per trip before selling materials | About 29 gold per trip in potion purchases and Sanctum charges over the journey, including some earlier training recovery. One gold cache per day. |
| Driftwater at Luck 0, full allowance  |                                                0 |                                    About 78 | 50 casts per Central day, no recovery or gear cost. Catches need to be sold to realize cash.                                                       |
| Bounties                              |                                                — |                                           — | Planned. No executable route, claim or reward.                                                                                                     |

Dominion provides safe early XP and flexible rewards, while Ruins gives XP, supplies and more saleable loot for a longer route and accumulated HP exposure. Fishing provides a low-risk cash supplement capped by the calendar and cannot advance level. The successful policies support distinct current roles. The fixed benchmarks do not establish an optimal human activity mix.

A Dominion bout, Ruins move and Driftwater cast represent different player decisions. Treat the denominators as exposure or reward units. Ruins also offers equipment and reagents, fish sale proceeds require an Emporium transaction, and a net submission can represent 50 independent casts. No measurements in this report estimate human XP or gold per minute.

## Persistence and transactional integrity

Fresh fixtures run all current migrations and the real seed. Existing route tests exercise upgrade from legacy progression, equipped gear preservation, existing expedition migration and migration 0022 aptitude initialization. The existing rehearsal independently compared saved accounts, ownership, active activity and copied session records, then verified restore-based rollback. The rehearsal's code-only rollback failed the legacy HP compatibility check, as previously documented. No persistence input or migration changed since it ran.

The latest tests cover product transactions through their routes. Failed purchases and sales leave both sides of the trade unchanged. Concurrent allocation and stale Ruins revisions produce only one applicable write. Concurrent fishing requests respect the shared limit. Dominion polls and other repeatable forms are distinct actions when accepted and resolved against current state, while revisioned actions reject prior revisions. Gold and XP awards are bounded by safe integer limits. Journeys reconciled cash at each level, audited each purchase, sale and potion use, and checked HP, ownership and aptitude bounds. The expedition cohorts reconcile inventory and state at the end of each trip. These tests sample important transition sequences. Cross-host concurrency and every possible multi-action interleaving remain outside this record. [Upgrade and rollback rehearsal](2026-12-08-v28-upgrade-rollback-rehearsal.md)

## Accessibility and runtime verification

Chromium and axe passed the repository's 87 checks, including account pages, Quarters, Emporium, Conclave, Dominion, Ruins, Driftwater and Sanctum, with desktop and touch-emulated portrait and landscape cases. The suite covers selected focus transitions, keyboard controls, feedback, item requirements, filters and paging, horizontal overflow and forced colors. Compiled tests separately boot the production app, verify startup and asset delivery, model proxy scheme and origin, check production Admin denial and preserve sessions and saves across restart.

This audit used automated Chromium. Physical devices, manual screen readers, alternative browsers and comprehensive text enlargement were outside this run. Prior maintainer phone and accessibility evidence remains in the V2.7 and rollout records. [Chromium suite](../../scripts/test-accessibility.mjs) · [Manual regression procedure](../design/accessibility.md#regression-procedure)

## Comparison with previous V2 audits

- V2.5 established that aptitude effects are activity-specific and that itemization and reagent use limit how often the bonuses matter. The audit reran the V2 aptitude simulator and records a fresh matched comparison with current production formulas. [V2.5 aptitude audit](2026-12-08-v25-aptitude-balance.md)
- V2.7 automated one full Ranger journey, a Floor 1 clear and an early Recall, and tested the early class alternatives. This audit repeats that reproduction and adds matched signup-to-level-10 sequences for all three classes, and identifies the effects of spending and activity policies. [V2.7 integrated audit](2026-12-08-v27-integrated-gameplay.md)
- V2.7 Dominion documented Dummy 3 efficiency and retained static opponents. The same current script, catalog and seed schedule reproduce the comparisons. The historical `playtest-ruins.ts` is an early smoke comparison with hand-built snapshots. Current Ruins evidence here uses actual saved gear, map generation and expedition transactions. [V2.7 Dominion audit](2026-12-08-v27-dominion-training.md)

## Maintainer playtest corroboration

| Earlier observation                                  | Automated comparison                                                                                                                                                                      |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Early play feels functional and class choice matters | All class cohorts reached level 10. Shared-gear trials showed measurable passive effects and the same-price class weapons produced different survival and damage trade-offs.              |
| Vanguard can keep the Bulwark Hammer                 | Every conventional Vanguard and every Explorer retained it and finished. The Sword +6 improves high-tier training speed and the margin in difficult isolated fights.                      |
| Dexterity feels more generally useful                | It can affect every combat action. Luck improves rare rewards without extending the fishing day. Endurance helps when potion capacity and supply constrain play.                          |
| Floor 1 becomes sustainable from around level 5      | All six Explorer runs made the switch at that point, completed every trip and remained able to pay for recovery and supplies. Controlled cohorts show the outcome depends on preparation. |
| About 6,000 gold by level 10                         | The Explorer median was 6,149. The training-only cohorts did not reach 6,000.                                                                                                             |

The extended solo result was reported by the maintainer in the audit brief as enjoyable and functional with no outstanding gameplay blockers. The December 8 Vanguard observation is the earlier detailed comparison. This audit does not infer their exact later inventory, session duration, or running SHA from that report.

## Prioritized findings

| Finding                                            | Severity                     | Evidence and player consequence                                                                                                                                                                             | Disposition                                                                                                                                                                                     |
| -------------------------------------------------- | ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F1. Dummy 3 efficiency                             | P2, previously accepted      | The all-tier sweep shows Dummy 3 maximizing XP and Sanctum net per attack at each sampled universal level. This gives players a reason to repeat a low-risk opponent.                                       | Keep the approved static numbers. Use timed sessions to evaluate whether the incentive crowds out other play. Nonblocking.                                                                      |
| F2. Uneven aptitude utility                        | P2, previously known         | Dexterity affects combat outcomes, while individual Endurance ranks can share a rounded capacity and Luck improves scarce results with limited uses. Measured caps and routes apply the rules consistently. | Retain the contract. Revisit with reagent uses, fishing progression and recovery pressure. Nonblocking.                                                                                         |
| F3. Explorer wealth and replenishment              | P2, previously known         | Explorer yielded median 6,149 cash and mean 39.3 Lesser Potions consumed, with mean purchases of 9.5. A strong resource loop leaves few consequential cash decisions.                                       | Retain baseline and revisit with deeper expeditions and recurring expenses. Nonblocking.                                                                                                        |
| F4. Narrow content and gear choices                | P3, expected                 | The seeded catalog offers a small set of direct bonuses and the level range continues well beyond meaningful current content. Bounties and Fishing V2 remain planned.                                       | Keep with the owning roadmap items. Nonblocking.                                                                                                                                                |
| F5. Deployment automation inactive on last attempt | P3, new operational evidence | The merged commit passed hosted validation and the disabled Droplet rejected the request. The subsequent manual rehearsal verified the running SHA.                                                         | Live identity resolved by [Gate 4](2026-12-13-alpha-manual-update.md). The subsequent [Gate 5 deployment](2026-12-13-alpha-automated-deployment.md) verified automated activation. Nonblocking. |

The [findings JSON](2026-12-13-v28-findings.json) gives the reproduction method and future dependency for each entry. Totals are **0 P0, 0 P1, 3 P2 and 2 P3**.

## Coverage limitations

The balance model fixes player policies, a full-recovery baseline and the same travel route for many cohorts. It cannot measure player enjoyment, the experience of getting lost, or the effect of withholding map markers. Single-day simulation limits apply to fishing and cache/Recall utilization. The balance matrix screens many cross-products at 500 bouts, covers only selected reduced-HP scenarios, and does not establish statistically rare loss probabilities beyond the samples. Classes are price-matched in the class-specific rows and equipment-matched in shared rows. Moving from shared to a class weapon adds spending. Higher-tier gear and levels beyond 10 receive formula and catalog coverage with limited combat sensitivity evidence, since present content stops at Floor 1 and early economic loops.

## V2 exit scorecard

| Verification area                 | Status                     | Evidence                                                                                                                                                                           | Blocking findings                       |
| --------------------------------- | -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| Automated regression              | PASS                       | Locked install, build, repository checks, compile checks, browser suite and hosted baseline validation.                                                                            | None                                    |
| Character progression             | PASS                       | Threshold checks through level 100 and all 90 level 1–10 journeys.                                                                                                                 | None                                    |
| Combat correctness                | PASS                       | Exact battle tests and live production combat used throughout the simulation.                                                                                                      | None                                    |
| Class viability                   | PASS                       | 20 completed journeys per class and matched shared-gear trials.                                                                                                                    | None                                    |
| Aptitude correctness              | PASS                       | Unit and route effects, ranked samples, stale allocation and expedition guards.                                                                                                    | None                                    |
| Aptitude balance                  | PASS WITH LIMITATIONS      | F2. Measurable effects with uneven current utility. Activity and item growth can broaden uses while current progression works.                                                     | None                                    |
| Equipment integrity               | PASS                       | Catalog, transaction, class switch, HP cap, refresh and eligibility tests.                                                                                                         | None                                    |
| Equipment progression             | PASS WITH LIMITATIONS      | F4. Early viable choices include retaining starter gear or the Hammer. Later tiers have primarily mathematical coverage because later content is limited.                          | None                                    |
| Dominion                          | PASS WITH LIMITATIONS      | F1. All 100 tiers sampled in six universal builds. Dummy 3 efficiency is accepted and several safe progression paths work.                                                         | None                                    |
| Ruins                             | PASS WITH LIMITATIONS      | Recorded seeded cohorts and successful integrated expeditions. Human first-time navigation and reduced markers belong to dedicated milestone 6b.                                   | None                                    |
| Driftwater                        | PASS                       | Exact caps and boundaries, live transaction tests, and seeded allowance and revenue estimates.                                                                                     | None                                    |
| Integrated progression            | PASS                       | 90/90 completed under eight policies.                                                                                                                                              | None                                    |
| Economic stability                | PASS WITH LIMITATIONS      | F3. Cash and item transactions reconcile within early-game policies. Long-term sinks and mature wealth distribution are outside the current loop.                                  | None                                    |
| Persistence                       | PASS                       | Disposable migrations and seed, application restart and session tests, plus previous restore rehearsal for the same contracts.                                                     | None                                    |
| Transactional integrity           | PASS                       | Rollbacks and duplicate/stale protection, with new concurrent spare-copy sale regression.                                                                                          | None                                    |
| Accessibility                     | PASS WITH LIMITATIONS      | 87 automated checks. Prior manual evidence remains on record and this audit makes no new physical-device or assistive-technology claim.                                            | None                                    |
| Production runtime                | PASS                       | Verified compiled identity and all three compiled tests.                                                                                                                           | None                                    |
| Candidate and deployment evidence | PASS for manual deployment | Candidate identity, hosted validation, and the running private build were verified. Automated activation was later verified in [Gate 5](2026-12-13-alpha-automated-deployment.md). | None for the verified gameplay baseline |
| Maintainer playtest outcome       | PASS WITH LIMITATIONS      | Reported no blockers. Automated runs corroborate progression, class viability and economy, while the qualitative judgement remains the maintainer's report.                        | None                                    |

## Reproduction instructions

Use the pinned tools in the [V2.8 audit checkout](https://github.com/damenend/drevan/tree/d12c114bf0b5ee57ee95c3b4f85974b156d21f1c/scripts) at `d12c114`. The commands below record that campaign. For the original V2.1 Speed comparison, use the [pre-V2.2 snapshot](../development/simulations.md#archived-simulations). The report data comes from unchanged gameplay source at the baseline above. Create a directory for optional untracked raw outputs.

```sh
mkdir -p /tmp/drevan-v28
yarn install --immutable
yarn build
yarn check
DREVAN_TEST_COMPILED=1 yarn node --import tsx --test tests/production-runtime.test.ts
yarn test:a11y

yarn node --import tsx scripts/playtest-v28-balance.ts > /tmp/drevan-v28/balance.log
yarn node --import tsx scripts/playtest-v2-integrated.mjs --v28 > /tmp/drevan-v28/journeys.log
yarn node --import tsx scripts/playtest-v2-dominion.ts > /tmp/drevan-v28/dominion.csv
node scripts/summarize-v28-audit.mjs \
  /tmp/drevan-v28/balance.log /tmp/drevan-v28/journeys.log /tmp/drevan-v28/dominion.csv \
  > /tmp/drevan-v28/evidence.json

yarn node --import tsx scripts/playtest-v2-integrated.mjs
yarn node --import tsx scripts/playtest-v2-aptitudes.ts
yarn node --import tsx scripts/playtest-v2-equipment.ts
yarn node --import tsx scripts/playtest-v2-combat.ts
```

The tracked [evidence JSON](2026-12-13-v28-evidence.json) contains the catalog fingerprint, seeded equipment rows, build definitions and aggregate measurements. [Findings JSON](2026-12-13-v28-findings.json) preserves the original machine-readable findings. Balance stdout contains the seed notice followed by one JSON object with all per-matchup statistics and every expedition. The `comparisons` records join to `builds` by `id`. `win95` is the interval for the proportion of wins, `hp` is HP remaining, and `dealt` and `received` are HP removed. `n` counts encounters, `criticalRate` uses player attacks as the denominator, and `passiveFights` counts bouts with an effective logged class passive. The cohort summaries give distribution arrays in mean, p10, median, p90 order. Ruins `restocked` counts trips ending with at least as many Lesser Potions as they started with. Journey stdout has a record for every seed and milestone, with counts cumulative and `requests` including report reads. Dominion CSV columns express rewards per bout unless labeled per attack.

## Recommended V2 completion disposition

**READY TO COMPLETE V2 WITH ACCEPTED LIMITATIONS**

The required verification suites and sampled gameplay paths support closeout on the approved gameplay baseline. The recommendation carries forward the previously accepted Dominion incentive and current content boundaries, with measured follow-up on aptitude utility and the Floor 1 economy. Gate 4 subsequently verified live identity. The [Gate 5 deployment](2026-12-13-alpha-automated-deployment.md) subsequently verified automated activation. Human Floor 1 assessment remains open. At the time of the recommendation, completion, private playtest closeout and the freeze decision awaited maintainer review.

## Final maintainer disposition

**V2 COMPLETE WITH ACCEPTED LIMITATIONS**

On December 13, 2026 (Central time), the maintainer accepted the recommendation and all five nonblocking findings, closed V2.8 and V2, and lifted the gameplay freeze. The finding totals remain **0 P0, 0 P1, 3 P2 and 2 P3**. F5 records the earlier disabled deployment attempt. Gate 4 subsequently resolved live identity verification, Gate 5 verified automated activation, and the supervised application-code deployment verified the expanded policy. [Gate 4 evidence](2026-12-13-alpha-manual-update.md) · [Gate 5 evidence](2026-12-13-alpha-automated-deployment.md) · [Supervised application-code deployment](2026-12-13-alpha-compatible-gameplay-deployment.md)

Carry forward Dominion training reward efficiency, uneven aptitude utility, early expedition wealth and potion replenishment, limited equipment diversity and later-tier coverage, and broader economic progression as activities and sinks expand. The [dedicated human Floor 1 and reduced-marker assessment](../planning/roadmap.md#6b-verify-floor-1-exploration-and-reduced-markers-medium) remains separately tracked. [Solo playtest and freeze closeout](../planning/playtesting.md#v28-freeze)
