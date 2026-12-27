# R2.7b.2 class identity and combat balance

**Status.** Candidate evidence for maintainer review. [PR #88](https://github.com/damenend/drevan/pull/88) accepted the equipment foundation at `f0f827f74033e32fa57718ceb5d6cdedf6c52c5e`. This milestone changes active class passives and introduces support for specialization. All values remain provisional.

## Reproduce

Follow the [epic replay procedure](../development/simulations.md#replaying-an-epic-snapshot) for PR #89. Its head has the same Git tree as `f18f624`. Run the following command there with Node 26.13.1 and pinned Yarn.

```sh
yarn node --import tsx scripts/playtest-r27b2.ts > /tmp/drevan-r27b2.json
```

The [audit harness](https://github.com/damenend/drevan/blob/531bc1c5f5406ddc0c019840629600e41a9fe58f/scripts/playtest-r27b2.ts) emits 2,601 matchup rows, 504 accessory comparisons, 24 level-50 merchant gear comparisons, 10 Signet comparisons, two minimum-damage probes, and 136 ordinary-encounter trip rows. Each row uses 1,000 seeds. Matchups start at seed 270200, with a separate tie stream starting at 271200. Trips start at seed 272200 with the same floor population per comparison. Roll streams can diverge when builds take a different number of turns or consume different rolls. The report gives 95% Wilson intervals for wins and completion, plus mean, 10th percentile, median, and 90th percentile for the other measurements. Intervals describe individual rates. Small differences between builds need additional evidence.

- **A, accepted baseline.** Iron Resolve 10%, Precision +5 pp critical chance, and Surge 10% activation for 25% extra damage. The [fixed historical fixture](../../scripts/fixtures/legacy-combat.ts) preserves those rules. The pre-change output of `scripts/playtest-v2-classes.ts` matched its candidate replay byte for byte. For historical reports that exercise saved live routes, run their original commands at the revision cited by that report. Run `yarn node --import tsx scripts/playtest-v28-balance.ts --mining-current --specials` at the PR #88 merge to reproduce the accepted live Floor 2 baseline with 4,500 seeded trips.
- **B, revised base.** Iron Resolve 10%, Piercing Shot 25% penetration, and Surge 20% activation. Surge damage stays at 25%.
- **C, modest specialization.** Total rates of 13%, 35%, and 25% respectively. **D, cap stress test.** 20%, 50%, and 40%. **E, intermediate tuning.** 15%, 40%, and 30%. All bonuses are additive percentage points. The equipment used to grant them is synthetic.

The reference builds start at levels 3, 5, 10, 15, 25, 27, and 50 with full HP and unspent aptitudes. The controlled matrix uses shared Emporium gear up to the level-10 Sword +6 and Armor +6 pair. Using that pair at later levels isolates natural progression and represents a budget loadout. The separate level-50 merchant check uses Sword +10 and Armor +10. The Signet reproduction uses only the real Architect's Signet and otherwise natural stats. Reference enemy profiles come from Dominion, both Ruins floors including rare, elite, and boss encounters, and all eight hostile Driftwater species. Aquatic rows use the creature's base profile and recurring reward. Fishing setup, contextual gear effects, first-win XP, and loot are outside that matchup model. Synthetic Defense targets share identical other stats.

The trip model fights each current floor's generated ordinary population in tile order at fixed stats. It uses up to eight Lesser Potions before fights when below 75% HP. It measures combat clearance and consumable cost. Movement, caches, optional encounters, levels gained during a trip, retreat, and clear rewards are outside that controlled model. Gold uses the midpoint of Ruins encounter reward ranges, and trip net gold deducts 5 gold per potion actually consumed. The single-fight recovery count models refilling living winners with 10-HP potions. Defeat recovery costs and item sale proceeds are outside these figures.

## Speed and the Signet reproduction

A level-27 Arcanist with the Signet has raw Speed 7, effective Speed 5.92, and a 34.2% opening chance against the level-25 dummy's raw 26 and effective 11.40. Over time the player is due about 0.52 attacks per dummy attack. The 1,000 reproduced fights at Speed 7 were all losses under both rules, with 3.03 player attacks and 5.65 dummy attacks on average. The dummy averaged 1.96 attacks immediately after another dummy attack. Player attack counts were 3 at the 10th, 50th, and 90th percentiles.

| Player raw Speed | Effective Speed | Opening chance | Mean player attacks | Mean consecutive dummy attacks | Fights with Surge at 20% |
| ---------------: | --------------: | -------------: | ------------------: | -----------------------------: | -----------------------: |
|                5 |            5.00 |          30.5% |                2.63 |                           2.33 |                    40.9% |
|                7 |            5.92 |          34.2% |                3.03 |                           1.96 |                    47.7% |
|               10 |            7.07 |          38.3% |                3.61 |                           1.43 |                    53.1% |
|               15 |            8.66 |          43.2% |                4.03 |                           1.05 |                    56.5% |
|               20 |           10.00 |          46.7% |                4.66 |                           0.45 |                    60.7% |

At Speed 7, the baseline produced 287 successful rolls in 3,028 attacks and at least one in 258 fights. The revision produced 585 successes in the same number of attacks and at least one in 477 fights. Every success increased rounded damage and was communicated in this fixture. Extra damage per fight averaged 1.50 and 3.01 respectively. Baseline probability and limited attack opportunities explain the reported experience with this dummy. In a separate deliberately weak Attack Power 1 probe, only 12 of 201 baseline successes added rounded damage and appeared in the log. Under revised rules, 21 of 397 successes added damage and all 397 appeared in the ledger. Its wording distinguishes the two cases.

Natural Speed stays at 5 while dummy raw Speed grows by one per level alongside HP and Attack Power. Even the level-50 merchant pair lost all 1,000 level-50 dummy trials for every class at raw Speed 5. The catalog's combat Speed source is the +2 Architect's Signet, a 15% boss drop. The available Speed budget is small relative to high-level dummy pacing. At level 27 with the controlled weapon and armor pair, the Arcanist won 1.7% against dummy 25 with no accessory, 2.5% with +5 pp Surge, 3.4% with +6 HP, 3.9% with +5 Defense, 4.7% with +2 Attack Power, and 7.1% with +2 Speed. At higher synthetic Speed, the increase in opportunities is clear, but the table does not justify changing the formula, dummy scaling, or player progression. Review accessible Speed gear and the intended difficulty of nominally level-matched dummies separately.

## Defense and specialization

**Piercing Shot.** The 12 Ruins profiles span Defense 0–12. Eight are at Defense 0–3, and the Architect has 6. Aquatic Defense spans 0–16. Penetration provides zero benefit at Defense 0, where Ranger also gives up Precision's critical advantage. At mid-range Defense it frequently changes rounding. At extreme Defense, diminishing returns reduce the payoff again because even the reduced Defense is large relative to the formula's half-saturation constant of 10. Criticals use the same effective Defense and their larger pre-Defense damage makes a rounding difference more likely. For example, 3 Defense becomes 2.25 at base penetration. An attack of 5 rounds to 4 there, while truncating Defense to 2 would incorrectly give 5.

| Synthetic opponent Defense | Level-15 Ranger A wins | B wins | D wins | Mean B added damage per fight |
| -------------------------: | ---------------------: | -----: | -----: | ----------------------------: |
|                          0 |                  99.5% |  99.4% |  99.4% |                          0.00 |
|                          2 |                  97.2% |  97.3% |  97.8% |                          2.82 |
|                         10 |                  57.6% |  70.3% |  86.6% |                          5.52 |
|                         20 |                  10.8% |  19.1% |  49.6% |                          5.60 |
|                         40 |                   0.9% |   0.9% |   5.8% |                          4.08 |
|                        100 |                   0.0% |   0.0% |   0.1% |                          1.92 |

At Defense 20, B's 95% win interval was 16.8–21.7% and D's was 46.5–52.7%. Intermediate 40% penetration won 33.4%. At level 27 against that same synthetic target, all Ranger accessory choices won every trial. Mean HP gave a clearer distinction. +10 pp penetration improved it from 51.27 to 52.81, compared with 53.45 for +2 Attack Power, 52.21 for +5 pp critical chance, and 56.19 for +2 Speed. Penetration can beat equal-sized critical bonuses against armor while flat Attack Power works across target types. The results support 25% base with 50% as a hard cap to test, and modest production increments before tuning high-end gear.

**Iron Resolve.** The 10% base is identical to the accepted behavior. After Defense, 4 damage stays 4 under 10% mitigation and drops to 3 under 20%. A hit already down to 1 stays at 1. At level 10 against the Architect, Vanguard wins went from 997 to 998 out of 1,000 across B and D. Mean remaining HP rose from 20.32 to 23.07 and mean mitigation from 4.05 to 6.80 damage per fight. In the level-27 Defense-20 accessory comparison, Vanguard's mean HP was 53.61 at base, 55.29 with +3 pp mitigation, 55.63 with +2 Attack Power, 58.60 with +5 Defense, and 59.61 with +6 HP. Extra Defense can outperform mitigation as long as it still reduces multiple hits. Against low-damage enemies, the same Defense can move attacks below an Iron Resolve rounding breakpoint. Speed or Attack Power can save more HP by preventing a reply entirely.

**Arcane Surge.** A base 20% activation rate raises expected pre-mitigation damage by 5% on eligible attacks, compared with 2.5% historically. A +5 pp option adds another 1.25% in expectation before rounding. Against synthetic Defense 20 at level 27, mean HP was 50.55 at base, 51.14 with +5 pp Surge, 52.56 with +2 Attack Power, 51.49 with +5 pp critical chance, and 55.58 with +2 Speed. Speed can add an entire action, and critical chance and Attack Power help independent of the Surge roll. Keep 20% base and 40% as the hard cap to test. Modest chance-only modifiers may need a smaller item-budget cost or another useful stat to compete.

## Expedition endurance and rewards

| Level-5 Floor 2 ordinary clear |     A |     B |     C |     D | Mean net encounter gold, B → D |
| ------------------------------ | ----: | ----: | ----: | ----: | -----------------------------: |
| Vanguard                       | 11.1% | 11.1% | 25.5% | 36.9% |                295.59 → 341.70 |
| Ranger                         |  5.0% |  5.6% |  7.6% | 10.7% |                262.35 → 282.20 |
| Arcanist                       |  4.4% |  5.4% |  6.6% | 11.5% |                267.62 → 285.60 |

Vanguard's D clear interval was 34.0–39.9%, versus 9.3–13.2% at B. Level-5 D trips used slightly more potions than B because characters survived long enough to spend them. At level 10, clears were already 99.5–100% at B. Vanguard at D used 5.87 potions on average instead of 6.89 and ended with 33.72 HP instead of 30.99. This would save roughly 5 gold per trip at the modeled price while leaving encounter reward rates unchanged. Ranger and Arcanist saved 0.19 and 0.21 potions respectively at D. All 2,601 standard matchup rows had zero draws. A 1,000-attack draw remains a deterministic regression case.

At level 50 with the real merchant pair against Vortex Hydra, B wins ranged from 98.2% for Arcanist to 99.8% for Vanguard. Mean remaining HP ranged from 58.44 to 62.14. D narrowed the distinction between Vanguard and Ranger in this matchup, at 74.51 and 73.26 HP respectively, while Arcanist reached 65.80 HP. This suggests distinct viable builds under comparable merchant gear. The main balancing concern is stacking high mitigation early, where consecutive encounters amplify small per-hit savings. Keep 20% as a stress-test ceiling and start closer to 13–15% on early gear. Review pricing, slot competition, and threat profiles in R2.7b.3 before making any of the synthetic combinations available.

### Live Floor 2 cross-check

Run `yarn node --import tsx scripts/playtest-v28-balance.ts --mining-current --specials` on both the accepted PR #88 revision and the candidate. Compare the `expeditions` arrays by build ID, supply policy, and seed. Each run contains 4,500 trips through the real expedition, inventory, and reward services. Seeds 28000–28099 cover each build and policy, including optional encounters and retreat. The script's separate direct-simulator outputs retain the fixed historical passives. The table uses only the live expedition rows, where each checkout runs its own active passives.

| Class and level | Trips per revision | Full clears before → after | Defeats before → after | Mean potions before → after | Mean net gold before → after |
| --------------- | -----------------: | -------------------------: | ---------------------: | --------------------------: | ---------------------------: |
| Vanguard 5      |                600 |                    11 → 11 |                33 → 33 |                 6.86 → 6.86 |              244.75 → 244.75 |
| Ranger 5        |                600 |                     4 → 10 |                54 → 70 |                 6.61 → 6.55 |              227.92 → 226.25 |
| Arcanist 5      |                600 |                      6 → 7 |                49 → 48 |                 6.64 → 6.67 |              205.50 → 211.12 |
| Vanguard 10     |                900 |                  456 → 456 |                  5 → 5 |                 6.00 → 6.00 |              396.12 → 396.12 |
| Ranger 10       |                900 |                  404 → 405 |                20 → 20 |                 6.16 → 6.11 |              381.29 → 384.15 |
| Arcanist 10     |                900 |                  368 → 390 |                23 → 20 |                 6.20 → 6.11 |              370.45 → 376.09 |

Net gold includes encounter and discovery rewards and deducts replacement potions and post-trip recovery. Unmodified Vanguard reports matched on all 1,500 trips. Level-5 Ranger cleared more often and also died more often, with a small loss in mean net gold across the mixed policies. Review both early Ranger recovery and completion during manual play. Level-10 Arcanist gained 4.78 XP and 5.64 net gold per trip on average. These are descriptive aggregates across distinct gear and supply policies.

## Compatibility and manual review

The candidate keeps historical Precision reports and class identifiers. Existing saves keep their equipment, progression, fishing records, and expedition state. A saved attack generated by the candidate was read through the PR #88 formatter. It retained the ordinary attack and critical label and omitted Piercing Shot. A saved Precision attack rendered identically with both versions. Equipment changes are evaluated against ownership, level, class, and matching slots for each fight. No catalog expansion or migration is part of this milestone. Future catalog rows with the new modifier names need a compatible rollback build. [Database compatibility](../development/database.md#multi-stat-equipment-migration)

Before accepting the values, play the Signet comparison with the maintainer's full loadout and aptitude allocation, inspect damaging and rounded-away Surge labels during play, and compare the feel of early Floor 2 recovery between classes. The harness uses the known level, dummy, and Signet for the reproduction. Other details of the original player loadout were unavailable.
