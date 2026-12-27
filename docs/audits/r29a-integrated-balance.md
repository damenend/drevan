# R2.9a integrated Ruins balance

**Recommendation for review.** Keep Floor 1 and the existing rewards unchanged. At level 10 with merchant gear and eight Lesser Potions, bypassing the Architect cleared Floor 2 on 297 of 300 trips. Fighting it produced 285 victories but only 161 clears. The extra fight buys XP, loot and a permanent milestone at a real cost in supplies. For manual testing, watch whether players realize they can leave with that win and whether they can judge the value of healing before the fight.

This covers the [balance gate](../planning/ruins-v2-implementation-roadmap.md#r29-gates) on [the #130 merge](https://github.com/damenend/drevan/commit/ae1e52c8c477726626cad4fca4a25b8a24b413d5) with the accompanying analysis changes. Visual and player acceptance, release verification and approval remain open.

## Reproduce the main comparison

Use Node 26.13.1, Yarn 4.18.1 and the [disposable simulation setup and commands](../development/simulations.md#compare-integrated-ruins-trips). The [runner](../../scripts/playtest-v28-balance.ts) creates and seeds temporary SQLite databases and calls the game services. Both reports used catalog digest `40a8cada4803dce38c5605155c8fa1677bd0d8babc9f04839207ffdc6185c231`. The [sample test](../../tests/analysis-tools.test.ts) covers both floors at seed 28000.

- **5,400 attempts.** Use seeds 28000–28099 for each class, level, supply and route policy. Restart the random stream on entry. Matched starts share the same population. Combat and loot can consume different draws later. The 100 seeds are reused across classes and policies.
- **Merchant gear.** Start at the level threshold with full HP, 1,000 gold, a Wayfarer Band, a Shovel, two or eight Lesser Potions and the gear below. Each trip starts with Recall available. No rare gear, purchased upgrades during the trip or optional rare and elite fights.
- **Supplies.** Mine revealed deposits and open the Floor 2 locker on first contact. After each move and any fight, drink until at least 75% of current maximum HP, rounded up. Recall if still below that threshold unless Floor 2 is already complete. A defeat or draw ends the trip. The once-daily Recall limits how often players can repeat this policy.
- **Floor 1 v2.** Sweep all 49 tiles in alternating rows. On the walk back, descend and immediately ascend at the stairs. Count only the first floor for completion. The landing adds one visited Floor 2 tile to the receipt.
- **Floor 2 v5.** Enter directly with a saved unlock. Follow the same depth-first walk over public terrain, including the chamber at tile 48. Skip all special fights or engage only the Architect on reaching it. [Completion](../gameplay/ruins.md#floor-2-terrain-and-interactions) requires 39 squares and eight ordinary victories. There is no Floor 2 clear bonus. Each report includes the route, trip summaries and combat metrics.

| Level | Sword and Armor | Gear cost incl. Band |  HP | Dexterity / Endurance / Luck |
| ----: | --------------- | -------------------: | --: | ---------------------------- |
|     5 | +3              |                  135 |  42 | 2 / 2 / 0                    |
|    10 | +6              |                  335 |  57 | 5 / 4 / 0                    |
|    15 | +6              |                  335 |  72 | 7 / 7 / 0                    |

## Outcomes

Each row covers 300 attempts. Start counts Lesser Potions packed. Triples show **Vanguard / Ranger / Arcanist**, each out of 100. Reach counts trips that made it to the chamber. Fight means intent to engage even when a trip ended early. Every clear coincided with a walkout in this sample.

| Route    | Level | Start | Clears by class | Clear | Exit | Recall | Defeat | Draw | Reach | Boss wins by class |
| -------- | ----: | ----: | --------------- | ----: | ---: | -----: | -----: | ---: | ----: | ------------------ |
| F1       |     5 |     2 | 65/65/63        |   193 |  193 |    107 |      0 |    0 |     — | —                  |
| F1       |     5 |     8 | 100/100/100     |   300 |  300 |      0 |      0 |    0 |     — | —                  |
| F1       |    10 |     2 | 96/95/99        |   290 |  290 |     10 |      0 |    0 |     — | —                  |
| F1       |    10 |     8 | 100/100/100     |   300 |  300 |      0 |      0 |    0 |     — | —                  |
| F1       |    15 |     2 | 100/100/100     |   300 |  300 |      0 |      0 |    0 |     — | —                  |
| F1       |    15 |     8 | 100/100/100     |   300 |  300 |      0 |      0 |    0 |     — | —                  |
| F2 skip  |     5 |     2 | 0/0/0           |     0 |    0 |    296 |      4 |    0 |     0 | —                  |
| F2 skip  |     5 |     8 | 10/3/4          |    17 |   17 |    273 |     10 |    0 |    54 | —                  |
| F2 skip  |    10 |     2 | 1/0/0           |     1 |    1 |    299 |      0 |    0 |     2 | —                  |
| F2 skip  |    10 |     8 | 100/98/99       |   297 |  297 |      3 |      0 |    0 |   299 | —                  |
| F2 skip  |    15 |     2 | 6/3/4           |    13 |   13 |    287 |      0 |    0 |    39 | —                  |
| F2 skip  |    15 |     8 | 100/100/100     |   300 |  300 |      0 |      0 |    0 |   300 | —                  |
| F2 fight |     5 |     2 | 0/0/0           |     0 |    0 |    296 |      4 |    0 |     0 | 0/0/0              |
| F2 fight |     5 |     8 | 0/0/0           |     0 |    0 |    238 |     62 |    0 |    54 | 1/1/0              |
| F2 fight |    10 |     2 | 0/0/0           |     0 |    0 |    300 |      0 |    0 |     2 | 1/0/1              |
| F2 fight |    10 |     8 | 62/43/56        |   161 |  161 |    125 |     14 |    0 |   299 | 98/91/96           |
| F2 fight |    15 |     2 | 1/0/0           |     1 |    1 |    299 |      0 |    0 |    39 | 17/11/11           |
| F2 fight |    15 |     8 | 99/96/90        |   285 |  285 |     15 |      0 |    0 |   300 | 100/100/100        |

- All 1,683 stair round trips preserved the Floor 1 visit, expedition stats, inventory, HP, XP and gold. Completed visits retained their single bonus. The runner also retries the first battle with a stale revision and reconciles each receipt against player and inventory changes.
- Prepared level 5 and 10 results match the [previous numbered-gear comparison](r27b3b-equipment-catalog.md#paired-floor-regression) for clears, defeats and mean potion use and recovery cost at the displayed precision. Level 5 characters can unlock the lower floor early. Even with eight potions only 17/300 cleared it by bypassing the boss. Of 54 who engaged, 52 lost the fight.
- At level 10 with eight potions, 299 reached the chamber. Of 285 winners, 124 recalled and retained the victory. The other recall happened before the chamber. All 14 defeats were against the Architect. The Ranger had eight defeats and 43 clears, worth watching in play. The same 100 starting seeds per class give limited evidence for class tuning.
- Seed 28000 at level 10 gives all three classes a clear on bypass and a victory followed by Recall on engagement. Seed 28021 gives the prepared Ranger a boss defeat. At level 15 all 300 prepared characters won the boss fight and 15 still recalled.

## Resources per attempt

Means include early returns and defeats. HP is the ending value before recovery. Damage accumulates across fights. Used includes potions found en route. Care is the actual Sanctum bill including revival. Restock prices the shortfall from starting stock at five gold each. Net subtracts care and restocking from acquired gold. Materials and gear show potential sale values separately. No items were sold. Initial gear and Shovel purchases are excluded.

| Route    | Level | Start |    HP |   Max | Damage | Used |  Left |     XP |   Gold |  Care | Restock |    Net | Materials |  Gear |
| -------- | ----: | ----: | ----: | ----: | -----: | ---: | ----: | -----: | -----: | ----: | ------: | -----: | --------: | ----: |
| F1       |     5 |     2 | 33.53 | 42.00 |  43.70 | 3.20 |  1.50 | 413.27 | 414.17 |  8.47 |    4.25 | 401.45 |     52.96 | 44.21 |
| F1       |     5 |     8 | 37.01 | 42.00 |  49.10 | 4.01 |  7.42 | 479.50 | 477.75 |  4.99 |    4.67 | 468.10 |     59.48 | 49.45 |
| F1       |    10 |     2 | 48.42 | 57.00 |  32.66 | 2.01 |  3.35 | 474.73 | 473.52 |  8.58 |    0.75 | 464.19 |     58.43 | 51.91 |
| F1       |    10 |     8 | 48.73 | 57.00 |  32.83 | 2.05 |  9.40 | 479.50 | 478.09 |  8.27 |    0.55 | 469.26 |     59.10 | 52.01 |
| F1       |    15 |     2 | 59.42 | 72.00 |  27.02 | 1.20 |  4.17 | 479.50 | 477.12 | 12.58 |    0.05 | 464.50 |     56.22 | 52.89 |
| F1       |    15 |     8 | 59.42 | 72.00 |  27.02 | 1.20 | 10.17 | 479.50 | 477.12 | 12.58 |    0.05 | 464.50 |     56.22 | 52.89 |
| F2 skip  |     5 |     2 | 22.14 | 42.00 |  49.34 | 2.68 |  0.03 | 171.12 | 154.87 | 19.98 |    9.90 | 124.98 |     12.12 |  2.75 |
| F2 skip  |     5 |     8 | 20.96 | 42.00 | 117.91 | 8.81 |  0.19 | 404.05 | 365.11 | 21.34 |   39.08 | 304.69 |     27.59 |  6.05 |
| F2 skip  |    10 |     2 | 36.45 | 57.00 |  55.91 | 2.95 |  0.00 | 301.85 | 273.43 | 20.55 |   10.00 | 242.89 |     20.27 |  4.40 |
| F2 skip  |    10 |     8 | 48.61 | 57.00 |  90.39 | 6.83 |  2.17 | 483.25 | 436.73 |  8.39 |   29.17 | 399.17 |     36.34 |  6.42 |
| F2 skip  |    15 |     2 | 47.89 | 72.00 |  60.03 | 2.99 |  0.00 | 380.05 | 342.77 | 24.11 |   10.00 | 308.66 |     25.04 |  5.87 |
| F2 skip  |    15 |     8 | 59.42 | 72.00 |  77.02 | 5.37 |  3.63 | 483.25 | 435.44 | 12.58 |   21.85 | 401.00 |     36.57 |  6.42 |
| F2 fight |     5 |     2 | 22.14 | 42.00 |  49.34 | 2.68 |  0.03 | 171.12 | 154.87 | 19.98 |    9.90 | 124.98 |     12.12 |  2.75 |
| F2 fight |     5 |     8 | 17.07 | 42.00 | 121.18 | 8.75 |  0.25 | 394.17 | 356.27 | 26.79 |   38.80 | 290.68 |     27.56 |  6.05 |
| F2 fight |    10 |     2 | 36.31 | 57.00 |  56.05 | 2.95 |  0.00 | 302.63 | 274.14 | 20.69 |   10.00 | 243.46 |     20.61 |  4.40 |
| F2 fight |    10 |     8 | 38.73 | 57.00 | 121.43 | 8.60 |  0.40 | 616.90 | 557.40 | 18.69 |   37.98 | 500.73 |     83.02 | 11.35 |
| F2 fight |    15 |     2 | 45.46 | 72.00 |  62.46 | 2.99 |  0.00 | 391.53 | 352.93 | 26.54 |   10.00 | 316.38 |     31.39 |  6.37 |
| F2 fight |    15 |     8 | 58.35 | 72.00 | 104.45 | 7.57 |  1.43 | 633.25 | 569.83 | 13.65 |   32.83 | 523.35 |     86.44 | 11.72 |

Floor 1 remains useful for cash. At level 10, prepared trips netted 469.26 gold against 399.17 on Floor 2 bypass with similar XP. Floor 2 offers Primal Cobalt, Resonant Quartz and specialized equipment. Engaging added 101.56 net gold and 133.65 XP per attempt over bypass, while costing 136 clears on matched seeds. These are returns per trip. Route lengths, player pace and Recall availability matter for repeated play.

Across the main matrix, 628 Architect victories produced 628 Cores and 71 Signets. The [configured Signet chance](../gameplay/ruins.md#floor-2-special-encounters) is 15%. Repeated seeds and shared combat sequences limit inference from the observed drops. Every victory recorded one permanent credit. Bypasses and failed fights gave none.

[Aquatic signature buyback](../../src/db/fishing-v2-encounters.ts) adds a separate incentive to sell surplus drops. At the listed drop rates, selling every awarded signature adds an expected 17.50, 42, 65, 93 and 131.25 gold per eligible victory from Grave Steel Serpent through Vortex Hydra respectively. These figures assume inventory space and exclude encounter frequency, fishing costs and kept items. They contribute zero to the Ruins totals.

## Repeat rewards and route sensitivity

The main runner reuses the first prepared level 10 winner of each class after recovery. Seed 128000 follows seed 28000. The fixture sets gold to 1,000 and potions to 20, heals to full between fights and stops at the rematch. Each second win paid 130 gold, 150 XP and another Core. The inventory held two Cores and the database retained one milestone per character. These three fixtures are outside the trip counts.

A separate one-off [R2.5 follow-up](r25-special-encounters.md) tested 600 two-floor trips. For each class and policy, 25 level 10 characters made two trips each, starting with seeds 28000–28024 and then 128000–128024. Carry progression, recover at Sanctum and reset stock to eight between trips. Account for missing potions at the same unit price. Start on Floor 1, move east twice, descend, then follow either of these paths.

- **Direct** follows Floor 2 tiles `1 2 9 10 11 18 19 26 33 40 41 48`.
- **Sweep** follows the main Floor 2 route from the stair landing through its first arrival at 48. Both routes mine on Floor 2 and open the locker if encountered.

Maintain the 75% threshold on approach. In the top-up case, drink toward full HP at the chamber before engaging. Retrace the path and exit through Floor 1 after a win or if supplies fall short. All 600 reached the chamber. Each row represents 75 characters and 150 attempts. Repeat counts characters who won both trips.

| Route  | Top up | Player HP at boss | First wins | Second wins | Repeat | Net per trip |
| ------ | ------ | ----------------: | ---------: | ----------: | -----: | -----------: |
| Direct | No     |             48.81 |         74 |          66 |     65 |       216.93 |
| Direct | Yes    |             57.00 |         75 |          75 |     75 |       228.91 |
| Sweep  | No     |             48.43 |         70 |          74 |     69 |       482.26 |
| Sweep  | Yes    |             56.79 |         73 |          75 |     73 |       488.70 |

The 282 repeat wins paid 134.90 gold on average, 150 XP each, 282 Cores and 30 Signets. The permanent credit remained unique. Topping up helped on both approaches. The direct route reached the boss quickly but passed up ordinary rewards. This small paired study cannot establish an optimal route or hourly income.
