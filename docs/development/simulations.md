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
yarn node --import tsx scripts/playtest-v28-balance.ts --equipment-audit --floor-2 --sample > "$out/trips"
tail -n 1 "$out/trips" | node -e 'for (const t of JSON.parse(require("node:fs").readFileSync(0,"utf8")).expeditions) console.log(t.id,t.seed,t.enemiesDefeated,t.floors[0].completed,t.outcome,t.replacementNet)'
```

Repeat the last two commands with another output name. Compare those gameplay fields. Save untracked sources separately, since Git diff omits them. Record the command, revision, local patch, Node and Yarn versions, catalog digest when available, policy, sample count and seed range with each report.

At seed 28000 the level 5 Ranger with the **proposal** bow wins four fights, recalls and leaves the floor incomplete. The run pays 265 XP and 235 gold. Subtract 19 for recovery and 40 to replace eight missing potions at five each, leaving **176 gold**. Six gold of material buyback value remains unsold. The level 27 caster with the Signet clears the floor and exits. Read `floors[0].completed` for completion, `outcome` for the return and `enemiesDefeated` for victories. Floor 2 can clear without a Floor 1 bonus. One trip checks accounting and cannot establish a win rate.

## Compare integrated Ruins trips

After the [disposable setup](#try-four-trips), run both current floors. Append `--sample` before redirection for just seed 28000 (18 and 36 trips). The full matrix repeats each build and policy with seeds 28000–28099.

```sh
yarn node --import tsx scripts/playtest-v28-balance.ts --integrated-ruins > "$out/first"
yarn node --import tsx scripts/playtest-v28-balance.ts --integrated-ruins --floor-2 > "$out/second"
```

Read the last line of each file as JSON. Pair `expeditions` by build `id` and `seed`, holding either `supply` (two or eight Lesser Potions) or `policy` fixed. Floor 1 checks a stair round trip on the walk out. Count `floors[0].completed` even when the receipt includes another floor. Floor 2 starts unlocked. Both policies visit the chamber if supplies last. Only `boss` engages. Distinguish `reachedBoss`, `specialVictories` and a completed floor. The separate `rematches` use extra supplies to check repeat rewards. See the [integrated balance audit](../audits/r29a-integrated-balance.md) for loadouts, accounting and limits.

## Match the tool to the question

Use `yarn node --import tsx scripts/NAME` with the filename and arguments below. Each SQLite argument means the fresh file prepared in the next section. Campaigns are opt-in.

| Question and command                                                 | Purpose and interpretation                                                                                                                                                                                                                                                                                                                                                                                                           |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Training, `playtest-v2-dominion.ts`                                  | Maintained CSV. Each row resets owned gear, class, ranks and HP for seeds 1–10000. Includes a wounded start. XP and gold each pay ten per dummy level on victory. Sanctum models full recovery at one gold per HP plus revival to 1 HP after defeat. The potion alternative buys full doses and chooses the cheaper final dose or healing. Assumes sufficient funds.                                                                 |
| Equipment, `playtest-v28-balance.ts --equipment-audit --combat-only` | Maintained builds and level 27 reference using eligible gear. Compare a dummy or aquatic enemy without tackle. Each matchup uses 1,000 seeds starting at 270200, with timing ties starting at 271200. Experimental `original-class-weapon` changes only Breach Bow or Pulse Rod to +2 Attack Power in the disposable catalog. Compare against `class-weapon`.                                                                        |
| Expedition, `playtest-v28-balance.ts --equipment-audit`              | Maintained Floor 1 trips plus isolated comparisons. Add `--floor-2` for current Floor 2 trips without the isolated matrix. Full trips use seeds 28000–28099 per policy. Check actual loadout, allocation, threshold, mining and supply count. HP, loot, XP and potions carry within each trip. Travel and recovery can reverse a single-fight ranking. Population draws have their own denominator.                                  |
| Odds, `analyze-fishing-v2.ts "$DATABASE_URL"`                        | Maintained CSV using production ecology. Rank cases are invested Luck. The engine cap is a synthetic limit. Diagnostics on stderr compare four 100,000-cast samples and 500 finite-stock sessions per habitat. The latter stop at a hostile or exhausted bait.                                                                                                                                                                       |
| Aquatic opponents, `analyze-aquatic-encounters.ts "$DATABASE_URL"`   | Maintained text tables, seed 0xf25001, 1,500 full-HP fights per cell and 500 sessions per supply case. Compare bare Luck and prepared Dexterity against the dummy. Costs assume replacement Lesser and Revival Potions. Ineligible tackle combinations are hypothetical fights without a catch cycle. Cycle estimates use repeat rewards at fixed odds.                                                                              |
| Fishing sessions, `playtest-f28a-fishing.ts "$DATABASE_URL"`         | Maintained JSON, 120 sessions per policy and 800 isolated fights per cell starting at 0xf28000. Combat and drops in sessions use offsets 0x100000 and 0x200000. Equipment and invested ranks stay fixed as earned XP changes natural stats. Track daily abundance, stock, releases, first rewards, cash and HP. Gear costs are separate. `net` includes held fish and unused purchased bait. `cashChange` measures spendable change. |
| Sensitivity, add `--experiments` to the session command              | Experimental sections compare zero catch bonus, catalog enemy stats, normal frenzy, ordinary victory gold and standard equipment against the named changes in `policy`, `variant` and `build`. Signature gear replaces one slot. The 48 HP Carapace is hypothetical. Pair identical starting HP fractions. Affinity `gear` uses Surveyor Lens with 40 Luck. `engine` probes the cap.                                                 |
| Progression, `playtest-v2-integrated.mjs` and `--v28`                | Maintained signed-in HTTP journeys. Default seeds 2701–2706 cover drills, fishing, classes, progression and Ruins. The longer run uses 38000 onward for 20 or six characters per policy. Inspect milestones, expenses and outcomes. A 50-cast unbaited Spring session replaces the retired net, buys starter tackle, releases hostiles and counts receipt XP. Fifty is a comparison budget.                                          |
| Mining, `audit-ruins-mining.ts`                                      | Maintained layout checks against saved definitions over 10,000 visits per floor starting at 28000. Separate from expedition profitability.                                                                                                                                                                                                                                                                                           |

## Read the reports

To check a small Dominion comparison, run `yarn node --import tsx scripts/playtest-v2-dominion.ts --sample`. It uses seeds 1–64 against dummy 8 for level 3 builds and a level 8 Ranger with seven Dexterity ranks. The full CSV keeps its original matchups and 10,000 trials per row.

In the fishing JSON, read `count` out of `trials` before interpreting `observedOnly` for targets, drops and level gains. A session that ends before the event contributes to trials only. For example, two successes at fights 2 and 4 plus one miss give a conditional mean of 3 fights across two successes in three trials. This does not predict how long an unlimited session would take.

Sustained Dominion rows now expose `nextLevel` in fights. The existing `stats.nextLevelFight` fields contain the same conditional statistics. Fishing `nextLevel` uses casts. With no observations the mean, standard error and percentiles are all `null`. One observation has a mean and percentiles but no estimated standard error. A drop with zero net gold still contributes zero to `drops.netAtDrop`. Other economic summaries still include every session.

```sh
yarn db:migrate
yarn db:seed
yarn node --import tsx scripts/analyze-fishing-v2.ts "$DATABASE_URL" > "$out/odds.csv" 2> "$out/draws"
yarn node --import tsx scripts/playtest-v2-dominion.ts > "$out/dominion.csv"
yarn node --import tsx scripts/playtest-v2-integrated.mjs --v28 > "$out/journeys"
node scripts/summarize-v28-audit.mjs "$out/trips" "$out/journeys" "$out/dominion.csv" > "$out/summary.json"
```

The reader groups expedition policies and allocations, signed-in milestones and Dominion rows. Keep the balance JSON on its final line and each journey object on its own line after the seed notice. The historical half-HP Warden selection is empty for equipment mode. Dominion `mean_remaining_hp` includes losses and draws. Mean HP on wins divides by wins alone and is undefined without wins. In the first universal row, all 10,000 fights win, yielding 10 gold and 10 XP each, with mean remaining HP 28.851 out of 30. Simulated combat time and local HTTP seconds cannot measure a person's reading or decision time.

In the fresh Spring starter row, Supreme Flounder has about 0.45% probability **given a bite** and 0.16% **per cast** after multiplying by the 35% bite chance. Expected casts are the reciprocal of the latter only under fixed conditions. The chance of missing for 100 identical independent casts is about 85%. Actual catches deplete abundance. CSV XP and gross value cover ordinary repeats, excluding discovery and encounter rewards. Purchased bait costs its price times consumption probability. Using caught bait sacrifices its sale value. A drop chance per victory requires winning first. Report successes over all trials alongside conditional waits among successful runs. Use win intervals or session standard errors, increase samples for rare events and check multiple builds before recommending a change. Follow up with [manual play](../planning/playtesting.md).

## Historical boundaries

- At `4009da5940fbce598f2ad354410daccdbd4d8adc` use the [archived commands](../planning/playtesting.md#repeatable-simulations) for `playtest-battle.ts`, `audit-battle.ts`, `playtest-staging.ts`, `playtest-progression.ts`, `playtest-level-cap.ts`, `playtest-level-100.ts`, `playtest-v2-combat.ts` and `playtest-ruins.ts`. The external Speed curve belongs before V2.2. Today's Ruins command pairs fixed alpha stats with current enemies. `--historical` changes only the three builds.
- Historical `playtest-v2-classes.ts`, `playtest-v2-equipment.ts` and `playtest-v2-aptitudes.ts` use earlier assumptions. `playtest-r27b2.ts` compares staged class changes at `f18f624`. Keep `r27b1-combat.ts` for Precision and 10% Surge. Current Ranger and Arcanist inputs come from the equipped loadout. Historical runs on today's engine cannot reproduce an old release. Use a separate checkout with its lockfile, migrations and seed. Where an audit lacks a verified harness revision, label the result a replay.
- Without `--equipment-audit` or `--integrated-ruins` the balance tool mixes historical passive comparisons and legacy fishing with current progression and runtime expeditions. Default and `--ruins-only` use saved Floor 1, `--floor-2` version 3 and `--specials` or `--signet-only` version 4. `--mining-current` selects current floors and `--gather` adds mining. `compare-ruins-mining.mjs` expects six historical reports in order (R2.5 baseline, replay, Floor 1 skip and mine, Floor 2 skip and mine). Retain the original inputs for regression comparisons.
- For immediate checkout and net journeys use the integrated command at `d12c114` with or without `--v28`. See the [fishing baseline](../audits/2026-12-15-f2-8a-fishing-balance-baseline.md) and [experiment protocol](../audits/2026-12-17-f2-8b-1-fishing-balance-experiments.md) for the original policies. The base `8764e8e` still contains the earlier analysis fixtures but its HTTP and optional browser paths fail at retired checkout.

## Verification

`yarn typecheck:analysis` checks maintained TypeScript and imported helpers without emitting application files. `yarn check` also runs `yarn node --import tsx --test tests/analysis-tools.test.ts` as part of the suite. The JavaScript journeys need separate runs. Use both integrated commands and `DREVAN_F28A_BROWSER_OUTPUT="$out/browser.json" yarn test:a11y` alongside a separate `yarn test:a11y`. The optional browser report includes purchase, catch sale, fishing and recovery evidence. Both journeys verify review, explicit confirmation and receipt balances. HTTP also retries confirmation. Keep [human review](testing.md) separate.
