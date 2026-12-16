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

## F2.5 preliminary evidence

Run from the repository root with Node from `.nvmrc`. Use a migrated, seeded disposable file. The script opens it read-only and uses the real ecology and combat engines.

```sh
yarn node --import tsx scripts/analyze-aquatic-encounters.ts /path/to/disposable.sqlite
```

### Encounter odds and sessions

The analytical rows hold abundance and effective Luck fixed. The three probability columns use starter unbaited gear, a directed bait with entry gear, and the fastest tested specialized configuration respectively. A zero means the creature is ineligible. Percentiles and dry streaks use the geometric distribution, with an independent chance on each cast. Bait and fish gold are per expected fresh encounter cycle. The finite-bait trials run 500 independent sessions using seed `0xf25001`. Each session advances abundance per ordinary catch, spends bait according to the real resolver, releases incidental hostiles, and stops on the target or when stock runs out.

| Target / habitat       | Incidental % | Directed % | Specialized % |   Mean | Median / 90th / 95th | Dry after 100 | Mean bait / fish gold | Successes with 250 bait |
| ---------------------- | -----------: | ---------: | ------------: | -----: | -------------------: | ------------: | --------------------: | ----------------------: |
| Cinder Minnow          |        0.633 |      7.179 |        24.466 |   4.09 |           3 / 9 / 11 |        <0.01% |                 8 / 1 |                     500 |
| Atomic Crab            |        0.442 |      5.194 |        19.438 |   5.14 |          4 / 11 / 14 |        <0.01% |                10 / 1 |                     500 |
| Sawfish Wraith         |        0.185 |      1.542 |         8.330 |  12.01 |          8 / 27 / 35 |         0.02% |                36 / 7 |                     500 |
| Grave Steel Serpent    |        0.088 |      1.028 |         6.662 |  15.01 |         11 / 34 / 44 |         0.10% |                90 / 9 |                     500 |
| Ghost Kraken           |        0.058 |      0.482 |         2.603 |  38.42 |        27 / 88 / 114 |         7.15% |              115 / 23 |                     496 |
| Illusion Fang          |        0.033 |      0.288 |         2.280 |  43.86 |       31 / 100 / 130 |         9.96% |              132 / 47 |                     491 |
| Ferrite Leviathan      |            0 |      0.292 |         0.843 | 118.58 |       82 / 272 / 354 |        42.87% |             711 / 196 |                     368 |
| Vortex Hydra, Desolate |        0.007 |      0.083 |         0.677 | 147.77 |      103 / 340 / 442 |        50.71% |             887 / 147 |                     341 |
| Vortex Hydra, Spectral |        0.007 |      0.078 |         0.671 | 149.06 |      103 / 343 / 446 |        51.01% |             894 / 176 |                     345 |
| Aether Whale           |            0 |      0.732 |         0.915 | 109.35 |       76 / 251 / 327 |        39.90% |             547 / 163 |                     387 |

All fresh means in the tested specialized configurations land within the provisional ranges. At half depletion the Ferrite chance falls to 0.485%, and the Whale chance falls to 0.526%. Effective Luck bonus 0.375 lowers their fresh chances to 0.795% and 0.873% respectively because some ordinary weights rise. The five F2.4 hostile base weights are unchanged. Adding Atomic Crab reduces unbaited Serpent odds from 0.090% to 0.088%. Adding Sawfish Wraith leaves unbaited Kraken odds near 0.058%, with a relative reduction under 1%. Unbaited starter hostiles rise from zero to 0.633% in Nexaris. Commercial Merchant’s Rod, Barbed Hook and Bread Ball produce about 1.50% Cinder or 1.11% Atomic Crab per fresh cast. The generic scent setup still needs 219–320 fresh casts for a Hydra.

Stalker Rod and Grapnel Hook cost 35 gold together. Ten Ember Scraps bring the hunting cost to 55 gold before combat equipment, against 125 starting gold. Sword +1 and Armor +1 cost 40 together, leaving 30 for healing or more bait. A Lesser Potion costs 5 per 10 HP. Directed fishing can start with 15 gold in gear. The commercial setup costs 115 gold in gear. Ferrite’s specialized setup costs 140 because Reinforced Rod remains essential.

### Combat, return and dry streaks

The script runs 1,500 battles per class, loadout and encounter variant. It evaluates bare natural stats with Luck investment, and an equipped Dexterity build with level-appropriate campaign equipment or the class weapon. The script reads equipment, potion costs, and catch rewards from the seeded catalog and uses the game’s progression, loadout, and aquatic modifier rules. Cycle estimates include each build’s effective Luck. The added ordinary weight can lower hostile odds for the bare Luck build. Each build fights the same-level Dominion dummy for a benchmark. Reports include wins, losses, draws, damage, HP, actions, potion cost, encounter cycle XP and net gold. The cycle estimates credit ordinary sales and XP before the target, add repeat rewards weighted by victory rate, and subtract consumed bait, healing and revival. Axe Rod adds 3 Attack Power but removes the Stalker Rod’s affinity. Ferrite’s Axe simulations are combat comparisons only because the rod lacks Reinforced capability.

Prepared standard builds won about 99–100% across the roster. Prepared scent builds still won about 100% against Kraken and Illusion Fang, but took roughly 39–42 and 62–67 damage respectively. Vortex Hydra illustrates the cost of the scent at the high end. Prepared ordinary builds won roughly 99–100%, while frenzied Hydra wins ranged from about 85% to 95%. Vanguard performed best there. The fixed profiles match different stat roles without scaling to the player. The dummy is a comparison point for time and rewards. Its same-level stats do not imply equal difficulty against an aquatic profile.

| Target                 | Matching specialized cycle XP, approximate | Net gold per cycle, prepared | Casts per signature | Gross bait gold per signature | Dry after 250 casts |
| ---------------------- | -----------------------------------------: | ---------------------------: | ------------------: | ----------------------------: | ------------------: |
| Cinder Minnow          |                                         44 |                          +21 |                   — |                             — |                   — |
| Atomic Crab            |                                         72 |                          +42 |                   — |                             — |                   — |
| Sawfish Wraith         |                                        121 |                   +55 to +58 |                   — |                             — |                   — |
| Grave Steel Serpent    |                                        165 |                   +32 to +35 |                  43 |                           257 |                0.3% |
| Ghost Kraken           |                                        329 |                 +125 to +127 |               91–92 |                       274–275 |                6.4% |
| Illusion Fang          |                                        524 |                 +259 to +262 |               84–85 |                       253–254 |                5.1% |
| Ferrite Leviathan      |                                        836 |                   −34 to −31 |                 191 |                         1,148 |                 27% |
| Vortex Hydra, Desolate |                                1,062–1,069 |                 −154 to −145 |             197–199 |                   1,184–1,193 |                 28% |

Signature estimates use mean casts divided by victory probability times drop chance. They hold abundance fixed, exclude the one-time XP bonuses and gear acquisition costs, and count a full stack as outside the modeled scenario. Finite-bait results show why the formula can be optimistic for longer hunts.

Hunter’s Scent is cheaper than Abyssal Chum for Ferrite and offers an alternative to the fastest configuration. Its prepared fresh cycle can net about 248–254 gold, at roughly 162 casts per encounter and higher damage. The Spectral Sea Hydra can also be profitable with scent for prepared builds despite losses, at slower encounter and item acquisition rates. Review both alternatives against the intended legendary gold sink. Ordinary commercial catches can subsidize hunts. Releasing incidental hostiles preserves abundance but neither generates currency nor refunds bait. Unbaited hunting avoids recurring bait cost at the price of much longer encounter cycles. Day resets can favor short fresh sessions. Additional depletion rules are deferred for review.

Fresh optimized repeat Whale sightings add about 0.91 XP per cast. With ordinary catches the same setup yields about 2 XP per cast while burning roughly 3.5 net gold per cast. A prepared character can use sightings as a supplementary progression route. Check the comparison against timed Dominion and commercial-fishing play in F2.8. These are provisional service simulations. They omit navigation time, player decision time, replenishment trips and delayed sales.

### F2.8 follow-through

The [F2.8a baseline audit](../audits/2026-12-15-f2-8a-fishing-balance-baseline.md) records measurements on the merged Driftwater catalog. Review its candidate list before authorizing F2.8b changes.

- Measure prepared aquatic win rates in timed play. The F2.5 simulations approached 100% standard wins and changed aptitude and equipment together. Vary each independently in F2.8.
- Repeat early hunting trials with the combat gear affordable from starter gold after tackle, bait and recovery.
- Measure common hostile interruptions in ordinary commercial sessions and test how often profitable legendary Hunter’s Scent setups remain sustainable across depletion and replenishment.
- Compare signature gear with conventional alternatives at its equip level. Duplicate signature item disposal remains open.
- Compare the Stalker Rod and Grapnel Hook as separate purchases. Both currently multiply the same hostile weights, with limited differentiation.
- Separate first ordinary catch XP from repeat income in timed comparisons. F2.6 adds a provisional rarity-based bonus, once per species. Existing F2.5 measurements predate it.

F2.6 leaves combat, stock, and ecosystem probabilities as accepted provisionally in PR #59.
