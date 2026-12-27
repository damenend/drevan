# R2.5 special encounter balance

**Status.** Seeded implementation evidence for maintainer review. [The Ruins guide](../gameplay/ruins.md#floor-2-special-encounters) owns the live profiles and rates. [R2.4](2026-12-21-r24-floor-2-balance.md) supplies the accepted ordinary reference.

## Reproduce

Use the R2.5 checkout at `b582a3b` with Node 26.13.1 and Yarn 4.18.1. See the [mining audit](r26-mining.md#reproduce) for the equivalent PR snapshot. The harness migrates and seeds a disposable SQLite database. Each invocation writes a seed message followed by a JSON record. Run the Floor 1 command on both R2.5 and R2.4 merge commit `6884a22e3479c6651db26ffe261098aee3d8fbd1` for comparison.

```sh
yarn node --import tsx scripts/playtest-v28-balance.ts --specials > /tmp/drevan-r25-specials.jsonl
yarn node --import tsx scripts/playtest-v28-balance.ts --signet-only > /tmp/drevan-r25-signet.jsonl
yarn node --import tsx scripts/playtest-v28-balance.ts --ruins-only > /tmp/drevan-r25-floor1.jsonl
```

- Run 500 isolated bouts per build and opponent with seeds 28000–28499. All enemies get a full-HP comparison. The boss also gets 75%, 50%, and 25% starting HP, rounded down. The complete special mode measures 90,000 bouts including ordinary comparisons.
- Run 100 integrated Floor 2 trips per build and policy with seeds 28000–28099. The complete special mode runs 4,500 trips. Reuse the R2.4 merchant and class loadouts with two Dexterity and two Endurance ranks at level 5, or five Dexterity and four Endurance ranks at level 10. The Signet build exchanges the merchant build's Wayfarer Band for the Signet at level 10.
- Direct entry uses the permanent floor unlock. Trips explore the visible terrain in depth-first order, pick up the locker potion, and heal toward 75% HP between moves. Light starts with two potions. Prepared and optional start with eight. The first two bypass every special. The optional policy engages each special it discovers when it reaches the square. Trips Recall if still below the healing target with no potions left before clearing. Survivors who finish the route return to the entrance and walk out.
- The report records outcomes and mean HP lost, gold, XP, successful loot, and supply and recovery costs. Integrated recovery uses Sanctum's actual prices. Replacement counts five gold per Lesser Potion below the trip's starting stock. Gold excludes resale and equipment costs.

## Encounter profiles

The proposed combat profiles and rewards are retained. At full HP the rare is close to ordinary difficulty, the elite costs roughly eight more HP than the rare at level 10, and the boss costs another 15 HP on average. Counts below pool the six merchant and class builds at each level. Each row represents 3,000 bouts. No draws occurred.

| Enemy                     | Level 5 wins | Level 5 defeats | Mean HP lost | Level 10 wins | Level 10 defeats | Mean HP lost |
| ------------------------- | -----------: | --------------: | -----------: | ------------: | ---------------: | -----------: |
| Phasebound Wraith         |        2,993 |               7 |        21.58 |         3,000 |                0 |        13.94 |
| Ferrite Overseer          |        2,847 |             153 |        32.68 |         3,000 |                0 |        21.54 |
| The Containment Architect |          259 |           2,741 |        42.62 |         2,974 |               26 |        36.51 |

The table gives the Architect win percentage over 500 bouts per cell. All other outcomes were defeats. Full-HP level 10 merchant builds won at least 99.8% of bouts. The difference between full and 75% HP supports keeping the decision to heal or retreat with the player.

| Level and gear      | Class    | Full HP | 75% HP | 50% HP | 25% HP |
| ------------------- | -------- | ------: | -----: | -----: | -----: |
| 5 merchant          | Vanguard |   17.2% |   0.6% |     0% |     0% |
| 5 class             | Vanguard |   10.4% |   0.6% |     0% |     0% |
| 5 merchant or class | Ranger   |    7.8% |   0.2% |     0% |     0% |
| 5 merchant          | Arcanist |    6.8% |   0.2% |     0% |     0% |
| 5 class             | Arcanist |    1.8% |   0.2% |     0% |     0% |
| 10 merchant         | Vanguard |   99.8% |  91.2% |  32.2% |     0% |
| 10 class            | Vanguard |    100% |  82.8% |  12.6% |     0% |
| 10 merchant         | Ranger   |   99.8% |    80% |    18% |   0.2% |
| 10 class            | Ranger   |     97% |  59.6% |   7.6% |     0% |
| 10 merchant         | Arcanist |    100% |  82.4% |  22.8% |   0.2% |
| 10 class            | Arcanist |   98.2% |  59.2% |   4.2% |     0% |

## Expedition outcomes

Prepared merchant bypass completion was 100% Vanguard, 99% Ranger, and 98% Arcanist, within two percentage points of the 99%/99%/100% R2.4 reference. All 2,400 mandatory fights in these three cohorts were wins. The two Arcanist Recalls followed supply exhaustion. The boss remains walkable without a fight.

Each row pools 600 trips with the six merchant and class builds. Trips that cleared walked out. Values in the final six columns are per-trip means. No policy produced draws.

| Level | Policy   | Clear | Recall | Defeat | HP lost | Potions used |   Gold |     XP | Recovery gold | Replacement gold |
| ----: | -------- | ----: | -----: | -----: | ------: | -----------: | -----: | -----: | ------------: | ---------------: |
|     5 | Light    |     0 |    593 |      7 |   49.64 |         2.67 | 146.74 | 162.42 |         20.43 |             9.95 |
|     5 | Prepared |    26 |    546 |     28 |  118.80 |         8.80 | 346.49 | 384.17 |         22.44 |            39.00 |
|     5 | Optional |     0 |    503 |     97 |  119.50 |         8.60 | 336.65 | 373.37 |         26.34 |            38.11 |
|    10 | Light    |     0 |    600 |      0 |   56.96 |         2.93 | 255.44 | 282.78 |         21.84 |            10.00 |
|    10 | Prepared |   555 |     45 |      0 |   99.24 |         7.44 | 434.75 | 482.07 |          9.92 |            32.22 |
|    10 | Optional |   139 |    419 |     42 |  132.02 |         8.81 | 552.10 | 612.00 |         26.95 |            39.04 |

The optional level 5 policy won 3,661 fights and lost 97. It awarded 62 Shards, 42 Ferrite, two Cores, and one Signet. At level 10 it won 5,267 fights and lost 42, all at the boss. It awarded 84 Shards, 76 Ferrite, 481 Cores, and 66 Signets. The three selected merchant characters who had already won beat the boss again at seed 128000, using a full heal and a 20-potion reserve. Each received a Core and 150 XP, earned 142/142/122 gold, and retained exactly one prerequisite row.

Over 10,000 independently generated visits with seeds 28000–37999, 5,832 had neither random special, 658 had rare only, 3,139 had elite only, and 371 had both. That is 10.29% rare, 35.10% elite, and 3.71% both, compared with the expected 10%, 35%, and 3.5%.

## Signet comparison

Swapping the Wayfarer Band for the Signet changes the level 10 merchant build from 57 to 52 maximum HP and from 5 to 7 Speed. At full HP, each class loses roughly 3–5 less HP per boss bout. Speed reduces damage taken over the full route too. The Signet builds cleared all 300 prepared bypass trips. In the optional policy, the Signet increased clears from 115 to 252 across the three merchant cohorts. Recovery and supply costs fell even with more optional fights completed.

| Class    | Boss wins at full HP | Boss wins at 75% HP | Boss wins at 50% HP | Boss wins at 25% HP | Optional clears | Recall | Defeat | Mean HP lost | Mean potions | Mean recovery gold | Mean replacement gold |
| -------- | -------------------: | ------------------: | ------------------: | ------------------: | --------------: | -----: | -----: | -----------: | -----------: | -----------------: | --------------------: |
| Vanguard |                 100% |               97.2% |               36.8% |                0.2% |              95 |      5 |      0 |       104.11 |         7.94 |               8.83 |                 34.70 |
| Ranger   |                99.8% |               90.8% |               23.4% |                0.2% |              79 |     20 |      1 |       110.56 |         8.26 |              11.53 |                 36.30 |
| Arcanist |                 100% |               91.2% |               22.4% |                0.2% |              78 |     19 |      3 |       109.53 |         8.07 |              12.96 |                 35.35 |

Boss percentages use 500 bouts per cell. Optional trip counts use 100 trips per class. The first audit pass exposed that the shared stat calculation ignored the catalog's Speed effect. The final comparison uses the registered modifier and verifies that equipped Speed reaches 7. All other measured builds retain their prior results.

## Floor 1 regression

All 1,500 Ruins-only trips and isolated combat comparisons match R2.4 after comparing item identities by name. The only catalog differences are the four new rewards and numeric IDs assigned to some existing items on fresh initialization. Existing databases keep their IDs when seeding. The 1,500 trips had identical combat, supplies, exploration, rewards, and retreat results.

## Limits and follow-up

The integrated policy starts on Floor 2 after the staircase unlock. It does not charge the cost of discovering the stairs on Floor 1. It models one fixed route and one potion policy per scenario. The rematch spot checks use extra supplies to exercise persistence with predictable recovery. Route and production tests also cover real staircase travel, legacy saves, and continued play after a process restart. Human navigation, long-run farming behavior, and resale value remain open. Material sell prices are provisional at 25 gold for the Shard, 15 for Ferrite, and 50 for the Core. The Signet sells for 50 gold.

R2.7 should review sale values and the Signet's Speed trade-off against other accessories. R2.9 should compare boss-first routes and higher starting HP policies across two-floor trips, and measure repeat-victory income over multiple expeditions.
