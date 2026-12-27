# Solo staging baseline, November 30, 2026

The first private deployment is for the maintainer's manual play on their own Mac and phone. The release checks passed for the existing commit. The balance runs establish what training, attribute points, and gear currently do so they can be compared with what feels rewarding on a real device.

## Release verification

Candidate `167944e9ec3806b36d65d6707ef9cec44dcd4329` on `main`, package version `0.1.0-alpha.1`, Node 26.13.1, and Yarn 4.18.1.

- `yarn install --immutable`, `yarn build`, and `yarn check` passed in the clean checkout. The build identity matched the full SHA and version. All 102 Node tests passed.
- The compiled production test passed with disposable SQLite files. It exercised production configuration, loopback binding, secure cookies with simulated HTTPS forwarding, ordinary-account Admin denial, real migrations and catalog seed, and isolated login and saved gameplay across a process restart.
- `yarn test:a11y` passed 51 Chromium accessibility scans and browser interaction checks. The hosted Linux [CI validate job](https://github.com/damenend/drevan/actions/runs/46297171935/job/141453667685) passed on the same SHA. The locked dependency audit reported no suggestions.
- Gate 1 is complete for this SHA. The live firewall, owner-only Tailscale access, HTTPS over cellular, and save and session persistence through the Droplet's restart and reboot still require Gates 2–3. Keep production Admin disabled and limit the tailnet grant to the maintainer. [Deployment guide](../development/deployment.md)

## How the simulations ran

Use the [archived simulation procedure](../development/simulations.md#archived-simulations) with the [staging tools](https://github.com/damenend/drevan/tree/c12664d37999e26711577ba6917a972fb97ef287/scripts) at `c12664d`. Run these commands from that checkout for a replay of the staging scenarios.

```sh
node --import tsx scripts/playtest-staging.ts > /tmp/drevan-staging-foundation.csv
node --import tsx scripts/playtest-ruins.ts > /tmp/drevan-staging-ruins.csv
node --import tsx scripts/playtest-level-100.ts > /tmp/drevan-staging-level-100.csv
```

The staging script reads the migrated starting attributes and seeded equipment catalog from a disposable database and calls the live stat and combat functions. Each matchup starts at full HP and uses seeds 1–1,000. Each of 1,000 training sessions per policy carries XP, gold, gear, and HP between fights. It buys the highest eligible piece per slot as gold allows, spends points under its assigned policy, and uses Sanctum revival and full healing before fights. It omits potions, trades, loot, fishing, and extra walks or clicks. Matchup gold subtracts one gold per HP lost and excludes revival fees and purchase prices. Session balances include purchases and revival fees and are measured just after the fight reaching each milestone, before the next heal or purchase.

## Leveling and combat

| Training policy                                                            | Median fights to level 2 | Level 4 | Level 6 | Level 8 | Level 10 | Median defeats by level 10 |
| -------------------------------------------------------------------------- | -----------------------: | ------: | ------: | ------: | -------: | -------------------------: |
| Stay on dummy 4, alternate Strength and Fortitude                          |                        2 |      12 |      38 |      84 |      158 |                          0 |
| Raise dummy difficulty as you level, rotate Strength, Fortitude, and Speed |                        2 |      10 |      27 |      54 |       96 |                          5 |
| Stay on dummy 4 and bank all points                                        |                        2 |      12 |      38 |      84 |      158 |                          0 |

All modeled sessions reached level 10. The step-up policy used dummy levels 4–8 and reached level 10 within 99 fights in 90% of runs. Buying the starter sword before armor left these pacing medians the same. Easy training gives a quick first point and a reliable path to 10, but the last two levels alone account for 74 fights on dummy 4. Spending points on that path lowered the 90th-percentile recovery spend from 1,219 to 1,015 gold, with no change in fight count. The safe path can conceal the value of allocation.

A fresh character's full-HP dummy-4 fights averaged 7.1 attacks and ended with 11.3 of 25 HP. Both starter pieces reduced that to 6.3 attacks and left 15.0 HP. The fresh character won 83.6% of isolated Alloy Warden fights, with 4.4 mean HP left. The sword alone raised wins to 94.2%, armor alone to 97.9%, and both to 99.1%. A fresh character can still lose to the Warden from full HP and enters actual fights with whatever health they have left after exploring. The isolated odds leave travel, drops, and carried health to the expedition session.

The current cap takes 5,148,000 lifetime XP. Even the optimistic policy of always beating a same-level dummy reaches level 100 after 7,873 wins. The live-build snapshots show why this should be read as a scale estimate. With top catalog gear and one-third splits into Strength, Fortitude, and Speed, the level-25 Vanguard won 99.9% against dummy 16. The same allocation policy at level 50 won 43.4% against dummy 29, and at level 100 won 2.0% against dummy 54. The current game supports a long XP runway, with the encounter and equipment ladder concentrated near the beginning.

## Attribute points

- At level 4 with current gear against dummy 6, banking all three points won 69.2% of fights. All offense won 86.4%, Fortitude 99.7%, Speed 99.8%, and a three-way split 99.4%. Fortitude finished with slightly more HP than Speed, while Speed took fewer attacks and yielded about 8.6 more net gold per fight after replacing lost HP.
- At level 9 against dummy 8, eight points in offense won 64.7%, Fortitude 89.1%, Speed 99.6%, and the three-way split 94.4%. Banking them won 1.1%. Speed changes initiative and attack frequency, which makes it especially valuable in these early matchups. At level 25 against dummy 16 the three-way Vanguard split won 99.9%, compared with 29.7% for all Speed.
- Before specialization, Strength, Agility, and Intellect give the same Attack Power per point. After specialization, committing to the class's preferred stat mattered. At level 10 against dummy 9, Vanguard won 99.9% with all nine points in its preferred attribute and 80.8% with all nine in another offensive attribute. Unspent points exposed a starting asymmetry. With maximum gear and all points banked, Vanguard, Ranger, and Arcanist won 47.6%, 34.0%, and 0.3% respectively. Arcanist starts with zero base Intellect, so specialization gives it no initial Attack Power increase. With nine points in its preferred stat it won 93.1%, and the tested three-way Arcanist build won all 1,000 bouts.

## Weapons and armor

| Character level | Test opponent | Previous tier | New weapon only | New armor only | Both upgrades |
| --------------- | ------------- | ------------: | --------------: | -------------: | ------------: |
| 1               | Alloy Warden  |         83.6% |           94.2% |          97.9% |         99.1% |
| 2               | Dummy 5       |         99.6% |          100.0% |          99.7% |        100.0% |
| 4               | Dummy 6       |         91.6% |           96.4% |          92.2% |         96.5% |
| 6               | Dummy 7       |         88.8% |           96.1% |          91.1% |         97.2% |
| 8               | Dummy 8       |         51.5% |           63.6% |          52.2% |         64.4% |
| 10              | Dummy 9       |         33.3% |           44.6% |          44.8% |         55.6% |

These characters alternate Strength and Fortitude and remain unaligned to isolate the gear effect, including at level 10. Weapons usually made the larger difference in these matchups. Small armor gains can disappear after damage rounding, as with the level-6 and level-8 armor upgrades against the Warden. Both slots mattered against dummy 9. The level-2 pieces cost 30 gold each, compared with 100 each for the weaker level-1 pieces. The starter purchase is available earlier, with the first replacement available after two modeled training fights. Watch whether that makes the starter purchase feel worthwhile.

The seeded catalog stops adding tiers at level 10. The best gear retained value against a near-threshold opponent at level 50. Against dummy 29, the split Vanguard improved from 7.9% wins with the starter pair to 43.4% with the level-10 pair. It changed little against opponents already outgrown. At level 100 against dummy 35 both pairs won every sampled fight, with the top pair saving an average of 8.6 HP per fight. These comparisons establish where existing upgrades help. They leave the usefulness of future gear and encounters to later tests.

## First solo sessions

- Start on cellular with a fresh character and play Dominion for 10 minutes without Admin. Record fights, elapsed time, level, point spends, gear, heals, and defeats. Note when the next dummy looks worth trying and when repeating a safe fight starts to drag.
- Buy and equip a weapon or armor, then compare the same dummy before and after. Record attacks to win, HP lost, and how clearly the battle report explains the change. At level 10, note whether The Conclave makes the effect of already-spent attributes clear.
- Take one normal trip through The Ruins. Carry HP between encounters, find a cache, decide when to heal or leave, and use walkout or Recall. Record drops, potion use, healing costs, net gold, and places where the phone UI makes the next action hard to find. Compare a short fishing session if recovery or purchases put pressure on gold.

The simulations provide fight counts and balance signals. Actual elapsed time, mobile interaction, the appeal of repeated combat, and changes in player decisions need manual sessions. External invitations are deferred. First-time player observation and native accessibility checks remain in [milestone 6b](../planning/roadmap.md#6b-verify-floor-1-exploration-and-reduced-markers-medium).
