# V2.7 integrated gameplay verification

**Status.** Local automated playthrough and browser checks passed. Full-session player judgment, physical-phone and assistive-technology checks, and maintainer candidate review remain pending. The gameplay baseline is `b10ec9522445f6ec4b59727dde4c6c2bb902155a`, the V2.6 merge. The verification branch adds a reproducible playthrough and touch-emulation checks.

## Fresh character progression

The [playthrough script](../../scripts/playtest-v2-integrated.mjs) creates and seeds a disposable SQLite game. All character changes go through normal signed-in gameplay routes, with Admin disabled. The script reads saved state to reconcile results. It uses seeded rolls and a predetermined Floor 1 sweep, with no advance knowledge of enemy or cache locations.

The main character starts Unaligned, buys the level-1 weapon, armor, and Wayfarer Band for 75 gold, spends the first Aptitude Point at level 2, and chooses Ranger at level 3. Patrol Longbow and Armor +2 cost 85 gold together. The character fits the level-4 armor upgrade while keeping the longbow, then buys both universal slots at levels 6, 8, and 10.

| Level | Lifetime XP | Weapon         | Armor    |  HP |  Gold | Dominion bouts to date |
| ----: | ----------: | -------------- | -------- | --: | ----: | ---------------------: |
|     1 |           0 | Sword +1       | Armor +1 |  25 |    50 |                      0 |
|     2 |          60 | Sword +1       | Armor +1 |  33 |    98 |                      6 |
|     3 |         210 | Patrol Longbow | Armor +2 |  36 |   179 |                     11 |
|     4 |         740 | Patrol Longbow | Armor +3 |  39 |   689 |                     11 |
|     6 |       1,540 | Sword +4       | Armor +4 |  45 | 1,264 |                     25 |
|     8 |       3,430 | Sword +5       | Armor +5 |  51 | 2,601 |                     50 |
|    10 |       6,390 | Sword +6       | Armor +6 |  57 | 4,615 |                     81 |

The level-3 row includes fishing sales and stocking 12 Lesser Potions. The level-4 row includes both expeditions and recovery. Training accounted for 5,860 XP and 5,860 gold, with 285 gold spent on 57 replacement potions and 803 gold spent at Sanctum. The other 530 XP came from the two trips. The Ranger won all 81 scheduled bouts. After each fight the script healed to full, preferring a Lesser Potion from level 4 onward when at least 10 HP was missing. The training opponent was Dummy 1 at level 1, then one level above the character through a cap of Dummy 10.

Two other fresh characters reached level 3 through training and bought their class weapons. Vanguard equipped Bulwark Hammer and reached 36 maximum HP with the Wayfarer Band. Arcanist equipped Resonant Staff and reached 42 maximum HP after a separate heal. Both won the one Dummy 4 bout used to verify their loadouts. The existing class tests cover switching and ineligible equipment, and the [V2.6 matched comparison](../planning/character-progression-and-itemization-v2.md#v26-early-catalog-comparison) measures each weapon in more fights.

## Floor 1 and respec

After choosing Ranger, the character reset freely from Dexterity to rank 2 Luck, used **Cast net**, and sold 40 fish for 83 gold, including three Astral Koi. They reset again to Dexterity 1 and Endurance 1 before entering The Ruins. The server rejected the in-expedition reset and rejected replays of successful aptitude confirmations.

The first expedition covered 49 tiles, defeated all 12 enemies, found both caches, and returned through the entrance after 60 moves. The script used a Lesser Potion when HP fell below 70% of maximum. Five potions restored 55 HP, and the lowest observed surviving HP was 19. The expedition report includes 490 XP, 507 gold, four Lesser Potions acquired, and the floor-clear bonus. The test replayed the first victory's submitted revision and verified no additional XP or items. The return summary recorded 35 of 39 HP. Material sales added 17 gold and Sanctum cost 4, for a net coin gain of 520. The character kept the hammer, two longbows, and Armor +2, and ended with one fewer potion than at entry.

The second trip used Recall after one victory rather than continuing the floor. It recorded eight explored tiles, 40 XP, 45 gold, and a 5-gold recovery cost. The exit and Recall paths each produced the corresponding saved summary.

## Activity comparison

The starter fixtures begin at level 1 with the same Sword +1 and Armor +1. In each training fixture the character fought 12 bouts and healed to full at Sanctum between bouts. The fishing fixture used 50 line casts and sold its catches. The level-3 Ranger sweep used different gear and preparation and appears separately.

| Activity                          | Results                    |  XP | Gold before recovery or sales | Sales | Sanctum cost | Net coin |
| --------------------------------- | -------------------------- | --: | ----------------------------: | ----: | -----------: | -------: |
| Dummy 1, seed 2701                | 12 wins                    | 120 |                           120 |     0 |           19 |      101 |
| Dummy 4, seed 2702                | 12 wins                    | 480 |                           480 |     0 |          110 |      370 |
| Line fishing, seed 2703           | 36 fish, 14 empty casts    |   0 |                             0 |    46 |            0 |       46 |
| Prepared Floor 1 sweep, seed 2704 | 12 wins, 49 tiles explored | 490 |                           507 |    17 |            4 |      520 |

The sweep's coin figure treats carried potions as inventory, with the net potion draw recorded above. Training incurred more healing at Dummy 4 and still gave the stronger coin and XP result in these samples. The Ranger ended level 10 with enough coin to buy each tested upgrade upon reaching its level. A fresh fishing day can fund gear or supplies without changing XP or exposing the character to a recovery bill. Free resets let the scripted Ranger take the Luck benefit for fishing and then specialize for the expedition on the same day.

These are fixed-policy samples on loopback, with one seed per activity. Request counts and runtime measure the fixture. Comparing player time, defeat risk, willingness to reset, or long-term economic balance needs human sessions with matched gear, recovery, and recording intervals.

## Persistence and browser verification

- `yarn check` passed 129 tests on Node 26.13.1 and Yarn 4.18.1. Coverage includes permissions, guarded expedition actions, stale submissions, equipment eligibility and buyback, repeated catalog refreshes, and save migration.
- `yarn build` and the compiled production test passed. The production fixture verifies a saved character, aptitude allocation, active expedition, and signed-in session across process restart and catalog refresh.
- `yarn test:a11y` passed 83 scans with Chromium 159.0.8154.6 and axe-core 4.14.1. Existing cases exercise keyboard checkout, aptitude review and reset, expedition feedback, forced colors, and large-text sale reflow. The [V2.0 inventory finding](../planning/playtesting.md#v20-mobile-item-table-check) was revisited with Chromium mobile touch emulation at 390 × 844 and 844 × 390. Inventory and sale displayed the long-name fixture, and a touch tap paginated merchant weapons. Each of the three pages fit its viewport in both orientations.

## Maintainer session and candidate gate

- Play a fresh character without Admin adjustments. Record the first class and aptitude choices, one ordinary expedition that ends in a retreat, and an attempt to clear the floor. Compare spending, supplies, and decision time with the scripted run.
- Compare short, matched training and fishing sessions. Record when the riskier dummy is worth selecting and whether players switch aptitudes before each activity. Recheck the pace to earning and buying levels 8 and 10 gear before revisiting prices or XP.
- On a physical phone, check the inventory and both Emporium views with portrait and landscape orientation, enlarged text, and a long item name. Check actual screen-reader feedback for allocation, checkout, and map movement. The recorded touch pass uses emulation.
- Record the maintainer's disposition of material findings and whether to select a V2.8 candidate. The first-time Floor 1 observation remains tracked separately in [milestone 6b](../planning/roadmap.md#6b-verify-floor-1-exploration-and-reduced-markers-medium).

## Reproduce

From the repository root with the pinned Node and Yarn versions:

```sh
yarn node --import tsx scripts/playtest-v2-integrated.mjs
yarn check
yarn test:a11y
yarn build
DREVAN_TEST_COMPILED=1 yarn node --import tsx --test tests/production-runtime.test.ts
```
