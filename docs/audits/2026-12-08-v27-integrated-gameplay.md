# V2.7 integrated gameplay verification

**Status.** V2.7 closed on December 8, 2026. The maintainer accepted the automated findings, reported a fresh level 1–10 Vanguard playthrough, completed follow-up manual verification, and accepted the Dominion audit disposition. The automated gameplay baseline is `b10ec9522445f6ec4b59727dde4c6c2bb902155a`, the V2.6 merge. [Manual playthrough](#manual-vanguard-playthrough-december-8-2026) · [Closeout and readiness](#maintainer-session-and-candidate-gate)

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

The sweep's net coin excludes the value of consumed inventory. The potion draw and retained equipment are recorded above. Dummy 4 outperformed Dummy 1 and baseline fishing in the recorded XP and net coin, despite costing more to heal afterward. The prepared Floor 1 sweep produced more total XP and net coin than either training fixture. Each total reflects its own starting conditions, actions, and length. These measurements establish outcomes for the recorded fixtures. An activity efficiency ranking needs comparable starts and timed player sessions.

### Method and limits

- The activity fixtures use one seed each rather than repeated matched samples. Both training characters gained levels as their sessions progressed. Request counts and runtime describe the loopback fixture. The comparisons lack a common elapsed player time.
- The prepared Ruins run starts with a level-3 character, different equipment, 12 Lesser Potions, and a predetermined sweep. The sweep demonstrates that this inventory and recovery policy can support a clear.
- The Ranger is the sole level-10 run. Vanguard and Arcanist reached level 3. The main fixture kept seven Aptitude Points earned after level 3 unspent. In The Ruins it exercised full completion and emergency Recall. Early voluntary walkout and defeat remain manual play scenarios.
- The mobile checks used Chromium touch emulation. Physical-device use and actual assistive-technology output remain pending. Automated accessibility scans cover the tested markup and interactions.

## Persistence and browser verification

- `yarn check` passed 129 tests on Node 26.13.1 and Yarn 4.18.1. Coverage includes permissions, guarded expedition actions, stale submissions, equipment eligibility and buyback, repeated catalog refreshes, and save migration.
- `yarn build` and the compiled production test passed. The production fixture verifies a saved character, aptitude allocation, active expedition, and signed-in session across process restart and catalog refresh.
- `yarn test:a11y` passed 83 scans with Chromium 159.0.8154.6 and axe-core 4.14.1. Existing cases exercise keyboard checkout, aptitude review and reset, expedition feedback, forced colors, and large-text sale reflow. The [V2.0 inventory finding](../planning/playtesting.md#v20-mobile-item-table-check) was revisited with Chromium mobile touch emulation at 390 × 844 and 844 × 390. Inventory and sale displayed the long-name fixture, and a touch tap paginated merchant weapons. Each of the three pages fit its viewport in both orientations.

## Maintainer review and disposition

The maintainer accepted the automated results on December 8, 2026. The findings below record that review and the checks it called for. The manual report records what was subsequently observed and the recommended dispositions. [Manual playthrough](#manual-vanguard-playthrough-december-8-2026)

### Character progression and economy

**Finding.** The scripted Ranger reached level 10 with 4,615 gold after buying the planned gear, supplies, and recovery. The original solo alpha ended near 6,000 gold with few appealing expenses. Both runs show a substantial surplus under their respective conditions, and the V2.7 run could afford each tested upgrade at its intended level. [Original solo alpha findings](../planning/playtesting.md#first-alpha-playtest-findings)

**Disposition.** Keep current prices, rewards, and recovery costs. Available gold alone cannot tell us whether prices are low, income is high, or players have too few things worth buying. Record balances and actual purchase choices during manual play. Reassess income and spending as crafting, enhancements, professions, and other expenditures arrive. Whether those additions absorb the surplus remains an open question. [Economy questions](../planning/open-questions.md#economy) · [Economic direction](../planning/gameplay-philosophy.md#economic-progression)

### Dominion difficulty and rewards

**Finding.** The Ranger won all 81 training fights, generally against a dummy one level higher. The starter character also won all 12 Dummy 4 fights and earned substantially more XP and net coin than in the Dummy 1 fixture. This raises a question about the risk attached to higher rewards. Dominion supplied 5,860 of 6,390 XP, about 91.7% of the Ranger's total. That share reflects the script's predetermined route. Relative activity efficiency remains open.

**Disposition.** Keep current combat formulas and training rewards. Make training difficulty and reward efficiency a priority for manual play. Compare safe and challenging dummies with comparable builds and actual elapsed time. Record whether extra XP and gold justify the damage, recovery cost, and defeat risk. Keep follow-up tuning proportional to training's provisional role alongside Dominion's planned PvP. [Dominion direction](../planning/gameplay-philosophy.md#dominion-and-asynchronous-pvp)

### Floor 1 and expedition sustainability

**Finding.** The prepared Ranger explored 49 tiles, defeated 12 enemies, and found both caches in 60 moves. The clear yielded 490 XP and 520 net coin after material sales and Sanctum recovery, excluding consumed inventory. The Ranger used five Lesser Potions, acquired four, restored 55 HP with consumables, and reached a low of 19 HP. This verifies the combined progression, equipment, aptitudes, combat, supplies, exploration, loot, and recovery flow for a player who started with 12 potions and followed the fixed sweep.

**Disposition.** Keep current Floor 1 balance. Try ordinary preparation with three or four Lesser Potions as an illustrative starting supply and explore without the fixed route. Observe decisions to continue, walk out, or Recall, and record a clear or defeat and its consequences if encountered. Difficulty across builds remains an open question. The dedicated first-time exploration and reduced-marker assessment stays in milestone 6b. [Floor 1 assessment](../planning/roadmap.md#6b-verify-floor-1-exploration-and-reduced-markers-medium)

### Driftwater and fishing rewards

**Finding.** Baseline fishing sold for 46 gold and the Ranger's rank-2 Luck net cast sold for 83. They used different seeds, so these figures describe two sessions and cannot isolate Luck's effect. Fishing provides limited income without XP or a combat recovery bill. The V2.5 analysis estimates the expected Luck effect under controlled assumptions. [Luck analysis](2026-12-08-v25-aptitude-balance.md#luck-and-acquisition)

**Disposition.** Keep existing rewards, probabilities, cast limits, and aptitude effects. Observe whether fishing feels worthwhile beside other activities. Future aquatic reagents could give fish value beyond sale proceeds. Revisit tuning when manual evidence or related content warrants it. [Fishing questions](../planning/open-questions.md#fishing-and-processing)

### Aptitude specialization and resets

**Finding.** The Ranger used Dexterity for training, Luck for fishing, and Dexterity plus Endurance in The Ruins. The server rejected changes during expeditions and replayed confirmations. Seven subsequent points stayed unallocated through level 10. Free resets enable activity-by-activity optimization, which may reduce the value a player places on a lasting build.

**Disposition.** Keep the approved formulas, bounds, and free alpha resets under the existing restrictions. Invest newly earned points during manual progression to see whether later ranks feel useful. Record whether switching feels rewarding, burdensome, or necessary before an activity. Keep long-term reset policy open until there is player evidence. [Aptitude questions](../planning/open-questions.md#aptitudes)

### Class identity and equipment longevity

**Finding.** The Ranger bought Patrol Longbow at level 3, kept it through the level-4 upgrade, and switched to a universal sword at level 6. Vanguard and Arcanist also bought and used their class weapons. The V2.6 matched fights measured trade-offs against universal alternatives. V2.7 verified their acquisition and use in the normal progression flow. [Matched equipment comparisons](../planning/character-progression-and-itemization-v2.md#v26-early-catalog-comparison)

**Disposition.** Accept the initial class weapons as a functional foundation. The scripted Ranger replaced its weapon at level 6, leaving longevity in other builds for manual play. Keep the V2.7 catalog as it stands. Future equipment, passive effects, unique items, and acquisition paths can extend class identity. [Class identity](../planning/character-progression-and-itemization-v2.md#class-identity) · [Exceptional equipment effects](../planning/character-progression-and-itemization-v2.md#exceptional-effects)

### Accessibility and mobile usability

**Finding.** The 83 accessibility scans and browser interactions passed. Chromium touch emulation showed inventory and both Emporium views fitting in portrait and landscape. This provides regression coverage for the previous inventory issue on the tested browser and viewports.

**Disposition.** Accept the automated results. Physical-phone and assistive-technology verification remain required. On the phone, check long names, collection navigation, pagination, buy and sell flows, transaction review, and enlarged text. Listen to actual screen-reader feedback for aptitude allocation, checkout, and expedition movement. Record usability and accessibility findings before candidate selection. [Accessibility regression procedure](../design/accessibility.md#regression-procedure) · [Manual device checks](../planning/playtesting.md#v27-maintainer-verification)

## Comparison with the original alpha

The structural changes below are present in the current implementation. The earlier observations came from a single solo run. [Original solo alpha findings](../planning/playtesting.md#first-alpha-playtest-findings) · [V2 design direction](../planning/character-progression-and-itemization-v2.md#approved-direction)

| Original concern                                  | V2.7 assessment                                                                                                                                |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Speed dominated manual attribute allocation       | V2 retired manual Speed investment and retained shared starting Speed. The effective Speed curve reduces marginal gains from higher raw Speed. |
| Arcanist started with weaker offensive attributes | Every class derives the same base Attack Power and maximum HP from level.                                                                      |
| Few meaningful build decisions                    | Earlier class selection, aptitudes, and gear trade-offs gave the manual Vanguard meaningful build choices.                                     |
| Ruins dominated early progression                 | Activity efficiency needs timed comparisons with comparable starts.                                                                            |
| Gold accumulated quickly                          | The surplus remains visible at level 10. Its cause and gameplay impact remain open.                                                            |
| Early progression felt repetitive                 | The manual Vanguard reported a positive early progression experience. Timed comparisons remain open.                                           |
| Fishing required many repeated actions            | Cast net reduces input effort. Fishing variety and progression remain future content.                                                          |
| Mobile inventory caused friction                  | The browser regression checks passed. Physical-device verification remains pending.                                                            |
| Equipment choices felt narrow                     | The manual Vanguard kept the class weapon through level 10 and found uncommon gear drops exciting.                                             |

## Manual Vanguard playthrough, December 8, 2026

The maintainer took a fresh character from level 1 through level 10, chose Vanguard, and primarily trained in Dominion at first. Regular exploration of The Ruins began around level 5. The character spent all earned Aptitude Points on Dexterity, bought level-appropriate gear upgrades, and deliberately kept the level-3 Bulwark Hammer through level 10.

The observations below come from one reported session. The report leaves the build SHA, elapsed time, encounter count, complete loadout, exact potion counts, and intermediate gold balances unspecified. Approximate figures reflect the maintainer's account. The seeded Ranger and starter fixtures above supply measured results under their own conditions. The dispositions are recommendations for maintainer review.

### Early progression

Early levels felt noticeably faster than in previous alpha playthroughs, and the overall progression felt good. Natural stat growth, earlier class selection, aptitudes, and equipment choices give players meaningful milestones. Easy Dominion encounters may also have accelerated the initial levels. Faster early progress can be desirable. Comparable timed runs would be needed to quantify the difference or isolate the effect of the XP curve.

**Disposition.** Accept and monitor the faster pace. Retain the XP curve and natural progression contracts.

### Gold and spending

The Vanguard finished level 10 with about 6,000 gold, most of it earned in The Ruins. Equipment and restorative consumables were the main early expenses. Potion purchases mattered initially, then expedition drops replenished supplies enough to avoid repeated purchases. Substantial early savings recur in the [original alpha](../planning/playtesting.md#first-alpha-playtest-findings), which also ended near 6,000 gold, and in the [automated Ranger run](#fresh-character-progression), which ended at 4,615 gold after primarily training in Dominion. Differences in builds, activity mix, and spending prevent a controlled economic comparison.

**Disposition.** Retain current prices, rewards, buyback values, and recovery costs. Long-term spending options are limited. Reassess when fishing gear and progression, mining tools, crafting and profession investments, equipment enhancements, and more ways to acquire gear give players reasons to spend and reagents have downstream uses. How much surplus those options could absorb remains open. [Economy questions](../planning/open-questions.md#economy)

### Floor 1 sustainability

Floor 1 felt relatively easy to explore repeatedly from about level 5 through 10. The maintainer bought a substantial initial supply of Lesser Potions and recalled only one or two restocking trips after loot began replenishing them. At about 50 maximum HP, believed to be around level 8, the maintainer switched to regular Potions. The reported approach was to keep exploring, heal to or near full when HP fell to around 10, and continue.

Natural HP growth, armor, Vanguard's Iron Resolve mitigation, the hammer's Defense, potion capacity, replenishment from loot, and accessible exits may all have supported this defensive build. Players growing stronger and finding a sustainable approach on an introductory floor are desirable outcomes. If later floors offer the same level of sustainability, preparation, resource management, and the risk of pushing farther may carry less weight. This observation covers one build on Floor 1.

**Disposition.** Retain Floor 1 enemies, rewards, potion rules, and exit mechanics. Monitor supply use and retreat decisions when deeper floors and new enemies become playable. The dedicated first-time exploration and reduced-marker assessment remains open. [Exploration questions](../planning/open-questions.md#exploration) · [Floor 1 assessment](../planning/roadmap.md#6b-verify-floor-1-exploration-and-reduced-markers-medium)

### Aptitude specialization

The maintainer chose Dexterity for its immediate critical-hit benefit across Dominion and The Ruins. Luck felt less attractive while additional reagents had few downstream uses. Endurance felt less urgent because early trips were sustainable and exits were accessible. This preference suggests that supporting content shapes the value players see in each aptitude. It cannot establish a mathematical ranking across builds. Crafting, reagent acquisition, fishing progression, and enhancements could increase the value of Luck. Deeper floors, stronger enemies, and tighter supplies could increase the value of Endurance.

**Disposition.** Accept the observed specialization. Retain approved formulas, bounds, point progression, and free alpha resets under their existing restrictions. Reassess as supporting content expands.

### Endurance-adjusted healing presentation

The maintainer flagged a usability gap. At the time of the report, the Endurance card in The Quarters showed calculated capacity. The item lists and Ruins controls showed the catalog value, and players on an expedition could not readily consult The Quarters. At rank 9 Endurance, a Lesser Potion has 10 HP base capacity, a rounded 2 HP bonus, and 12 HP effective capacity. Actual HP restored is limited to missing HP. This is a rules example independent of the all-Dexterity Vanguard build. The Quarters and the use-item service already use the same capacity calculation. [Endurance analysis](2026-12-08-v25-aptitude-balance.md#endurance-and-build-choice) · [Capacity calculation](../../src/services/aptitude-effects.ts) · [Ruins supplies](../../src/services/ruins.ts)

**Disposition.** The closeout implements effective capacity in The Quarters inventory, Emporium Buy and Ruins supplies, with the base and Endurance split whenever there is a bonus. The aptitude card uses the same wording for current and reviewed totals. The Ruins use button references its capacity as an accessible description. The Emporium's buyback categories exclude healing items, and purchase and sale receipts describe the transaction. Catalog descriptions remain intrinsic and the individual consumable-use result reports actual HP gained. [Implemented healing rules](../gameplay/economy.md#heal)

### Class identity and equipment longevity

The maintainer preferred the level-3 Bulwark Hammer's +7 Defense for sustained exploration to the +6 Attack Power on the level-10 universal Sword +6. Keeping the hammer while upgrading other gear was an intentional build choice. It shows how lower-level class gear can remain desirable and reinforce a recognizable playstyle. Relative performance remains unmeasured. A future matched comparison could track wins, damage received, fight duration, incoming attacks, potion use, recovery costs, and expedition completion and sustainability.

**Disposition.** Accept the preference as positive qualitative evidence for horizontal progression. Retain current equipment values and develop alternatives with distinct uses alongside direct upgrades. [Itemization philosophy](../planning/character-progression-and-itemization-v2.md#itemization-philosophy)

### Dominion difficulty and rewards

The maintainer reported comfortably beating level-3 dummies at character level 1, making the climb to level 3 particularly easy. The automated starter fixture won all 12 scheduled Dummy 4 fights as the character gained levels. The first alpha reported a different experience with harder dummies, whose added damage felt poorly rewarded. Together these observations warrant checking the relationship between character and opponent levels, difficulty, recovery costs, defeat risk, and XP and gold. [Automated activity comparison](#activity-comparison) · [Original alpha findings](../planning/playtesting.md#first-alpha-playtest-findings)

**Disposition.** The numerical audit reproduces the early difficulty finding and identifies an efficiency advantage for Dummy 3 when effort is measured by simulated attacks. More challenging opponents generally pay more per bout until recovery or defeat outweighs the larger payout. It recommends retaining difficulty and payout numbers while the maintainer checks actual sessions and decides whether to accept the limitation. [Dominion training audit](2026-12-08-v27-dominion-training.md)

### Loot and discovery

Uncommon equipment drops from Ruins enemies excited the maintainer. That reaction supports visible rarity, unexpected discoveries, and gear acquisition through play alongside merchant purchases.

**Disposition.** Retain current rarity, acquisition, and drop probabilities. Expand loot variety through future content.

### Fishing and activity variety

The maintainer looked forward to more fishing locations, hooks, and fish species. Those additions could diversify noncombat play, create progression goals and ways to spend gold, and give Luck and aquatic reagents greater relevance through crafting and other economic uses. These benefits remain prospective.

**Disposition.** Retain the current fishing implementation. Expanding The Driftwater remains future gameplay roadmap work outside V2. [Driftwater expansion](../planning/roadmap.md#2a-expand-driftwater-progression)

## Maintainer session and candidate gate

The maintainer reported completion of the remaining manual testing before [PR #41](https://github.com/damenend/drevan/pull/41) merged. Gameplay felt good, mobile and accessibility testing looked good, and everything tested worked as intended. The maintainer reported no blockers and subsequently approved closing V2.7. The earlier Vanguard report remains the source for detailed progression, build, and expedition observations. The follow-up report is qualitative. It provides no per-session times or payouts, device and browser matrix, assistive-technology versions, or exact manual build SHA. [Manual plan](../planning/playtesting.md#v27-maintainer-verification)

The maintainer accepted carrying the early difficulty and Dummy 3 efficiency findings forward for observation with current dummy stats and rewards. The separate first-time Floor 1 reduced-marker assessment remains open. [Dominion decision](2026-12-08-v27-dominion-training.md#recommendation-and-maintainer-decision) · [Floor 1 assessment](../planning/roadmap.md#6b-verify-floor-1-exploration-and-reduced-markers-medium)

### Closeout regression evidence

The closeout was tested locally on macOS arm64 with Node 26.13.1 and Yarn 4.18.1 against the working tree based on `5886459ed4c13d795ad73fb08bdb9a41e0b9e869`. The tests used disposable SQLite data and compiled build identity reported the dirty checkout.

| Check                                                       | Result and scope                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `yarn check`                                                | Formatting, lint, types, and 130 tests. Progression, bonuses and class eligibility, protected transactions, expedition reward and replay handling, recovery, and legacy-save upgrades. Added a route case comparing multiple potions at zero and rank 9, equipment bringing rank 2 to effective rank 9, sale exclusion, and actual restoration from Ruins supplies.                                                                        |
| `yarn test:a11y`                                            | 87 Chromium scans and browser interaction checks with Chromium 159.0.8154.6 and axe-core 4.14.1. Existing keyboard, forced-colors, merchant drafts, aptitude review/reset, movement, and responsive collection checks passed. Added 320 px inventory, Buy, and expedition checks with effective capacity and 200% root text. The expedition check also exercises the accessible description, keyboard use, and focus on the actual result. |
| `yarn build` and compiled runtime                           | Build passed. `DREVAN_TEST_COMPILED=1 yarn node --import tsx --test tests/production-runtime.test.ts` passed all three tests with the compiled process on loopback. The suite exercised persistent game and session data, restart, catalog refresh, and request limits.                                                                                                                                                                    |
| `yarn node --import tsx scripts/playtest-v2-integrated.mjs` | Matched the historical seeded outcomes for starter training and fishing, the level-10 Ranger, Floor 1 clear and Recall, and both alternative class weapons.                                                                                                                                                                                                                                                                                |
| `yarn node --import tsx scripts/playtest-v2-dominion.ts`    | Completed the 694-matchup seeded scan. The [separate audit](2026-12-08-v27-dominion-training.md) owns the difficulty and reward results.                                                                                                                                                                                                                                                                                                   |

### V2.8 candidate readiness

V2.7 verification is complete. PR #41 merged as `3cd5f04e8e0146109707a7eba1270fc33c60cae9`, and the `validate` job passed on that exact `main` SHA at version `0.1.0-alpha.1`. [Merged-main CI](https://github.com/damenend/drevan/actions/runs/48203259356/job/147960665021) · [V2.8 milestone](../planning/v2-implementation-roadmap.md#v28-candidate-release-and-solo-playtest)

On December 8, 2026, the maintainer explicitly selected `0.1.0-alpha.2` at `5d045f62d41d8f095890c1c7bc5306bcb680cd7e`, the [PR #42](https://github.com/damenend/drevan/pull/42) merge on `main`, and the V2.8 freeze began. On that clean SHA, `yarn install --immutable`, `yarn build`, `yarn check` (130 tests), the compiled production runtime checks (three tests), and `yarn test:a11y` (87 Chromium scans and interactions) passed locally on macOS arm64 with Node 26.13.1 and Yarn 4.18.1. Build identity matched the version and full SHA. Hosted Linux `validate` passed on the same SHA. [Candidate CI](https://github.com/damenend/drevan/actions/runs/48208970630/job/147980003235) · [Freeze record](../planning/playtesting.md#v28-freeze)

The release prep rehearsed the database transition locally using a synthetic save seeded from the November 30 staging SHA `167944e9ec3806b36d65d6707ef9cec44dcd4329`. The game and session backups passed SQLite integrity checks. `yarn db:migrate` and `yarn db:seed` passed on the separate upgrade copy through migration 0022. The fixture retained XP, gold, equipped item IDs, inventory, an active expedition and the saved session row. Current HP was capped and the original backups still reproduced the old item name and HP. This verifies the fixture path. The live SHA and off-server snapshot still need verification before deployment. [Staging baseline](2026-11-30-solo-staging.md#release-verification) · [Candidate recovery rehearsal](../development/deployment-recovery.md#check-a-candidate-against-restored-data)

**Pending rollout evidence.** Identify the deployed SHA and compare it with the approved candidate for pending migrations and catalog refresh. Rehearse the upgrade and rollback with a verified off-server backup on disposable copies. Record the applicable deployment gates, then obtain explicit approval to deploy. After rollout, verify private HTTPS, restart behavior, and saved gameplay before starting the extended solo playtest. Publication requires separate approval. [Release procedure](../development/releases.md#prepare-and-publish-an-approved-release) · [Database upgrade notes](../development/database.md#review-existing-player-data) · [Candidate recovery rehearsal](../development/deployment-recovery.md#check-a-candidate-against-restored-data) · [Deployment gates](../planning/roadmap.md#alpha-deployment-gates) · [Update procedure](../development/deployment-updates.md)

### Deferred work

The existing design and planning references continue to own new gold sinks, crafting and enhancements, mining and professions, expanded class gear, unique equipment and passive effects, a long-term reset policy, Dominion PvP, additional fishing content, and comprehensive later-game balance. These are future work. Treat one of these deferred areas as a V2.7 blocker only if manual verification identifies a material problem that prevents reasonable early-game play. [Gameplay roadmap](../planning/roadmap.md#development-sequence) · [Open questions](../planning/open-questions.md) · [V2 equipment and passive design](../planning/character-progression-and-itemization-v2.md#exceptional-effects)

## Reproduce

From the repository root with the pinned Node and Yarn versions:

```sh
yarn node --import tsx scripts/playtest-v2-integrated.mjs
yarn check
yarn test:a11y
yarn build
DREVAN_TEST_COMPILED=1 yarn node --import tsx --test tests/production-runtime.test.ts
```
