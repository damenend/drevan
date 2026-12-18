# December 17 Fishing V2 approved balance verification

The maintainer approved Common base catch XP from 2 to 3 and Uncommon from 5 to 8. The focused F2.8b.1 trial improved repeat fishing while preserving Rare, Epic and Legendary rewards and the lifetime discovery incentive. The same base XP applies to first and repeat catches. First-catch totals before the XP cap are now 8 Common, 23 Uncommon, 55 Rare, 140 Epic and 350 Legendary.

## Revision and reproduction

[PR #74](https://github.com/damenend/drevan/pull/74) merged at `cfc33a02d26f6b5a820ecda05ef9c19fb169979e`, the verified remote tip of `epic/fishing-v2` at the start of F2.8b.2. The tested candidate used that revision plus the F2.8b.2 patch. Its production catalog source has Git blob `7a7da6742be900ee82d2d92e0eea089ac7282415`.

| SHA-256 digest                         | Value                                                              |
| -------------------------------------- | ------------------------------------------------------------------ |
| F2.8b.1 stock and ecology, both builds | `b1d6cb38fae2497d10014f257d919ce90d581055723efed4d33760b27bb90093` |
| Control including ordinary rewards     | `2f639d53624c8037182e309a5211cbcd7af066b358b574569459fcd8ace9e1a7` |
| F2.8b.2 including ordinary rewards     | `d4103dfde7a2e003f4ab1bb11c7506324189f04f7cf5591f0babe02ea96f7767` |

The historical `catalogDigest` covers item stock and ecology. The new `ordinaryRewardCatalogDigest` also incorporates each ordinary species' bound base XP and the first-catch bonus schedule. The historical report and its evidence are preserved. [F2.8b.1 experiment protocol](2026-12-17-f2-8b-1-fishing-balance-experiments.md#experimental-configurations-and-reproduction)

Run the existing harness with `--experiments` at PR #74's merge revision and at the F2.8b.2 candidate, pointing both at the same disposable, migrated and seeded Fishing V2 database. The harness loads the catalog from each checkout through the production binding and opens the fixture read-only. Compare the original `repeatBonus: 0` and `repeatScope: "common-uncommon"` rows against the new `repeatBonus: 0` rows. The latter use the approved base XP directly. Both runs pair 120 seeds per policy and use seed base `0xf28000`. For the control's reward-inclusive digest, apply the same hash inputs to the original catalog.

## Progression

Each cell is mean credited XP divided by mean casts, shown as fresh Journal / established Journal. The implemented catalog matches the historical focused candidate across all 14 cohorts, including the reported distributions and next-level counts.

| Policy                      | Historical control | Focused candidate | Updated catalog |
| --------------------------- | -----------------: | ----------------: | --------------: |
| Bare Nexaris, level 1       |        3.38 / 1.38 |       3.89 / 1.90 |     3.89 / 1.90 |
| Reinforced Sea, level 6     |        3.51 / 2.65 |       4.04 / 3.18 |     4.04 / 3.18 |
| Thermal Ray, level 6        |        3.46 / 1.45 |       3.70 / 1.69 |     3.70 / 1.69 |
| Aether Whale, level 6       |        2.55 / 1.40 |       2.82 / 1.66 |     2.82 / 1.66 |
| Cinder Minnow, level 1      |        8.24 / 6.82 |       8.53 / 7.11 |     8.53 / 7.11 |
| Ferrite with Chum, level 40 |        6.85 / 5.79 |       7.10 / 6.05 |     7.10 / 6.05 |
| Hydra with Chum, level 50   |        6.28 / 5.63 |       6.55 / 5.91 |     6.55 / 5.91 |

The rerun gives 5.90565 XP per cast for established Hydra with the focused candidate. The historical prose table printed 5.92.

- **Early levels.** Bare Nexaris reached level 2 in 88 → 103 of 120 fresh sessions and 18 → 50 established sessions. Commercial Sea reached level 7 in 119 → 120 fresh sessions and 99 → 120 established sessions.
- **Hunting.** Both Cinder cohorts reached level 2 in every run. Earlier leveling shifted mean healing costs from 74.58 to 74.36 gold in fresh sessions and 75.22 to 75.55 gold with established histories. The legendary Chum cohorts reached no new level in 360 casts. Longer budget-limited hunts can also change wins, costs and cast counts as XP feeds into later fights.
- **Pacing.** The 60–75% target remains a hypothesis. F2.8b.1's assumed timings put the approved commercial candidate near 61–63% of the prepared Ruins pace and about 23% of the slower modeled Dominion case even with fast fishing. Actual rates await timed play. The Dominion gap alone does not warrant an XP increase.

## Verification

- The bound catalog comparison found the seven approved species-level XP changes across 15 ordinary species. Seeded item rows, discovery bonuses, habitat and depletion data, bait and tackle effects, hostile and peaceful profiles, and drop settings matched. In 6,732 ecology analyzer rows, only the ordinary expected-XP column changed. Fixed aquatic matchups, signature comparisons, and Dominion results matched the control.
- Production-catalog tests check catch receipts, cumulative saved XP, and Journal progression for all five rarities. Duplicate and concurrent cast tests check that replay never awards again. A single disposable save was opened in the old, new, and old revisions in sequence without reseeding. The new revision replayed an old 2 + 5 XP discovery, awarded 3 XP for the next catch, and replayed it without a second award. The prior revision replayed that 3 XP receipt and continued at 2 XP per new repeat catch. The Journal count, saved XP and database integrity reconciled after each switch.
- On Node 26.13.1 and Yarn 4.18.1, the strict harness type check, `yarn build`, and `yarn check` passed. The repository suite passed 229 tests and skipped the platform-specific installed `flock` test. The compiled production runtime suite passed all four checks, including character and session persistence. `yarn test:a11y` passed 104 scans and interaction checks, including the signed-in fishing journey, on Chromium 159.0.8154.108 and axe-core 4.14.1.
- **Release compatibility.** The reward change needs no seed refresh, migration or session reset on an existing Fishing V2 database. The controlled-release policy still applies because `src/db/` and `scripts/` are protected. F2.9 owns the full Fishing V2 rollout, including the initial catalog refresh and rehearsal against the live release and a paired game/session backup. [Deployment eligibility](../development/deployment-automation.md#deployment-eligibility)

## Maintainer dispositions

| Disposition                | Decision                                                                                                                                                                                                                                                                                                                 |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Approved                   | Common and Uncommon base catch XP increases.                                                                                                                                                                                                                                                                             |
| Retain                     | Rare, Epic and Legendary catch XP, discovery XP, aquatic enemy stats, frenzy modifiers, bait prices and effects, rod and hook modifiers, encounter and signature drop probabilities, habitat eligibility, abundance and depletion, and legendary hunting economics.                                                      |
| Pending manual playtesting | Do Cinder Minnow and Illusion Fang victory payouts support entry and sustainable repeat income? Do Ferrite Carapace and Vortex Hydra Helm change preparation or combat decisions? What XP and net gold per active minute do fishing, Dominion and Ruins pay? How does pursuing a rare specimen feel through a dry spell? |
| Deferred                   | Signature equipment duplicate disposal and broader Dominion progression and economic balance.                                                                                                                                                                                                                            |

Use the [F2.8c manual checklist](../planning/fishing-v2-f2-8c-playtest-checklist.md) for the pending decisions and hands-on accessibility.
