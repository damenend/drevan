# R2.6 mining verification

**Status.** Implementation evidence for maintainer review. The baseline is the accepted R2.5 merge, `b582a3bc366fdee0e1d689f19b7b4acd6bf9daea` ([PR #84](https://github.com/damenend/drevan/pull/84)). The [Ruins guide](../gameplay/ruins.md#mining-deposits) owns the current rules.

## Reproduce

Use Node 26.13.1 and Yarn 4.18.1. The population audit checks generated visits directly. The expedition harness migrates and seeds its own temporary SQLite database for every run.

The comparator belongs to this historical campaign. Use the [epic replay procedure](../development/simulations.md#replaying-an-epic-snapshot) for each PR below, checking the tree before export. Keep the six output files together until the comparator finishes.

| Snapshot      | PR head to fetch                                                                                      | Expected Git tree                          |
| ------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| R2.5 baseline | [refs/pull/84/head](https://github.com/damenend/drevan/tree/415146606a8e6f70ebb5e6691e7d1f3d8cf414f4) | `c0ac90cb88fdebe520934481058df2c765d5cf30` |
| R2.6 mining   | [refs/pull/85/head](https://github.com/damenend/drevan/tree/2bb3203dd729f247d366281dde3db2d9ce1ebb91) | `0e3acc7f34ed06e370fbaf9c7d82d302316b24a0` |

Run the baseline command from the R2.5 export.

```sh
yarn node --import tsx scripts/playtest-v28-balance.ts --ruins-only > /tmp/drevan-r25-floor1.jsonl
```

Run the following commands from the R2.6 export, including the [six-report comparator](https://github.com/damenend/drevan/blob/2bb3203dd729f247d366281dde3db2d9ce1ebb91/scripts/compare-ruins-mining.mjs).

```sh
yarn node --import tsx scripts/audit-ruins-mining.ts
yarn node --import tsx scripts/playtest-v28-balance.ts --ruins-only > /tmp/drevan-r26-floor1-historical.jsonl
yarn node --import tsx scripts/playtest-v28-balance.ts --ruins-only --mining-current > /tmp/drevan-r26-floor1-bypass.jsonl
yarn node --import tsx scripts/playtest-v28-balance.ts --ruins-only --mining-current --gather > /tmp/drevan-r26-floor1-gather.jsonl
yarn node --import tsx scripts/playtest-v28-balance.ts --floor-2 --mining-current > /tmp/drevan-r26-floor2-bypass.jsonl
yarn node --import tsx scripts/playtest-v28-balance.ts --floor-2 --mining-current --gather > /tmp/drevan-r26-floor2-gather.jsonl
yarn node scripts/compare-ruins-mining.mjs \
  /tmp/drevan-r25-floor1.jsonl /tmp/drevan-r26-floor1-historical.jsonl \
  /tmp/drevan-r26-floor1-bypass.jsonl /tmp/drevan-r26-floor1-gather.jsonl \
  /tmp/drevan-r26-floor2-bypass.jsonl /tmp/drevan-r26-floor2-gather.jsonl
```

## Population

Each floor passed 10,000 visits with seeds 28000–37999. Floor 1 had 49 walkable tiles, 12 ordinary encounters, two caches, and two deposits. Floor 2 had 39 walkable tiles, eight ordinary encounters, the fixed boss, and two deposits. Every visit had the intended material identities and distinct compatible tiles. For each seed, all ordinary and special encounter identities and positions and both Floor 1 cache positions matched the corresponding historical definition. Floor 2 had 1,029 rare spawns, 3,510 elite spawns, 371 visits with both, and 10,000 fixed boss spawns.

## Expedition regression

The historical replay uses Floor 1 version 1 and compares each of the 1,500 trips and every isolated combat comparison with R2.5. It compares items by catalog name so fresh seed IDs can vary. Each current floor run pairs the same seeds, builds, routes, and supply policies between a gathering character and a bypass character. Floor 2 uses direct entry with a permanent staircase unlock and bypasses the specials. The comparison requires exact agreement on completion, combat, XP, direct gold, recovery, supply use, other items, and retreat outcomes for each pair. In the gather runs, a clear must have both deposits harvested.

New definitions consume two extra random draws after placing the existing populations. Later combat and loot draw from that shared random stream, so a current-definition route can produce a different result from its historical counterpart at the same seed. Mining actions themselves draw no random numbers.

The historical replay matched all 1,500 trips and 36 isolated combat comparisons. All 3,900 current gathering and bypass pairs matched after accounting for mining actions, material grants, and discovery counts. Every gathering trip that cleared its floor harvested both deposits. No policy produced a draw.

| Definition            | Trips per policy | Clear and exit | Recall | Defeat | Successful deposits with gathering |
| --------------------- | ---------------: | -------------: | -----: | -----: | ---------------------------------: |
| Historical Floor 1 v1 |            1,500 |            928 |    555 |     17 |                                  — |
| Current Floor 1 v2    |            1,500 |            917 |    568 |     15 |                              2,277 |
| Current Floor 2 v5    |            2,400 |            569 |  1,794 |     37 |                              2,918 |

Across completed and partial trips, the Floor 1 gathering policy recovered 2,330 Copper Ore and 2,224 Ferrite Ore. The Floor 2 policy recovered 3,100 Primal Cobalt and 1,368 Resonant Quartz. The 11 fewer clears in the same-seed current Floor 1 replay occurred in both current policies, which share the two extra placement draws.

## Economics

| Floor | Yield after mining both deposits                  | Additional potential buyback |
| ----: | ------------------------------------------------- | ---------------------------: |
|     1 | 2 Copper Ore and 2 Ferrite Ore                    |                      14 gold |
|     2 | 2 Primal Cobalt and 1 Resonant Quartz             |                      28 gold |
|  Both | 7 materials when an expedition visits both floors |                      42 gold |

The Shovel costs 30 gold once. Selling every mineral from one fully mined two-floor expedition yields 12 gold above that first purchase cost, before existing expedition costs. Mineral payouts require returning and selling the stacks. The Shovel must be purchased before entering. Floor 2 minerals require the staircase unlock, followed by descent or direct entry on a new trip. Yield depends on whether the player reaches each deposit, chooses to mine, and can fit the whole grant.

## Design decisions and limits

The Shovel appears under the existing **Other** category. Successful deposits use the existing **Discoveries** count and acquired item list. That keeps saved summaries readable with their original fields. Placeholder assets and provisional buyback values follow the proposed design. The audit calculates the two-floor maximum from both definitions and tests each floor separately. It excludes the cost of first unlocking the Floor 2 stairs, human route choice, and future crafting demand. Route and compiled persistence tests exercise travel, legacy visits, failed grants, and post-restart saves. Browser coverage includes a narrow viewport, keyboard focus, and native submission.

R2.7 should measure whether mineral sales encourage short farming routes, review buyback values alongside combat drops and supply costs, and give players a way to protect crafting stacks from bulk sale. Confirm the intended value of the materials once crafting recipes establish demand.

## Deployment compatibility

R2.6 uses a [controlled update](../development/database.md#ruins-mining-compatibility) with a catalog refresh. R2.5 cannot read the new floor definitions. Rollback needs the matching pre-update game backup and release. The checks use disposable databases.
