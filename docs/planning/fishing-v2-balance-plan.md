# Fishing V2 balance plan

**Status.** Proposed verification plan. The 60–75% XP range is a provisional hypothesis for prepared fishing over comparable active playtime. Coefficients, prices, sample sizes, and acceptance bands need review. The [baseline audit](../audits/2026-12-15-f20-fishing-baseline.md) describes the alpha and the [catalog](fishing-v2-content-catalog.md) records the implemented provisional integration content. Keep candidate settings and resulting measurements with the tested revision.

## Comparison method

Use two complementary measurements. A pure seeded simulation controls outcome variance, and timed play using the normal interface measures decisions and interactions the simulation cannot time. Reuse [the seeded random helper](../../scripts/seeded-random.ts), [V2 balance harness patterns](../../scripts/playtest-v28-balance.ts), and the [signed-in journey patterns](../../scripts/playtest-v28-journeys.mjs). Run analysis and route fixtures on disposable databases.

1. Record the exact revision, catalog values, starting level and XP, class, build and gear, aptitudes, HP, cash, starting bait and inventory, location/day state, policy, action budget, seeds, and timed measurement protocol. Use reproducible seeds for debugging and independent replications for uncertainty. Pair seeds across configurations when comparing isolated effects and keep distinct bite, selection, preservation and combat draws identifiable when comparing branching policies.
2. Compare fresh and depleted locations, fixed cast budgets, timed sessions, and repeated Central days. Include both one-location policies and switching where sensible. Report casts, encounters, locations, fights, and shops visited. Keep per-cast and per-session results separate.
3. Establish an efficient conventional combat policy at comparable levels and gear budgets. Use Dominion training as the primary repeatable benchmark and a prepared Ruins Floor 1 route as a separate sensitivity check. Choose difficulty and recovery policy using measured sustainable XP, with wins, losses and refills included. Pair levels and investment and document the route, actions and setup time. Compare starter, early developed, and stronger builds where conventional content supports a fair matchup.
4. Time route navigation, cast input and feedback, equipment and bait changes, selling, battle choice and reports, restocking, healing and revival. Exclude offline time and idle pauses by a stated rule and apply it equally. Report differences between native and enhanced workflows, and record elapsed and active time separately where latency matters. Avoid using the retired net action as a V2 pacing proxy.
5. Compute the prepared angler's character XP per active minute divided by the efficient combat rate for the matched cohort. Evaluate whether it typically lands near 60–75%, by session and across depletion and recovery. Show ordinary catch XP, peaceful sighting XP, and aquatic combat XP separately. A conventional combat cohort with zero measured XP cannot supply a ratio. Record uncertainty and explain a benchmark miss before changing catch rewards or pacing.

## Expected value and accounting

For a fixed valid setup with a nonempty pool, let `b` be bite probability and `w(i)` the positive adjusted weight of an eligible outcome. Its per-cast chance is `b × w(i) / sum(w)`. Sum those probabilities times each outcome's collectible XP and sale value. Include the empty outcome and inspect that all probabilities sum to one. Account for full stacks and safe-integer boundaries where they matter. For Aether Whale sightings, apply the reviewed XP and repeat reward policy for each player state. For hostile outcomes multiply expected victory rewards by the probability of engagement and winning. Include loss, draw, healing and revival costs across all fights. Verify sample means and conditional shares against exact expectations where applicable.

Compute both realized and economic results.

| Measure                   | Accounting                                                                                                                                                                                                                                         |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Realized cash             | Starting cash plus completed sales and cash rewards, less purchases, healing and revival. Held fish or loot appear separately at collectible sell value.                                                                                           |
| Incremental fishing value | Value of saleable catches and cash rewards less effective bait expense and recovery. Use retail or replacement cost for bought bait and forgone sale proceeds for self-caught bait. Include retained stock consistently and charge each unit once. |
| Gear investment           | Show up-front cost and payback over tested sessions separately from recurring net gold. Identify spare-copy resale and any supplied starter gear.                                                                                                  |
| Bait burn                 | Subtract preservation from expected consumed units, including misses, released hostiles and sightings if the accepted rule charges those casts. Reconcile sources, use, sale and ending bait by item.                                              |
| Character rewards         | Report actual credited XP, time to levels, and progression to shared milestones. Separate ordinary catch, peaceful sighting, and aquatic combat XP. Compare conventional combat, including recovery and failed fights.                             |

For dynamic conditions, repeat the actual state transitions. Abundance falls on successful ordinary catches and resets per location at Central midnight. Estimate expected and observed net gold and XP as depletion changes, and check location switching and replenishment. Include fixed-budget sample means, median and tails, confidence intervals or Monte Carlo error, and enough runs to quantify rare targets. For rare outcomes report observed counts, probability of no discovery within a player's session, and casts or active minutes to first discovery with appropriate censoring. An outcome absent from a finite sample may still be reachable. Check its theoretical probability and extend the sample before drawing a conclusion.

## Player policies and stress cases

| Player policy    | Compare and inspect                                                                                                                                                                               |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Casual           | Starter and unbaited, with optional affordable bait, short sessions and released hostiles. Check continuity after depletion and unwanted encounters per session.                                  |
| Commercial       | Purchased starter bait versus self-caught bait, with single-location and switching policies. Check net gold per minute, forgone fish sales, time to gear payback, depletion and repeat-day yield. |
| Specimen hunter  | Valid basic setup, capability-qualified and targeted gear and bait. Check rare access, dry streaks and the opportunity cost of pursuing a single species.                                         |
| Aquatic hunter   | Intentional hostile targeting with starter and specialized combat gear at several HP levels. Check engagement, wins, losses and draws, time and costs to recover, and loot and XP per session.    |
| Efficient combat | Sustainable Dominion baseline and separate Ruins route, with matched level, investment, recovery and active-time accounting.                                                                      |

Sweep Luck 0, plausible early and high investment, the rank cap and eligible equipment bonuses. Measure any change in unwanted hostile encounter rates under relaxed fishing policies. Compare against spending the same Aptitude Points elsewhere and the setup time of an existing free reset. Compare rod and hook combinations across goals. Check for a dominant configuration, excessive affinity stacking, negligible improvement, or a rare target that loses reachability after tuning. Include unbaited, preserved and exhausted bait, full inventory, a nearly empty pool, invalid or extreme modifiers, minimum bite chance, highly depleted and newly reset waters, low HP and defeat, near-cap XP and gold, and repeated unlimited actions across several days. Check high-volume reward generation, retail and buyback for every item, and cross-location bait loops. Record whether unattended-style input floods expose transaction issues using local fixtures. Automated fishing remains deferred.

## Evidence and review gates

- **F2.1.** Check analytical probability and seeded fixtures, including bounds, monotonicity, eligible weights and abundance invariance of conditional selection.
- **F2.3–F2.5.** Review early prices and attainable equipment, pool reachability and bait opportunity costs, then encounter frequency and combat risks. Treat this evidence as preliminary while content and pacing change.
- **F2.8.** Publish reproducible settings, paired comparisons, timed observations and reconciled rewards. Agree with the maintainer on acceptable XP pacing, net-gold ranges, casual hostility, target dry streaks and loss rates before declaring balance accepted. If evidence points to a problem, tune the identified lever, rerun affected cohorts, and record the decision.
- **F2.9.** Rerun representative fixtures and timed checks against the exact candidate after any content or pacing change. Carry unresolved limitations and maintainer dispositions into the release record.

## F2.4 preliminary evidence

Run from the repository root with the configured Node and Yarn versions. The analysis opens only the supplied database and reads it without writing.

```sh
fishing_db_dir=$(mktemp -d)
export DATABASE_URL="$fishing_db_dir/game.sqlite"
yarn db:migrate
yarn db:seed
yarn node --import tsx scripts/analyze-fishing-v2.ts "$DATABASE_URL" > "$fishing_db_dir/odds.csv"
```

The CSV covers each habitat with starter equipment, every dedicated and direct-use bait, Bread Ball with Barbed and Retention Hooks, Merchant's Rod, Reinforced Rod, and Amplified Lure with both specialist hooks. The phases are fresh, the habitat's half-depletion catch count, and ten times that count. Luck ranks 0, 5 and 40 use the shared aptitude calculation with no gear Luck. The engine-cap stress case uses a 99 effective bonus, which yields a 100× Luck factor.

Each row includes conditional and per-cast creature odds, bite and encounter totals, XP, gross sale value, bait cost, and net ordinary value. Totals repeat on each eligible creature row so the CSV can be filtered by target. Divide one by the per-cast chance for mean casts to first encounter. The dry-streak probability after `n` independent casts is `(1 - perCastChance)^n`. Expected bait cost multiplies mean casts by price and the probability of consuming a unit. A purchased fish uses retail price. A self-caught fish uses its forgone sale value. Net values omit gear acquisition, time, hostile rewards, and Aether Whale rewards.

### Starter economics and gear

Fixed conditions at zero Luck. Values are expected per cast. Bare XP and gross refer to the unbaited starter setup. The bait columns show net gold.

| Habitat           | Fresh bite | Bare XP | Bare gross | Bread fresh | Bread half | Bread heavy | Bread and Barbed fresh | Bread and Retention fresh |
| ----------------- | ---------: | ------: | ---------: | ----------: | ---------: | ----------: | ---------------------: | ------------------------: |
| Nexaris Spring    |        35% |    1.45 |       0.97 |        0.93 |       0.16 |       −0.47 |                   1.42 |                      1.18 |
| Kinetic Reservoir |        30% |    0.96 |       0.89 |        0.78 |       0.07 |       −0.51 |                   1.23 |                      1.03 |
| Desolate Strait   |        25% |    0.91 |       1.11 |        1.21 |       0.27 |       −0.50 |                   1.77 |                      1.46 |
| Spectral Sea      |        20% |    1.03 |       1.24 |        1.47 |       0.42 |       −0.44 |                   2.09 |                      1.72 |

Bread Ball supports cash-positive fishing at fresh and half depletion if the player sells the ordinary catch. Going unbaited narrowly earns more at fresh Nexaris Spring and Kinetic Reservoir with the starter hook, while Bread doubles expected XP. At heavy depletion even the tested hook and Bread combinations lose gold. Barbed generally earns more per fresh Bread cast by landing more fish. Retention slows bait depletion, and at heavy depletion its lower expense produces smaller losses.

Nexaris Spring has the strongest starter XP and no encounters. Kinetic Reservoir's Servo Carp and Decay Spine give dedicated bait specific purposes, but fresh zero-Luck starter sessions spend about 236 and 211 gold on average to reach those targets before crediting ordinary sales. Desolate Strait has cold-water and scavenger targets. The shared fish give Spectral Sea a stronger unbaited sale value despite its lower bite rate. Reinforced Rod raises fresh Spectral Sea gross from 1.24 to 1.74 gold per cast and opens two ordinary fish and Ferrite Leviathan. Merchant's Rod raises fresh Nexaris Spring gross from 0.97 to 1.03, but lowers fresh Spectral Sea gross from 1.24 to 1.19 because it boosts Emerald Catfish against Shade Claw before reinforced catches are accessible. Elemental Flies raise the share of eligible elemental fish but cost 5 gold per cast and can favor cheap Frost Goby. At fresh starter conditions the bait loses about 3.84–4.11 gold per cast across the four habitats. Direct-use bait offers targeting at a price and usually costs more than the marginal sale value it adds.

### Rare discoveries

Fixed abundance and zero Luck. The dry columns show the probability of zero target outcomes. Costs are gross bait expenses and exclude equipment. Switching habitats, ordinary depletion, and hostile interruptions change session outcomes.

| Target and setup                                           | Per cast | Mean casts | Dry 50 | Dry 100 | Dry 500 | Mean bait gold |
| ---------------------------------------------------------- | -------: | ---------: | -----: | ------: | ------: | -------------: |
| Supreme Flounder, fresh starter                            |   0.161% |        620 |  92.2% |   85.1% |   44.6% |              0 |
| Servo Carp, fresh Magnetic Transistor                      |   1.693% |         59 |  42.6% |   18.1% |   0.02% |            236 |
| Decay Spine, fresh Kinetic Reservoir with Rot Shrimp       |   1.425% |         70 |  48.8% |   23.8% |   0.08% |            211 |
| Grave Steel Serpent, fresh with purchased Glassscale       |   0.134% |        744 |  93.5% |   87.4% |   51.0% |          5,953 |
| Ghost Kraken, fresh with purchased Frost Goby              |   0.084% |      1,188 |  95.9% |   91.9% |   65.6% |          9,507 |
| Vortex Hydra, fresh Desolate Strait starter                |  0.0070% |     14,304 |  99.7% |   99.3% |   96.6% |              0 |
| Vortex Hydra, fresh Spectral Sea starter                   |  0.0065% |     15,363 |  99.7% |   99.4% |   96.8% |              0 |
| Thermal Ray, fresh Reinforced Rod                          |   0.124% |        808 |  94.0% |   88.3% |   53.8% |              0 |
| Ferrite Leviathan, fresh Reinforced Rod                    |   0.025% |      4,038 |  98.8% |   97.6% |   88.4% |              0 |
| Aether Whale, fresh with Amplified Lure                    |   0.528% |        189 |  76.7% |   58.9% |    7.1% |          2,840 |
| Aether Whale, half-depleted with Amplified Lure            |   0.304% |        329 |  85.9% |   73.8% |   21.9% |          4,940 |
| Aether Whale, heavily depleted with Amplified Lure         |   0.120% |        833 |  94.2% |   88.7% |   54.9% |         12,498 |
| Aether Whale, fresh with Amplified Lure and Barbed Hook    |   0.660% |        151 |  71.8% |   51.6% |    3.6% |          2,272 |
| Aether Whale, fresh with Amplified Lure and Retention Hook |   0.528% |        189 |  76.7% |   58.9% |    7.1% |          2,130 |

A fresh Aether Whale has a 2.64% share of bites with starter gear and Amplified Lure. The fresh setup yields about 1.20 gold of ordinary fish per cast against 15 gold of bait. At half depletion it takes about 329 casts on average, and roughly three in four players still have no sighting after 100. Review affordability and dry streaks before agreeing on sighting XP or repeat rewards in F2.5. Review if Vortex Hydra and Ferrite Leviathan should mostly be incidental finds or reasonably pursuable targets. At fresh conditions incidental hostiles total about 0.090% per starter cast in Kinetic Reservoir, 0.065% in Desolate Strait, and 0.039% in Spectral Sea. A stronger bite setup in Kinetic Reservoir raises that to about 0.224% with Bread Ball and Barbed Hook. Luck does not directly multiply hostile or peaceful weights. In pools with Luck-affected fish their normalized shares can fall.

### Seeded cross-checks

The first simulation holds abundance, bait selection, and Luck fixed. Each case resolves 100,000 casts, with a five-standard-deviation check on bites, target hits, and bait preservation.

| Case                                                             | Bites simulated / expected | Target hits simulated / expected |
| ---------------------------------------------------------------- | -------------------------: | -------------------------------: |
| Fresh Nexaris Spring, Bread and Retention, Murkfin               |            70,016 / 70,000 |                  41,546 / 41,290 |
| Half-depleted Kinetic Reservoir, Magnetic Transistor, Servo Carp |            17,817 / 18,000 |                    1,033 / 1,016 |
| Half-depleted Desolate Strait, Frost Goby bait, Ghost Kraken     |            14,418 / 14,375 |                          48 / 48 |
| Fresh Spectral Sea, Amplified Lure, Aether Whale                 |            20,099 / 20,000 |                        511 / 528 |

The second simulation advances abundance after each ordinary catch and spends from a finite inventory. Each of 500 trials per habitat starts fresh with a Simple Fishing Rod, Retention Hook, zero Luck, and 50 Bread Balls. It stops on bait exhaustion or a hostile handoff and credits ordinary fish at their sale prices. Bait costs count units used. The player still has any unspent bait after an interruption.

| Habitat           | Total casts | Mean net gold per trial | Hostile stops |
| ----------------- | ----------: | ----------------------: | ------------: |
| Nexaris Spring    |      33,534 |                   49.58 |       0 / 500 |
| Kinetic Reservoir |      31,671 |                   39.68 |      50 / 500 |
| Desolate Strait   |      32,436 |                   60.72 |      29 / 500 |
| Spectral Sea      |      32,842 |                   74.98 |      18 / 500 |

Incidental encounters are rare per cast but can interrupt roughly 10% of this Kinetic Reservoir policy's sessions. F2.5 can assess how often the handoff should interrupt play and what release cost is appropriate. These simulations measure casts and inventory economics. Timed play, aquatic combat, and the comparative 60–75% XP hypothesis remain F2.8 work.
