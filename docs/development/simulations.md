# Choose and repeat a simulation

Start with one question. For example, can a level 5 Ranger finish Floor 2 with eight Lesser Potions? Keep the route, allocation, supplies and random seed fixed while changing the weapon. A seed restarts a sequence of random draws. The same seed helps pair trials, though a faster kill can change which draw the next encounter uses.

## Try four trips

Use the repository root and the [contributor setup](workflow.md). Keep the following shell open for later commands. The new directory holds only synthetic data and reports. Set these paths **before** loading the app. Never point a seed command at a saved game.

```sh
nvm use
yarn install --immutable
out=$(mktemp -d)
export NODE_ENV=test DATABASE_URL="$out/game.sqlite" SESSION_DB_PATH="" DOTENV_CONFIG_PATH="$out/no.env"
git rev-parse HEAD > "$out/revision"
git status --short --untracked-files=all > "$out/status"
git diff --binary HEAD > "$out/local.patch"
yarn node --import tsx scripts/analysis/balance.ts --equipment-audit --floor-2 --sample > "$out/trips"
tail -n 1 "$out/trips" | node -e 'for (const t of JSON.parse(require("node:fs").readFileSync(0,"utf8")).expeditions) console.log(t.id,t.seed,t.enemiesDefeated,t.floors[0].completed,t.outcome,t.replacementNet)'
```

Repeat the last two commands with another output name. Compare those gameplay fields. Save untracked sources separately, since Git diff omits them. Record the command, revision, local patch, Node and Yarn versions, catalog digest when available, policy, sample count and seed range with each report.

At seed 28000 the level 5 Ranger with the **proposal** bow wins four fights, recalls and leaves the floor incomplete. The run pays 265 XP and 235 gold. Subtract 19 for recovery and 40 to replace eight missing potions at five each, leaving **176 gold**. Six gold of material buyback value remains unsold. The level 27 caster with the Signet clears the floor and exits. Read `floors[0].completed` for completion, `outcome` for the return and `enemiesDefeated` for victories. Floor 2 can clear without a Floor 1 bonus. One trip checks accounting and cannot establish a win rate.

## Compare integrated Ruins trips

After the [disposable setup](#try-four-trips), run both current floors. Append `--sample` before redirection for just seed 28000 (18 and 36 trips). The full matrix repeats each build and policy with seeds 28000–28099.

```sh
yarn node --import tsx scripts/analysis/balance.ts --integrated-ruins > "$out/first"
yarn node --import tsx scripts/analysis/balance.ts --integrated-ruins --floor-2 > "$out/second"
```

Read the last line of each file as JSON. Pair `expeditions` by build `id` and `seed`, holding either `supply` (two or eight Lesser Potions) or `policy` fixed. Floor 1 checks a stair round trip on the walk out. Count `floors[0].completed` even when the receipt includes another floor. Floor 2 starts unlocked. Both policies visit the chamber if supplies last. Only `boss` engages. Distinguish `reachedBoss`, `specialVictories` and a completed floor. The separate `rematches` use extra supplies to check repeat rewards. See the [integrated balance audit](../audits/r29a-integrated-balance.md) for loadouts, accounting and limits.

## Match the tool to the question

Run `yarn node --import tsx scripts/PATH` with a path and arguments from the table. Under `scripts/`, `analysis/` holds simulations and report readers, `playtests/` exercises the running app over HTTP or in a browser, and `fixtures/` supplies shared inputs. Each SQLite argument means the fresh file prepared in the next section. Campaigns are opt-in.

| Question and command                                                | Purpose and interpretation                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Training, `analysis/dominion-training.ts`                           | Maintained CSV. Each row resets owned gear, class, ranks and HP for seeds 1–10000. Includes a wounded start. XP and gold each pay ten per dummy level on victory. Sanctum models full recovery at one gold per HP plus revival to 1 HP after defeat. The potion alternative buys full doses and chooses the cheaper final dose or healing. Assumes sufficient funds.                                                                 |
| Equipment, `analysis/balance.ts --equipment-audit --combat-only`    | Maintained builds and level 27 reference using eligible gear. Compare a dummy or aquatic enemy without tackle. Each matchup uses 1,000 seeds starting at 270200, with timing ties starting at 271200. Experimental `original-class-weapon` changes only Breach Bow or Pulse Rod to +2 Attack Power in the disposable catalog. Compare against `class-weapon`.                                                                        |
| Expedition, `analysis/balance.ts --equipment-audit`                 | Maintained Floor 1 trips plus isolated comparisons. Add `--floor-2` for current Floor 2 trips without the isolated matrix. Full trips use seeds 28000–28099 per policy. Check actual loadout, allocation, threshold, mining and supply count. HP, loot, XP and potions carry within each trip. Travel and recovery can reverse a single-fight ranking. Population draws have their own denominator.                                  |
| Odds, `analysis/fishing-odds.ts "$DATABASE_URL"`                    | Maintained CSV using production ecology. Rank cases are invested Luck. The engine cap is a synthetic limit. Diagnostics on stderr compare four 100,000-cast samples and 500 finite-stock sessions per habitat. The latter stop at a hostile or exhausted bait.                                                                                                                                                                       |
| Aquatic opponents, `analysis/aquatic-encounters.ts "$DATABASE_URL"` | Maintained text tables, seed 0xf25001, 1,500 full-HP fights per cell and 500 sessions per supply case. Compare bare Luck and prepared Dexterity against the dummy. Costs assume replacement Lesser and Revival Potions. Ineligible tackle combinations are hypothetical fights without a catch cycle. Cycle estimates use repeat rewards at fixed odds.                                                                              |
| Fishing sessions, `analysis/fishing-sessions.ts "$DATABASE_URL"`    | Maintained JSON, 120 sessions per policy and 800 isolated fights per cell starting at 0xf28000. Combat and drops in sessions use offsets 0x100000 and 0x200000. Equipment and invested ranks stay fixed as earned XP changes natural stats. Track daily abundance, stock, releases, first rewards, cash and HP. Gear costs are separate. `net` includes held fish and unused purchased bait. `cashChange` measures spendable change. |
| Sensitivity, add `--experiments` to the session command             | Experimental sections compare zero catch bonus, catalog enemy stats, normal frenzy, ordinary victory gold and standard equipment against the named changes in `policy`, `variant` and `build`. Signature gear replaces one slot. The 48 HP Carapace is hypothetical. Pair identical starting HP fractions. Affinity `gear` uses Surveyor Lens with 40 Luck. `engine` probes the cap.                                                 |
| Progression, `playtests/signed-in.mjs` and `--v28`                  | Maintained signed-in HTTP journeys. Default seeds 2701–2706 cover drills, fishing, classes, progression and Ruins. The longer run uses 38000 onward for 20 or six characters per policy. Inspect milestones, expenses and outcomes. A 50-cast unbaited Spring session replaces the retired net, buys starter tackle, releases hostiles and counts receipt XP. Fifty is a comparison budget.                                          |
| Isolated fights, `analysis/ruins-combat.ts`                         | Compare fixed builds against current Ruins enemies and paired training dummies. Add `--historical` to switch builds.                                                                                                                                                                                                                                                                                                                 |
| Mining, `analysis/ruins-mining.ts`                                  | Maintained layout checks against saved definitions over 10,000 visits per floor starting at 28000. Separate from expedition profitability.                                                                                                                                                                                                                                                                                           |

## Read the reports

To check a small Dominion comparison, run `yarn node --import tsx scripts/analysis/dominion-training.ts --sample`. It uses seeds 1–64 against dummy 8 for level 3 builds and a level 8 Ranger with seven Dexterity ranks. The full CSV keeps its original matchups and 10,000 trials per row.

In the fishing JSON, read `count` out of `trials` before interpreting `observedOnly` for targets, drops and level gains. A session that ends before the event contributes to trials only. For example, two successes at fights 2 and 4 plus one miss give a conditional mean of 3 fights across two successes in three trials. This does not predict how long an unlimited session would take.

Sustained Dominion rows now expose `nextLevel` in fights. The existing `stats.nextLevelFight` fields contain the same conditional statistics. Fishing `nextLevel` uses casts. With no observations the mean, standard error and percentiles are all `null`. One observation has a mean and percentiles but no estimated standard error. A drop with zero net gold still contributes zero to `drops.netAtDrop`. Other economic summaries still include every session.

```sh
yarn db:migrate
yarn db:seed
yarn node --import tsx scripts/analysis/fishing-odds.ts "$DATABASE_URL" > "$out/odds.csv" 2> "$out/draws"
yarn node --import tsx scripts/analysis/dominion-training.ts > "$out/dominion.csv"
yarn node --import tsx scripts/playtests/signed-in.mjs --v28 > "$out/journeys"
node scripts/analysis/summarize-balance.mjs "$out/trips" "$out/journeys" "$out/dominion.csv" > "$out/summary.json"
```

The reader groups expedition policies and allocations, signed-in milestones and Dominion rows. Keep the balance JSON on its final line and each journey object on its own line after the seed notice. The historical half-HP Warden selection is empty for equipment mode. Dominion `mean_remaining_hp` includes losses and draws. Mean HP on wins divides by wins alone and is undefined without wins. In the first universal row, all 10,000 fights win, yielding 10 gold and 10 XP each, with mean remaining HP 28.851 out of 30. Simulated combat time and local HTTP seconds cannot measure a person's reading or decision time.

In the fresh Spring starter row, Supreme Flounder has about 0.45% probability **given a bite** and 0.16% **per cast** after multiplying by the 35% bite chance. Expected casts are the reciprocal of the latter only under fixed conditions. The chance of missing for 100 identical independent casts is about 85%. Actual catches deplete abundance. CSV XP and gross value cover ordinary repeats, excluding discovery and encounter rewards. Purchased bait costs its price times consumption probability. Using caught bait sacrifices its sale value. A drop chance per victory requires winning first. Report successes over all trials alongside conditional waits among successful runs. Use win intervals or session standard errors, increase samples for rare events and check multiple builds before recommending a change. Follow up with [manual play](../planning/playtesting.md).

## Historical boundaries

- [Isolated Ruins fights](../../scripts/analysis/ruins-combat.ts) pair fixed alpha builds with current enemies and training dummies. The `--historical` option changes only the builds. See the [playtesting guide](../planning/playtesting.md#repeatable-simulations) for interpretation.
- [Historical combat fixtures](../../scripts/fixtures/legacy-combat.ts) still supply Precision and 10% Surge for paired comparisons. Current Ranger and Arcanist inputs come from the equipped loadout.
- Without `--equipment-audit` or `--integrated-ruins` the balance tool mixes historical passive comparisons and legacy fishing with current progression and runtime expeditions. Default and `--ruins-only` use saved Floor 1, `--floor-2` version 3 and `--specials` or `--signet-only` version 4. `--mining-current` selects current floors and `--gather` adds mining.
- For immediate checkout and net journeys, run `yarn node --import tsx scripts/playtest-v2-integrated.mjs` at `d12c114` with or without `--v28`. See the [fishing baseline](../audits/2026-12-15-f2-8a-fishing-balance-baseline.md) and [experiment protocol](../audits/2026-12-17-f2-8b-1-fishing-balance-experiments.md) for the original policies. The base `8764e8e` still contains the earlier analysis fixtures but its HTTP and optional browser paths fail at retired checkout.

### Archived simulations

Use the filenames from the checkout you are replaying. Historical audits retain the commands used at the time. Run each retired tool with the rules it was written for. For example, the V2.1 combat experiment applies a candidate Speed curve before calling the simulator. Running it against today's simulator could apply that curve twice. For current balance work use the [maintained commands](#match-the-tool-to-the-question).

The source links below identify runnable snapshots. Use the revision recorded in an audit when available. Label a run against a different revision as a replay. The [playtesting guide](../planning/playtesting.md#repeatable-simulations) explains how to interpret the results.

| Snapshot  | Scripts in that revision                                                                                                                                                                                                                                                                                                                                                                                                      | Question                                                                |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `4009da5` | [playtest-battle.ts](https://github.com/damenend/drevan/blob/4009da5940fbce598f2ad354410daccdbd4d8adc/scripts/playtest-battle.ts), [audit-battle.ts](https://github.com/damenend/drevan/blob/4009da5940fbce598f2ad354410daccdbd4d8adc/scripts/audit-battle.ts)                                                                                                                                                                | How did starter gear, stats and timing affect early fights?             |
| `4009da5` | [playtest-progression.ts](https://github.com/damenend/drevan/blob/4009da5940fbce598f2ad354410daccdbd4d8adc/scripts/playtest-progression.ts), [playtest-level-cap.ts](https://github.com/damenend/drevan/blob/4009da5940fbce598f2ad354410daccdbd4d8adc/scripts/playtest-level-cap.ts), [playtest-level-100.ts](https://github.com/damenend/drevan/blob/4009da5940fbce598f2ad354410daccdbd4d8adc/scripts/playtest-level-100.ts) | How quickly did the original builds gain levels?                        |
| `4009da5` | [playtest-staging.ts](https://github.com/damenend/drevan/blob/4009da5940fbce598f2ad354410daccdbd4d8adc/scripts/playtest-staging.ts), [playtest-v2-combat.ts](https://github.com/damenend/drevan/blob/4009da5940fbce598f2ad354410daccdbd4d8adc/scripts/playtest-v2-combat.ts)                                                                                                                                                  | How did staging sessions and proposed combat rules compare before V2.2? |
| `6641012` | [playtest-v2-classes.ts](https://github.com/damenend/drevan/blob/6641012f66d211b91f49a41d0d0ebc95c2868b81/scripts/playtest-v2-classes.ts)                                                                                                                                                                                                                                                                                     | How did passive abilities affect level 3 matchups?                      |
| `04e61f1` | [playtest-v2-aptitudes.ts](https://github.com/damenend/drevan/blob/04e61f1270096263560b9f4be6264997b1c7e9d6/scripts/playtest-v2-aptitudes.ts)                                                                                                                                                                                                                                                                                 | How did candidate aptitude bonuses affect combat and fishing?           |
| `b10ec95` | [playtest-v2-equipment.ts](https://github.com/damenend/drevan/blob/b10ec9522445f6ec4b59727dde4c6c2bb902155a/scripts/playtest-v2-equipment.ts)                                                                                                                                                                                                                                                                                 | How did early class weapons compare at fixed HP?                        |

For example, export the pre-V2.2 tools from the repository root. Use the snapshot's Node version, lockfile and disposable game data. Change both the revision and the filename for another comparison.

```sh
(
  set -eo pipefail
  replay=$(mktemp -d)
  git archive 4009da5940fbce598f2ad354410daccdbd4d8adc | tar -x -C "$replay"
  cd "$replay"
  nvm use
  yarn install --immutable
  export NODE_ENV=test DATABASE_URL="$replay/game.sqlite" SESSION_DB_PATH="" DOTENV_CONFIG_PATH="$replay/no.env"
  yarn node --import tsx scripts/playtest-battle.ts
)
```

### Replaying an epic snapshot

Squashing the Ruins epic left some intermediate commits outside the history of `main`. The original PR heads provide identical source trees, including the scripts, lockfiles and game rules. From the repository root, fetch the chosen PR and check its tree before exporting it. For example, to replay the class comparison, substitute the following commands for the `git archive` line above and use `yarn node --import tsx scripts/playtest-r27b2.ts` for the final command.

```sh
git fetch --no-tags origin refs/pull/89/head
test "$(git rev-parse 'FETCH_HEAD^{tree}')" = 2fdbdb3830344ceb9f5d9bb788fe067b392791ee
git archive FETCH_HEAD | tar -x -C "$replay"
```

- The [class audit](../audits/r27b2-class-balance.md#reproduce) uses [playtest-r27b2.ts](https://github.com/damenend/drevan/blob/531bc1c5f5406ddc0c019840629600e41a9fe58f/scripts/playtest-r27b2.ts) from PR #89, matching `f18f624`. The later alpha.4 checkout contains different combat and equipment rules.
- The [mining audit](../audits/r26-mining.md#reproduce) explains how to generate all six inputs for [compare-ruins-mining.mjs](https://github.com/damenend/drevan/blob/2bb3203dd729f247d366281dde3db2d9ce1ebb91/scripts/compare-ruins-mining.mjs) using PRs #84 and #85. Use separate directories for the two snapshots. For current deposit placement checks use [the mining audit tool](../../scripts/analysis/ruins-mining.ts).

## Verification

`yarn typecheck:analysis` checks maintained TypeScript and imported helpers without emitting application files. `yarn check` also runs `yarn node --import tsx --test tests/analysis-tools.test.ts` as part of the suite. The JavaScript journeys need separate runs. Use both integrated commands and `DREVAN_F28A_BROWSER_OUTPUT="$out/browser.json" yarn test:a11y` alongside a separate `yarn test:a11y`. The optional browser report includes purchase, catch sale, fishing and recovery evidence. Both journeys verify review, explicit confirmation and receipt balances. HTTP also retries confirmation. Keep [human review](testing.md) separate.
