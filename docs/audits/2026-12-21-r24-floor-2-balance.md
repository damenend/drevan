# R2.4 Floor 2 ordinary encounter balance

**Status.** Accepted in [PR #83](https://github.com/damenend/drevan/pull/83) at `6884a22e3479c6651db26ffe261098aee3d8fbd1`. The [Ruins guide](../gameplay/ruins.md#floor-2-ordinary-enemies) owns the implemented roster and rewards. The [R2.1 baseline](2026-12-21-r21-ruins-baseline.md) owns the original Floor 1 comparison.

## Reproduce the assessment

Run the harness from the repository root with Node 26.13.1 and Yarn 4.18.1. Each invocation migrates and seeds a disposable SQLite database. The output is a seed message followed by one JSON line.

```sh
yarn node --import tsx scripts/playtest-v28-balance.ts --floor-2 > /tmp/drevan-r24-floor2.jsonl
yarn node --import tsx scripts/playtest-v28-balance.ts --ruins-only > /tmp/drevan-r24-floor1.jsonl
```

- Floor 2 uses seeds 28000–28099 for each of 12 builds and two supply policies, for 2,400 integrated expeditions. It also runs 500 full-HP fights per build and enemy using seeds 28000–28499, for 36,000 isolated fights.
- All builds start at minimum XP for their level with 100 gold and full HP. The R2.1 class loadouts use Bulwark Hammer, Patrol Longbow, or Resonant Staff. The shared merchant alternatives use Sword +6 at level 10 and Sword +3 at level 5. Both sets use Wayfarer Band and Armor +6 or +3 for their level. Catalog prices total 240 or 335 gold at level 10 and 140 or 135 at level 5, before potion purchases. All builds are available from merchant stock.
- Both policies invest five ranks in Dexterity and four in Endurance at level 10, or two in each at level 5. Light starts with two Lesser Potions and prepared starts with eight. Both drink until at least 75% HP between moves and Recall when below that threshold and out of potions before clearing. They open the locker on first reaching it. Neither policy spends newly earned aptitude points.
- The fixture grants the permanent unlock, then enters Floor 2 through the real entry action. It walks the visible terrain in depth-first order, taking cardinal moves and backtracking through visited squares. It never routes using concealed encounters or discoveries. Cleared trips return to the checkpoint along the route and exit. The harness checks movement revisions, reward and inventory totals, and HP against the saved summary.
- Recovery uses Sanctum's actual post-trip healing and revival charges. Replacement cost subtracts five gold per potion needed to restore starting stock after any found potion. Gold and replacement net exclude resale, equipment purchases, and the time to travel or buy supplies.

## Initial profiles and rationale

| Enemy                |  HP | Attack Power | Speed | Defense | Design                                                               |
| -------------------- | --: | -----------: | ----: | ------: | -------------------------------------------------------------------- |
| Resonance Drone      |  23 |            7 |    12 |       1 | Several quick low-damage attacks, vulnerable to a strong opening hit |
| Corrupted Researcher |  31 |            9 |     7 |       3 | Generalist for comparison                                            |
| Ferrite Sentinel     |  40 |            8 |     4 |      12 | Armor and HP extend the fight despite a slower attack interval       |
| Ruptured Specimen    |  32 |           12 |     6 |       2 | Heavy hits with a late increase to 15 Attack Power                   |
| Containment Wraith   |  28 |           10 |     8 |       2 | Ordinary damage spikes via 15% critical chance                       |
| Hemovore             |  36 |            9 |     6 |       4 | Up to 4 HP per heal, paid for through a longer fight                 |

The first measured profiles cleared the level 10 viability target with merchant equipment for every class. The candidate retains those measured values, the proposed weights and count, and the requested ability percentages. The class-weapon Arcanist's lower expedition clear rate remains a loadout choice to review during itemization.

## Expedition results

Each row contains 100 level 10 trips. Clear and Recall are trip counts. The remaining columns are per-trip means. Every clear ended in a walkout. There were no defeats or draws at level 10.

| Build             | Policy   | Clear | Recall | HP lost | Potions |  Gold |    XP | Recovery gold | Net after recovery and restock |
| ----------------- | -------- | ----: | -----: | ------: | ------: | ----: | ----: | ------------: | -----------------------------: |
| Vanguard class    | Light    |     0 |    100 |    57.3 |     3.0 | 247.8 | 275.1 |          21.9 |                          216.0 |
| Vanguard class    | Prepared |    98 |      2 |   100.2 |     7.6 | 434.6 | 482.6 |           9.3 |                          392.4 |
| Vanguard merchant | Light    |     1 |     99 |    57.1 |     3.0 | 286.2 | 317.0 |          21.3 |                          254.9 |
| Vanguard merchant | Prepared |    99 |      1 |    87.0 |     6.5 | 436.3 | 483.2 |           8.5 |                          400.1 |
| Ranger class      | Light    |     0 |    100 |    57.3 |     2.9 | 239.9 | 266.2 |          22.2 |                          207.8 |
| Ranger class      | Prepared |    91 |      9 |   104.4 |     7.9 | 433.4 | 480.9 |           9.4 |                          389.5 |
| Ranger merchant   | Light    |     1 |     99 |    56.6 |     3.0 | 273.5 | 302.6 |          21.1 |                          242.4 |
| Ranger merchant   | Prepared |    99 |      1 |    92.1 |     6.9 | 436.5 | 483.2 |           9.2 |                          397.8 |
| Arcanist class    | Light    |     0 |    100 |    60.3 |     2.9 | 220.3 | 244.0 |          25.4 |                          184.9 |
| Arcanist class    | Prepared |    68 |     32 |   117.7 |     8.6 | 430.4 | 477.4 |          14.7 |                          377.8 |
| Arcanist merchant | Light    |     0 |    100 |    57.2 |     3.0 | 272.9 | 304.0 |          21.6 |                          241.3 |
| Arcanist merchant | Prepared |   100 |      0 |    91.1 |     6.9 | 434.0 | 483.2 |           8.3 |                          396.2 |

Level 10 won all 7,631 attempted encounters. Retreat with depleted supplies accounted for all 643 incomplete trips. Level 5 cleared 0 of 600 light trips and 29 of 600 prepared trips, with 32 defeats, 1,139 Recalls, and no draws across both policies. All 18,000 isolated level 10 fights were wins. Level 5 lost 13 of 18,000 isolated fights. A high chance of winning one fresh fight can coexist with frequent retreat over a full route.

## Encounter and build differences

The following rows pool the level 10 expeditions. The critical percentage divides critical hits by enemy attacks. Mean HP lost includes bursts and normal damage.

| Enemy                | Fights | Enemy attacks per fight | HP lost per fight | Enemy criticals |
| -------------------- | -----: | ----------------------: | ----------------: | --------------: |
| Resonance Drone      |  1,913 |                    1.84 |              7.32 |           5.08% |
| Corrupted Researcher |  1,653 |                    2.47 |             12.50 |           4.87% |
| Ferrite Sentinel     |  1,378 |                    2.79 |             11.99 |           5.12% |
| Ruptured Specimen    |    987 |                    2.41 |             17.38 |           4.37% |
| Containment Wraith   |    858 |                    2.16 |             12.07 |          14.28% |
| Hemovore             |    842 |                    3.55 |             17.94 |           4.01% |

Frenzy activated in 861 of 987 Specimen fights (87%). Regeneration activated in all 842 Hemovore fights, for 2,235 heals and 8,940 HP restored. The fast Drone scheduled attacks more often per unit of combat time, but low HP ended its fights sooner. The Sentinel's armor extended fights enough to land more attacks despite its lower Speed. All player builds had Speed 5, so these observations compare opponent profiles and cannot isolate a player Speed change.

The Vanguard's class weapon trades six Attack Power for seven Defense at level 10. In isolated Sentinel fights it took 13.05 damage per fight with the Hammer versus 10.71 with the Sword at the same Speed. The Arcanist's Staff trades six Attack Power for six extra HP. Against the Specimen, it took 21.32 damage on average with the Staff versus 17.03 with the Sword. During an expedition, faster kills often saved more healing than these defensive gear bonuses. Dexterity and Endurance were held constant across the paired loadouts.

## Floor 1 comparison

The accepted R2.3 commit `d3749a9941f8cd5ce4029e7e3b7ce0b3deabf309` and the R2.4 candidate produced byte-identical Ruins-only results. That includes the 1,500 trips, isolated comparisons, and seeded item catalog. Floor 1 places 12 encounters in 47 eligible tiles (25.5%) versus eight in 35 (22.9%) on Floor 2. The Floor 1 prepared level 10 class builds took about 2.9–3.5 HP per encounter and 35–42 HP per trip. Floor 2 prepared class builds took about 12.6–14.9 HP per encounter and 100–118 HP per trip. The two harness modes differ in potion and aptitude policies, and the smaller Floor 2 encounter count makes per-encounter damage the clearer comparison.

## Limits and follow-up

The runs model direct entry after unlock, one available Recall per character, ordinary fights, and one deterministic terrain order. They omit the HP and supplies spent reaching Floor 2 from Floor 1, repeated same-day economy, the time to earn gear, and real player navigation. The Wraith's burst risk and rare sequences need more seeds and human testing. R2.7 should review the Staff tradeoff and ordinary material rewards. R2.9 should verify economy and recovery across repeat visits, after rare encounters and the optional boss are in place.
