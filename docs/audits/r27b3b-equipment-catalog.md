# R2.7b.3b equipment catalog verification

**Status.** Implementation accepted in [PR #91](https://github.com/damenend/drevan/pull/91) at `ddf401f84ecfd52a0ab8901b6f0e191eadd45777`. The [historical proposal](r27b3a-equipment-economy.md) was accepted in PR #90. The [equipment catalog](../../src/db/ruins-equipment-catalog.ts) owns the implemented item profiles, and the [economy guide](../gameplay/economy.md#named-equipment-alternatives) explains the player-facing choices.

## Reproduce

Use Node 26.13.1 and pinned Yarn from the repository root. The harness migrates and seeds a fresh disposable database on each run. It reads production items, reconstructs the original +2 Attack Power bow and rod under suffixed fixture names, and emits JSON on the final line. Use the [PR #90 procedure](r27b3a-equipment-economy.md#reproduce) for the original catalog and trip policies.

```sh
yarn node --import tsx scripts/playtest-v28-balance.ts --equipment-audit > /tmp/drevan-r27b3b-floor1.jsonl
yarn node --import tsx scripts/playtest-v28-balance.ts --equipment-audit --floor-2 > /tmp/drevan-r27b3b-floor2.jsonl
tail -n 1 /tmp/drevan-r27b3b-floor1.jsonl | jq '.reference[] | {loadout, allocation, dummyLevel, win, win95, recovery}'
```

Add `--combat-only` for isolated comparisons. The 455 build rows and 931 matchup rows cover all three classes, levels 3–100, merchant and specialized weapons, class accessories, one-slot alternatives, Speed, Defense, Luck, Endurance, expedition drops and aquatic signatures. Each matchup uses 1,000 fights and seeds 270200–271199 for combat and 271200–272199 for timing ties. Trip comparisons start from the same seeds and prepared eight-potion policy. A new loot roll can move the shared random stream forward after a fight. Compare the isolated matchups and aggregate trip measures alongside differences in rewards.

## Level-5 Floor 2 weapons

Each row uses 100 direct-entry trips with Armor +3, Wayfarer Band, and the same hybrid allocation and supply policy. Average damage counts player attack damage recorded per fight. Potion use can exceed the starting eight by consuming potions earned during the run. Recovery is the mean post-trip gold spent to revive and heal.

| Class and weapon          | Completions | Defeats | Damage per fight | Potions used | Recovery gold |
| ------------------------- | ----------: | ------: | ---------------: | -----------: | ------------: |
| Ranger, Sword +3          |           3 |       4 |            37.66 |         8.75 |         21.90 |
| Ranger, Breach Bow +2 AP  |           1 |      13 |            36.97 |         8.46 |         24.28 |
| Ranger, Breach Bow +3 AP  |           3 |       5 |            37.79 |         8.75 |         23.21 |
| Arcanist, Sword +3        |           4 |       4 |            38.17 |         8.80 |         22.12 |
| Arcanist, Pulse Rod +2 AP |           3 |       5 |            37.50 |         8.88 |         23.00 |
| Arcanist, Pulse Rod +3 AP |           6 |       4 |            38.11 |         8.82 |         21.83 |
| Vanguard, Sword +3        |          10 |       2 |            37.62 |         8.87 |         19.99 |
| Vanguard, Brace Maul      |           6 |       1 |            36.81 |         8.92 |         20.46 |

Adopt +3 Attack Power for Breach Bow and Pulse Rod. The revised bow cut defeats from 13 to 5 and moved output toward Sword +3, which remains a cheaper choice with lower recovery in this sample. The revised rod roughly matched the sword on damage, potion use, and defeat, with lower recovery than the proposed rod. Completion is low across level-5 builds and differences of a few trips at this sample size should be treated as descriptive. Both revised weapons cost 75 gold versus 50 for Sword +3 and keep their class passive bonus and equip requirements.

## Level-27 Arcanist

The harness derives 103 maximum HP, 45 Attack Power, 10 Defense and 7 raw Speed from the level-27 character with Sword +7, Armor +7 and Architect's Signet. Each run allocates all 26 points to Luck or Dexterity. The level-25 results reproduce the maintainer's preliminary figures. The historical level-27 reference used 250 gold and XP per win. R2.8a corrected the harness to use 270 for future reference runs. This correction affects reward and recovery economics and leaves the reported win rates as recorded.

| Loadout                           | Level 25 Luck | Level 25 Dexterity | Level 27 Luck | Level 27 Dexterity |
| --------------------------------- | ------------: | -----------------: | ------------: | -----------------: |
| Original                          |         20.5% |              31.7% |          3.6% |               8.9% |
| Quicksteel Sabre                  |         34.7% |              47.1% |          1.2% |               3.6% |
| Quicksteel Sabre and Anchor Plate |         41.2% |              54.4% |          3.2% |               6.9% |
| Quicksteel Sabre and Scout Weave  |         10.1% |              17.5% |          1.7% |               3.4% |
| Anchor Plate                      |         30.8% |              41.7% |          6.5% |              12.8% |
| Scout Weave                       |         10.5% |              19.4% |          2.3% |               6.3% |
| Phasewalker Mantle                |         12.6% |              19.0% |          1.3% |               4.4% |
| Overseer's Counterweight          |         24.7% |              36.8% |          3.7% |               8.1% |
| Surveyor Lens                     |          9.5% |              17.3% |          0.2% |               0.3% |
| Duelist Pin                       |         13.1% |              19.0% |          0.2% |               0.5% |

The loss of Armor +7's Defense makes Scout Weave costly in this matchup. The difference between the level-25 and level-27 results illustrates how the opponent's stats interact with the weapon's Speed and Attack Power trade-off. At level 30, the level-matched dummy wins against nearly all tested builds, including those equipped with the fresh +8 merchant pair. Treat Dominion scaling and intermediate class-specialized stock as separate design work.

## Optional drop tuning

Equip either rare encounter reward at level 15. Below, each item replaces only its slot in the numbered pair and Wayfarer Band setup. Results are the range of win rates across the three classes with the hybrid Dexterity and Endurance allocation. The level-27 row uses the level-25 dummy.

| Character level | Numbered gear | Scout Weave | Phasewalker Mantle | Overseer's Counterweight |
| --------------- | ------------: | ----------: | -----------------: | -----------------------: |
| 15              |    80.5–94.4% |  89.9–97.6% |         85.8–95.7% |                98.7–100% |
| 20              |    30.5–33.7% |  33.3–36.5% |         35.6–61.9% |               25.7–39.1% |
| 27              |    11.6–19.6% |    8.0–9.5% |         18.1–19.1% |                5.2–11.2% |
| 30              |      0.7–2.3% |    0.2–0.7% |             0–0.4% |                 0.1–0.3% |

The Mantle gains another point of Speed at the cost of one Defense versus Scout Weave. At level 15, Scout Weave wins more often against the dummy for all classes. The Mantle performs better at level 20 in the tested matchups, especially on Vanguard, and later faces competition from higher numbered armor. Raise its conditional chance from 25% to 50%, giving it a 5% ceiling per eligible visit at the 10% spawn rate. The expected minimum visits assuming every spawn becomes a win drops from 40 to 20.

The Counterweight is strong at acquisition, with +4 Defense and +8 maximum HP covering the loss of 3 Attack Power against Sword +6. The level-20 numbered sword widens that gap to 6 Attack Power. By level 27 the Counterweight trails the numbered sword in every hybrid, Band-equipped build in this table. The Signet-equipped reference shows a defensive niche at level 27 with Luck. Raise the conditional chance from 12% to 20%, giving it a 7% ceiling per eligible visit at the 35% spawn rate. Expected minimum visits fall from about 24 to about 14. Actual acquisition takes longer when players skip fights or lose. The Mantle and Counterweight keep their proposed modifiers and requirements.

## Paired floor regression

The full runs completed 4,400 baseline and 4,700 candidate Floor 1 trips, plus 4,200 baseline and 4,500 candidate Floor 2 trips. The 300 extra trips on each floor cover the two original level-5 weapon profiles and the level-15 Mantle substitution. All 4,400 matched Floor 1 runs kept the same terminal outcome. Floor 2 kept the same sampled encounter population distribution. Of its 4,200 paired runs, 154 changed terminal outcome, including comparisons with the revised weapons. The 52 changes across 897 matched isolated combat rows were confined to builds with the +3 bow or rod.

| Prepared hybrid sample                  | Complete before → after | Defeats before → after | Mean potions before → after | Mean recovery gold before → after |
| --------------------------------------- | ----------------------: | ---------------------: | --------------------------: | --------------------------------: |
| Floor 1, level 5, numbered              |               300 → 300 |                  0 → 0 |                 4.04 → 4.01 |                       5.02 → 4.99 |
| Floor 1, level 10, numbered             |               300 → 300 |                  0 → 0 |                 1.99 → 2.05 |                       8.54 → 8.27 |
| Floor 2, level 5, numbered              |                 21 → 17 |                15 → 10 |                 8.75 → 8.81 |                     21.59 → 21.34 |
| Floor 2, level 10, numbered             |               298 → 297 |                  0 → 0 |                 6.76 → 6.83 |                       8.75 → 8.39 |
| Floor 2, level 10, both class slots     |               286 → 294 |                  0 → 0 |                 7.61 → 7.36 |                       7.91 → 7.52 |
| Floor 2, level 10, class accessory only |               298 → 297 |                  0 → 0 |                 6.66 → 6.71 |                       7.62 → 7.53 |

The level-10 Floor 2 Arcanist completed 82/100 runs in Luck gear and 100/100 in Endurance gear, consuming 8.14 and 6.62 potions per trip respectively. At level 15 the Arcanist completed 100/100 with any of numbered gear, Mantle only, or Counterweight only. Those setups used 5.58, 4.68 and 5.19 potions on average and cost 12.42, 12.03 and 14.46 gold to recover. At levels 20, 27 and 30, the tested numbered and Speed Arcanist setups each completed 100/100. The Speed setups used 2.65, 1.32 and 0.97 potions respectively, versus 3.42, 1.70 and 0.89 for numbered gear.

The candidate awarded 1,120 Buckles on Floor 1 and 448 Vests on Floor 2 across all tested builds and policies. Optional paths earned 25 Mantles from 56 Wraith wins and 20 Counterweights from 106 Overseer wins. These observed counts include repeated wins and copies. They are separate from the configured odds and from the probability of the optional encounters spawning. The post-victory sweep verifies inventory deltas against the summaries, including supplies, mining and loot. Material buyback changes affect trade value while combat gold and XP continue to use the encounter definitions.

## Catalog and rollback

The seed and compiled reward tables share the same named equipment entries. Startup checks stored profiles against the catalog. There is no migration beyond 0030. The [database guide](../development/database.md#ruins-named-equipment-refresh) covers the rollout and backup contract.

- Fresh migration and seed supplied 116 catalog items. Comparing by name with the 99 previously seeded items found 17 additions and only the two expected existing profile edits. Generated IDs on fresh databases depend on insert order. Refreshing an existing save matches by key and keeps its IDs.
- Route and runtime fixtures exercised refresh replay with equipped gear, protected stacks, current HP, progression, claimed mining, a saved active visit and an authenticated session. The compiled test refreshed with a pending fishing encounter and checked the same receipt and selection before releasing it. An altered Mantle profile prevented production startup until refreshed.
- Running the compiled PR #89 build on the same database after two refreshes preserved the protected, equipped Pulse Rod, player and inventory snapshots, active Ruins state, and both authenticated sessions. To reproduce, build PR #89 in a separate checkout, then run the candidate's compiled runtime test with `DREVAN_TEST_COMPILED=1` and `DREVAN_TEST_R27B2_APP` set to the absolute path of the PR #89 `dist/app.js`.
- In a separate disposable rehearsal, a compiled PR #88 server returned HTTP 500 for a character equipped with Pulse Rod because its parser rejected the class-passive modifier. Starting PR #88 with its matching game and session backups restored the pre-refresh account and session. The fixture's subsequent XP and equipment were absent after restore.
- Chromium checked the production Pulse Rod in the 320 px Emporium, including both modifier lines and focus on the quantity field. The wider suite checked keyboard workflows, axe rules, and overflow. The fishing probability test derived Luck from the production Surveyor Lens and verified the relative boost for eligible rare ordinary catches while the existing encounter eligibility rules held.

## Manual acceptance still required

- Play a first-unlock expedition from Floor 1 through Floor 2 with each class and a limited potion budget. Check buying decisions, retreat timing, recovery, and whether the specialized weapons feel worthwhile.
- Check gear comparison and purchase with touch, browser zoom and larger text, and a screen reader. Check passive descriptions, stat breakdowns, item rarity labels, and protected or equipped sale feedback.
- On a disposable maintainer save, resume a trip with unclaimed discoveries and undefeated special encounters. Check an existing fishing selection and pending encounter, then verify battle reports, summary history, and session continuity through the controlled refresh.
- Review scaling and reward frequency with live routing and play time before approving any alpha activation.
