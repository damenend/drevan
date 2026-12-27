# V2.7 Dominion training audit

**Status.** Measured December 8, 2026, on the V2.7 closeout tree based on `5886459ed4c13d795ad73fb08bdb9a41e0b9e869`. The maintainer accepted retaining the current numbers for V2.8 on December 8, 2026.

## Executive summary

A bare level-1 Unaligned character beat Dummy 3 in all 10,000 full-HP bouts. The fight averaged 6.39 HP lost and 23.61 net gold after a complete Sanctum recovery, compared with 1.33 HP and 8.67 gold against Dummy 1. Difficulty rises sharply with further overreach or low starting HP. The main weakness is how little the early opponent labels communicate about that curve. Dummy 3 also maximized XP and net gold per simulated attack at all six sampled levels with universal gear. The best opponent per paid encounter rose from Dummy 6 to Dummy 11 as the character grew.

Keep training as a low-risk entry to combat and retain current numbers for the candidate. Use the timed sessions to learn whether players actually favor one dummy after navigation, healing and report reading enter the loop. The audit found an incentive worth monitoring and no evidence that existing difficulty or rewards prevent ordinary early play. [Manual Vanguard observation](2026-12-08-v27-integrated-gameplay.md#manual-vanguard-playthrough-december-8-2026) · [Timed session plan](../planning/playtesting.md#timed-activities)

## Current implementation

- Dominion accepts dummy levels 1–100. At dummy level `d`, HP is `10 + 5 × (d − 1)`, Attack Power and Speed are both `d + 1`, and Defense is `floor(d / 4)`. Wins grant `10 × d` in both XP and gold, limited by the supported balance. Losses and draws award zero. The player keeps remaining HP through the report and any level change. [Combat rules](../gameplay/combat.md#dominion-training)
- The early V2 character starts at 25 HP, 10 Attack Power, 5 Speed and 0 Defense. Natural growth adds 3 maximum HP and 1 Attack Power per level. Speed and Defense stay fixed until other bonuses apply. The next level costs `15 × level × (level + 3)` XP. The historical alpha dummy and reward curves predate V2's stronger natural offense and early catalog. Dummy 3 still has zero Defense. Dummy 4 adds a Defense point and its Speed reaches the player's 5 before the curve compresses further Speed gains. These breakpoints help explain the early jump in effort. [V2 progression contract](../planning/character-progression-and-itemization-v2.md#natural-progression-and-combat-statistics) · [Historical alpha balance](balance-playtests.md)
- At level 3 a character can specialize. Vanguard rounds Iron Resolve's 10% incoming mitigation after Defense, so a small hit may be unaffected. Ranger adds five percentage points of critical chance through Precision. Arcanist's Arcane Surge has a 10% chance per attack to add 25% damage. Dexterity supplements critical odds, Endurance changes potion capacity, and Luck affects eligible fishing or Ruins rewards. Dummies lack class passives. [Class passives and aptitudes](../gameplay/character.md)
- Sanctum charges one gold per missing HP. Revival at Sanctum restores 1 HP for up to 10 gold before further healing. Lesser Potions cost 5 gold, start at 10 HP capacity and require positive HP. Damage persists between bouts. [Recovery rules](../gameplay/economy.md#heal)

## Method

The script migrates and seeds an isolated SQLite file, equips owned catalog items through the same production loadout calculation, and resolves each bout through the production simulator. It reuses seeds 1–10,000 for every matchup. Universal Unaligned snapshots at levels 1, 2, 3, 5, 8, and 10 scan all 100 opponents. They use the current universal sword and armor tier and the Wayfarer Band. Focused matchups cover starter injuries, each class with matched universal and specialized weapons at level 3, and defensive and offensive builds later. Each matchup starts at fixed XP and HP, ordinarily full. The matrix contains 694 matchups and 6,940,000 bouts.

Damage columns measure HP removed, excluding overkill. Attack count includes both fighters. Simulated time is the last attack on the combat clock (100 units per interval at Speed 1). Each bout starts with its own seed, and different passives may consume different numbers of draws within that bout. A zero observed loss is a sample result. All sampled draws were zero.

Recovery is an estimate that restores every snapshot to full HP. The Sanctum model assumes enough gold to pay revival and all missing HP. The potion model buys enough Lesser Potions to cover full-capacity increments then pays the cheaper of one potion or Sanctum for remaining HP. Both apply the same revival fee. Starting wounds contribute to recovery cost and are excluded from damage taken. XP and gross gold are equal in these snapshots. The CSV includes both, each recovery cost and net, and expected bouts to the next level using wins required divided by the win rate while keeping the matchup fixed.

## Representative results

All numerical columns after loss rate are means per bout. Gross is both XP and gold before recovery. The two net columns apply the recovery assumptions above.

| Build          | Level | Dummy |  Win % | Loss % | HP left | HP lost | Damage dealt | Attacks | Combat time |  Gross | Sanctum cost | Sanctum net | Potion net |
| -------------- | ----: | ----: | -----: | -----: | ------: | ------: | -----------: | ------: | ----------: | -----: | -----------: | ----------: | ---------: |
| Bare Unaligned |     1 |     1 | 100.00 |   0.00 |   23.67 |    1.33 |        10.00 |    2.66 |       15.99 |  10.00 |         1.33 |        8.67 |       8.67 |
| Bare Unaligned |     1 |     3 | 100.00 |   0.00 |   18.61 |    6.39 |        20.00 |    5.14 |       41.42 |  30.00 |         6.39 |       23.61 |      25.17 |
| Bare Unaligned |     1 |     4 |  99.84 |   0.16 |   11.35 |   13.65 |        25.00 |    7.12 |       56.21 |  39.94 |        13.67 |       26.27 |      31.81 |
| Bare Unaligned |     1 |     6 |  13.90 |  86.10 |    0.36 |   24.64 |        28.68 |    8.58 |       64.40 |   8.34 |        32.39 |      -24.05 |     -14.07 |
| Universal      |     1 |     1 | 100.00 |   0.00 |   28.85 |    1.15 |        10.00 |    2.38 |       12.77 |  10.00 |         1.15 |        8.85 |       8.85 |
| Universal      |     1 |     3 | 100.00 |   0.00 |   25.10 |    4.90 |        20.00 |    4.58 |       35.83 |  30.00 |         4.90 |       25.10 |      25.59 |
| Universal      |     1 |     6 |  98.26 |   1.74 |    8.41 |   21.59 |        34.95 |    9.30 |       72.98 |  58.96 |        21.75 |       37.21 |      46.76 |
| Universal      |     2 |     1 | 100.00 |   0.00 |   32.12 |    0.88 |        10.00 |    1.99 |        8.18 |  10.00 |         0.88 |        9.12 |       9.12 |
| Universal      |     2 |     2 | 100.00 |   0.00 |   30.95 |    2.05 |        15.00 |    2.99 |       19.76 |  20.00 |         2.05 |       17.95 |      17.95 |
| Universal      |     2 |     3 | 100.00 |   0.00 |   29.66 |    3.34 |        20.00 |    3.77 |       27.69 |  30.00 |         3.34 |       26.66 |      26.75 |
| Universal      |     2 |     7 |  80.38 |  19.62 |    6.58 |   26.42 |        39.27 |    9.63 |       71.83 |  56.27 |        28.18 |       28.08 |      40.18 |
| Universal      |     3 |     3 | 100.00 |   0.00 |   32.89 |    3.11 |        20.00 |    3.58 |       25.72 |  30.00 |         3.11 |       26.89 |      26.96 |
| Universal      |     3 |     4 | 100.00 |   0.00 |   28.38 |    7.62 |        25.00 |    5.39 |       39.04 |  40.00 |         7.62 |       32.38 |      34.89 |
| Universal      |     3 |     8 |  44.72 |  55.28 |    1.83 |   34.17 |        40.96 |   10.31 |       75.32 |  35.78 |        39.15 |       -3.37 |      11.41 |
| Universal      |     5 |     3 | 100.00 |   0.00 |   39.56 |    2.44 |        20.00 |    3.02 |       20.04 |  30.00 |         2.44 |       27.56 |      27.57 |
| Universal      |     5 |     5 | 100.00 |   0.00 |   31.52 |   10.48 |        30.00 |    5.83 |       38.30 |  50.00 |        10.48 |       39.52 |      43.79 |
| Universal      |     5 |     6 | 100.00 |   0.00 |   26.89 |   15.11 |        35.00 |    6.55 |       45.51 |  60.00 |        15.11 |       44.89 |      51.06 |
| Universal      |     5 |     8 |  99.47 |   0.53 |   12.36 |   29.64 |        44.98 |    9.35 |       63.90 |  79.58 |        29.69 |       49.88 |      63.50 |
| Universal      |     8 |     6 | 100.00 |   0.00 |   39.17 |   11.83 |        35.00 |    5.42 |       34.25 |  60.00 |        11.83 |       48.17 |      52.85 |
| Universal      |     8 |     8 | 100.00 |   0.00 |   29.67 |   21.33 |        45.00 |    7.27 |       48.39 |  80.00 |        21.33 |       58.67 |      67.89 |
| Universal      |     8 |     9 | 100.00 |   0.00 |   24.03 |   26.97 |        50.00 |    8.29 |       55.50 |  90.00 |        26.97 |       63.03 |      75.33 |
| Universal      |     8 |    11 |  83.85 |  16.15 |   10.49 |   40.51 |        59.13 |   10.05 |       67.46 |  92.23 |        41.97 |       50.27 |      69.38 |
| Universal      |    10 |     8 | 100.00 |   0.00 |   40.20 |   16.80 |        45.00 |    6.19 |       40.86 |  80.00 |        16.80 |       63.20 |      70.09 |
| Universal      |    10 |    10 | 100.00 |   0.00 |   30.27 |   26.73 |        55.00 |    7.83 |       52.28 | 100.00 |        26.73 |       73.27 |      85.50 |
| Universal      |    10 |    11 |  99.76 |   0.24 |   23.41 |   33.59 |        59.99 |    8.88 |       58.14 | 109.74 |        33.61 |       76.13 |      91.63 |
| Universal      |    10 |    15 |   4.63 |  95.37 |    0.24 |   56.76 |        61.44 |   10.32 |       63.60 |   6.95 |        65.34 |      -58.40 |     -32.47 |

Matched level-3 rows use the same armor, band, and no invested points. The three class weapon changes are isolated against the corresponding universal class build. The later offensive Ranger also changes accessory, class and Dexterity together compared with the level-8 baseline.

| Build                               | Level / dummy | Win % | HP lost | Attacks | Sanctum net | Potion recovery cost |
| ----------------------------------- | ------------- | ----: | ------: | ------: | ----------: | -------------------: |
| Unaligned, universal                | 3 / 8         | 44.72 |   34.17 |   10.31 |       -3.37 |                24.36 |
| Vanguard, universal                 | 3 / 8         | 76.41 |   32.02 |   10.90 |       26.99 |                19.73 |
| Vanguard, hammer                    | 3 / 8         | 77.71 |   31.25 |   12.71 |       28.91 |                19.19 |
| Arcanist, universal                 | 3 / 8         | 49.17 |   33.82 |   10.19 |        0.94 |                23.68 |
| Arcanist, staff                     | 3 / 8         | 57.00 |   39.01 |   11.95 |        2.72 |                24.43 |
| Ranger, universal                   | 3 / 8         | 49.52 |   33.80 |   10.20 |        1.27 |                23.65 |
| Ranger, bow                         | 3 / 8         | 68.49 |   32.17 |    9.70 |       19.79 |                20.73 |
| Vanguard, hammer                    | 5 / 8         | 99.73 |   27.40 |   11.19 |       52.36 |                15.01 |
| Vanguard, hammer, Endurance 4       | 5 / 8         | 99.73 |   27.40 |   11.19 |       52.36 |                12.99 |
| Unaligned, universal                | 8 / 11        | 83.85 |   40.51 |   10.05 |       50.27 |                22.86 |
| Ranger, Salvager Charm, Dexterity 7 | 8 / 11        | 90.71 |   34.69 |    8.76 |       64.26 |                19.65 |
| Vanguard, hammer, Dexterity 9       | 10 / 13       | 72.67 |   49.98 |   13.79 |       42.03 |                29.07 |
| Vanguard, Sword +6, Dexterity 9     | 10 / 13       | 94.17 |   45.63 |   10.91 |       76.26 |                24.67 |

## Findings

**Difficulty.** Lower opponents consistently offer cheap recovery. Equal-level opponents are safe at full HP in these snapshots, with more HP management by level 5 and especially level 8. Several dummies above the character can be very safe, particularly at levels 1–3, because V2 offense, equipment and the health buffer put fights across favorable hit-count thresholds. Risk rises farther up the curve. A geared level-1 character against Dummy 4 won all sampled full-HP bouts, but only 40.80% starting at 10 HP. Gear, passives, and starting HP matter more than the level label alone.

**Rewards.** Higher targets pay for the extra damage until defeat or expensive healing overwhelms the payout. For a geared starter, Dummy 6 gives 37.21 Sanctum net versus 25.10 for Dummy 3 at full HP, but from 10 HP Dummy 6 has a 0.02% win rate and loses 38.99 gold per fully recovered bout in the model. At level 8, the baseline's Sanctum net rises from 58.67 at Dummy 8 to 66.45 at Dummy 10, falls to 50.27 at Dummy 11, and turns negative by Dummy 13. This explains how harder bouts can pay well in one range while still feeling less worthwhile for the additional effort. The original alpha observation is qualitative and used different character rules.

**Progression efficiency.** The sweep uses the mean payout per encounter and the payout divided by total simulated attacks. Higher opponents usually lead per encounter. Dummy 3's 30 XP and short battles give it the best XP and Sanctum net per attack across these six universal builds. At level 10, Dummy 3 takes 65 wins for the next level. Dummy 11 takes 18 wins, or about 18.04 bouts at the sampled win rate, with more recovery. This recurring combat-effort advantage could encourage repetition. Fewer encounters can also mean fewer visits and submissions per level. Timed player sessions are needed to compare those incentives.

| Universal level | Best XP per bout | Best Sanctum net per bout | Best XP per attack | Best Sanctum net per attack |
| --------------: | ---------------- | ------------------------- | ------------------ | --------------------------- |
|               1 | D6 (58.96)       | D6 (37.21)                | D3 (6.55)          | D3 (5.48)                   |
|               2 | D6 (59.99)       | D6 (41.19)                | D3 (7.95)          | D3 (7.07)                   |
|               3 | D7 (66.37)       | D6 (41.80)                | D3 (8.38)          | D3 (7.52)                   |
|               5 | D9 (81.91)       | D7 (51.58)                | D3 (9.94)          | D3 (9.13)                   |
|               8 | D10 (99.84)      | D10 (66.44)               | D3 (11.75)         | D3 (10.96)                  |
|              10 | D11 (109.74)     | D11 (76.13)               | D3 (13.44)         | D3 (12.76)                  |

**Build trade-offs.** The three passives already produce distinct outcomes with the same level-3 gear against Dummy 8. Class weapons shift the trade again. The staff raises survival there while taking more damage on average because it raises the health pool and trades away Attack Power. Along the modeled level-5 recovery loop, Endurance 4 lowers estimated cost against Dummy 8 by 2.02 gold per bout through potions. The retained hammer is a viable level-10 choice, though the Sword +6 is faster and wins more of the matched Dummy 13 bouts as higher damage shortens exposure. These results concern training and sit alongside the Vanguard's reported preference for hammer Defense over a full expedition.

## Recommendation and maintainer decision

Retain dummy stats and rewards for V2.8. No numerical adjustment is proposed. The early difficulty labels and Dummy 3 efficiency are limitations worth accepting explicitly for this candidate if the timed sessions preserve a reasonable activity choice. If repeated low-risk training crowds out other activities in actual play, start with a matched replay of the affected dummy tiers and separate dummy-stat effects from payout effects before proposing a change. Defer broader difficulty and reward work until Dominion needs it for its future role. [Dominion direction](../planning/gameplay-philosophy.md#dominion-and-asynchronous-pvp)

**Accepted December 8, 2026.** After completing manual verification, the maintainer accepted the recommendation to retain dummy stats and rewards and carry early difficulty and Dummy 3 efficiency forward for observation. A future balance change requires a separate decision.

## Limitations

The simulations start from fixed snapshots and have no purchase timing, cooldown, UI latency, play preferences, or accumulated wounds beyond the explicit starter comparison. Estimated costs assume funds and convenient healing, and cover one recovery policy with potions. Gear purchase costs, higher-tier consumables, and alternative recovery habits can change realized returns. Attack counts and simulator time are effort proxies. These estimates supply no measured human XP or gold per minute and support no conclusions about later-game player balance or future PvP.

## Reproduce

Run from the repository root with Node 26.13.1 and Yarn 4.18.1. The script writes a CSV header and one row per matchup. It needs the locked dependencies and a writable temporary directory for its database.

```sh
yarn node --import tsx scripts/analysis/dominion-training.ts > /tmp/drevan-dominion.csv
```

[Simulation script](../../scripts/analysis/dominion-training.ts) · [Seeded random stream](../../scripts/fixtures/seeded-random.ts)
