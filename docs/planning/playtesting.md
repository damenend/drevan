# Gameplay playtesting

Evaluate three different things deliberately: functional correctness, the gameplay experience, and numerical balance. A feature may work correctly without being enjoyable, and an enjoyable provisional feature need not be comprehensively balanced before ordinary development continues. Run commands from the repository root with the pinned Node and installed dependencies.

During current development, prefer small independently playable features, provisional values, focused deterministic tests, type checking and builds, and manual sessions. Verify persistence, transaction boundaries, stale submissions, eligibility, and edge cases in proportion to the feature's risk. Do not make large simulations, exhaustive matchup matrices, or speculative tuning a default gate.

## Solo staging baseline

The [November 30 staging audit](../audits/2026-11-30-solo-staging.md) records release checks and gameplay measurements for the earlier catalog. Keep those observations tied to that candidate. The current mechanics and the next candidate's deployment gates are tracked in the [roadmap](roadmap.md#alpha-deployment-gates).

## Extended solo alpha

The extended playtest starts after the selected candidate passes Gates 1–3. Spend about a week casually playing a single fresh character on the private deployment. Keep the same save across desktop and phone sessions. Start with the normal resources and choose activities, gear, supplies, and Attribute Point allocations as they interest you. Try resetting attributes and changing class when it fits your play. Record session length, activity mix, and level reached without setting quotas or target levels.

**Functional verification** asks whether rules, transactions, saved state, and recovery work. Run the required candidate checks before beginning. For a specific question about a high-level build or an edge case, set it up locally using [development Admin](../gameplay/character.md#admin-playtest-controls) or a disposable fixture. Production Admin stays disabled. Compare the same opponent before and after a single change such as equipping a weapon, switching class, or moving points between Fortitude and Speed. Record the conditions and outcome of each attempt.

**Gameplay experience** asks how the systems feel together over repeated sessions. Play toward whatever objective interests you, and briefly record what motivated you to take the next action or come back later.

| Area                  | What to notice during ordinary play                                                                                                                                                                                                                    |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Character progression | Early level-up pace and feedback, spending or banking points, the meaning of level 10, useful upgrade goals, and when progress starts to feel slow.                                                                                                    |
| Combat and builds     | Attack Power, Speed, Defense, Fortitude, preferred and other attributes, class identity and passive visibility, fight length, log readability, and whether wins and defeats make sense.                                                                |
| Equipment and economy | Whether upgrades are noticeable and worth saving for, tier skipping, gold income and spending, potions and recovery decisions, and whether fishing feels like a choice or a chore.                                                                     |
| Activity loop         | How naturally The Quarters, Dominion, Curious Emporium, Sanctum, The Driftwater, The Ruins, and The Conclave connect challenge, reward, recovery, and preparation. Notice tension, uncertainty, retreat, and whether rewards prompt another objective. |
| Repeated use          | Clicks, scrolling, navigation, confirmation, form behavior, action feedback, touch targets, readability, keyboard access and focus. Saving for an upgrade can be part of play. Extra navigation for a common action can make it tedious.               |
| Persistent play       | Short and long sessions, reopening tabs, refresh, back and forward, repeated submissions, expired sessions, orientation, and interrupted or changing network connections. Verify that the character's save still makes sense when returning.           |

**Numerical balance** can follow when an observation gives you a specific question. Flag recurring patterns such as grinding low-risk dummies, investing in one stat, skipping tiers, avoiding potions, or choosing a class for its passive. Record whether the strategy reduces choices, risk, activity variety, or enjoyment. Treat individual fights and efficient strategies as observations. Dedicated first-time-player and manual accessibility work remains in [milestone 6b](roadmap.md#6b-verify-floor-1-exploration-and-reduced-markers-medium).

### Accepted limitations

Level 100 is the mechanical ceiling. Developed content remains concentrated in approximately the first ten levels. Players will eventually outgrow The Ruins, and Dominion dummies may become the main higher-level combat activity. Equipment diversity is limited, and equipment, combat, and economy values are provisional. Item names, descriptions, and artwork may be placeholders. World-building is incomplete. Advanced itemization and endgame systems are deferred, as is external player testing.

### Temporary gameplay feature freeze

Begin the freeze when the foundations are complete and the initial candidate is privately deployed. Pause new gameplay features and speculative balance changes during the observation period.

| Finding                                                                          | Response                                                           |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Security vulnerability, data loss or corruption, or game-breaking defect         | Address immediately.                                               |
| Progression blocker                                                              | Fix if needed to continue.                                         |
| Accessibility concern                                                            | Record it and address it promptly if it prevents continued access. |
| Minor defect, UX friction, balance, missing content, new idea, naming or artwork | Record it for review.                                              |

If a fix needs deployment, record the change and the version or SHA before and after. Change as few gameplay variables as possible so observations stay interpretable.

### Session journal

Copy this Markdown into personal notes and fill in the fields that fit the session. Include positive observations. When an outcome matters, record the character state, opponent, equipment, attributes, and version so it can be revisited. Short notes are enough.

```markdown
## Session

- Date
- Version or release SHA
- Character level and class
- Device
- Approximate playtime

### What I did

### What felt enjoyable

### What felt frustrating or tedious

### Progression, combat, and build observations

### Equipment and economy observations

### UX, accessibility, and technical observations

### Bugs and unexpected behavior

### Ideas for future improvements

### What I wanted to do next

### Did I feel motivated to return?
```

### Review after the week

Group the notes by functional defects, data integrity and technical issues, accessibility and UX, progression, combat and attributes, equipment and economy, activities and content, positive experiences, and new ideas or design questions. For significant findings, capture what happened, under what conditions, how often, and how it affected progression or enjoyment. Record possible explanations and proposed follow-up separately so an initial theory remains open to revision.

Use the results to reassess the [roadmap](roadmap.md). Prioritize work backed by the observations and keep the rest as reference. A better-informed roadmap is the outcome of this week.

## Manual gameplay experience

Play a fresh character without Admin changes when evaluating progression or enjoyment. Use the [local Admin playtest controls](../gameplay/character.md#admin-playtest-controls) to set up isolated rule checks. During a session, ask:

- Does the player have a meaningful objective?
- Does productive play advance that objective?
- Are rewards desirable enough to pursue?
- Are preparation and progression decisions interesting and understandable?
- Is character improvement noticeable in the challenges the player can overcome?
- Do different builds provide recognizable advantages without making ordinary builds unusable?
- Is there a challenge the player wants to return and overcome?
- Does the player have a reason to return that is not a chore or punishment for absence?
- Is the player enjoying the game rather than merely evaluating its implementation?

Record observations as evidence, not as automatic mandates. Identify the objective attempted, character state, session length, decisions made, moments of confusion, desired rewards, and what the player wanted to do next.

## Repeatable simulations

Use controlled simulations when a numerical question is specific enough to compare. Preserve the historical procedures below; they are not required for every feature.

- Record the player build, opponent, rules under test, seed range, and fights
  per matchup. Change one rule or item value at a time and rerun the same fights.
- Read win rate alongside **mean HP on wins** and **mean attacks across all
  fights**. A higher win rate brings new fights into the winning group. More
  attacks can also mean a losing player survived longer.
- The CSV matches incoming hits by seed and attack order up to the point
  where either fight ends. The comparison isolates damage changes here
  because only Defense varies within each pair. For changes to Speed, attack
  order can change, so compare outcomes and each side's share of attacks.
- For economy comparisons, account for gold earned and missing HP on every
  outcome. At Sanctum, each HP restored costs one gold. The starter run
  resets HP between fights, so use a separate session playtest to assess how
  quickly someone can afford gear or recover after a loss.
- Keep deterministic rule checks in the [battle unit tests](../../tests/battle.test.ts).
  Record balance decisions with the matchups that support them. The [balance reports](../audits/balance-playtests.md) contain past results.

| Script in `scripts/`                                             | What it measures                                                                                                             |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| [playtest-ruins.ts](../../scripts/playtest-ruins.ts)             | Live player builds against each Floor 1 enemy and paired dummy. The optional `--historical` flag selects the earlier builds. |
| [playtest-battle.ts](../../scripts/playtest-battle.ts)           | Historical starter gear comparison with player-first ties.                                                                   |
| [audit-battle.ts](../../scripts/audit-battle.ts)                 | Historical stat, timing, and build sensitivity experiments.                                                                  |
| [playtest-progression.ts](../../scripts/playtest-progression.ts) | Historical early XP pacing.                                                                                                  |
| [playtest-level-cap.ts](../../scripts/playtest-level-cap.ts)     | Historical paths to level 10.                                                                                                |
| [playtest-level-100.ts](../../scripts/playtest-level-100.ts)     | Level 100 XP checkpoints, winning-bout pacing, and milestone combat viability.                                               |

```sh
node --import tsx scripts/playtest-ruins.ts > /tmp/drevan-ruins.csv
```

Run `node --import tsx scripts/playtest-level-100.ts > /tmp/drevan-level-100.csv` for XP checkpoints and carryover under three training policies. Its combat section uses fixed starter gear and Speed, without class bonuses, at every level. It runs 1,000 seeded bouts per allocation plan, character-level milestone, and representative dummy level. Net gold subtracts the cost of restoring all missing HP after each bout. The final scan reports the highest dummy with at least a 90% win rate and nonnegative mean gold after healing across 250 seeded bouts.

Run `node --import tsx scripts/playtest-staging.ts > /tmp/drevan-staging.csv` to compare builds using the current seeded equipment tiers and class rules. It also models early training sessions with automatic gear purchases and Sanctum recovery. Read the output alongside the assumptions in the [solo staging baseline](../audits/2026-11-30-solo-staging.md#how-the-simulations-ran).

For the historical starter equipment trial, run `node --import tsx scripts/playtest-battle.ts`. Expect 64 data rows, each covering 1,000 fights per combination of dummy level, offensive rating, and Defense. Explicit loadouts keep the trial reproducible after catalog changes.

The Ruins run prints 18 data rows with 1,000 seeded fights per row. It imports live enemy definitions without opening SQLite. Both modes start at full HP and use midpoint gold payouts so a separate reward roll cannot shift the combat rolls. This comparison omits travel, supplies, and drops.

## Full expeditions

Use a disposable, seeded game. Record starting gear and supplies, route, fights, carried HP, potions found and used, retreat or defeat, and net gold after healing. Record the discovered cache tiles and successful claims across expeditions. Compare exploration and encounter income with Dominion and The Driftwater using the [current discovery rules](../gameplay/ruins.md#exploration-discoveries). Check entry, a cache discovery, a mandatory encounter, victory with loot, a low-HP decision, and return to Nexaris. Note which actions are visible, where focus goes, and whether the Warden still feels like a tougher fight.

For a starter gear smoke check, equip both pieces on a fresh character after seeding. The Quarters should show 11 Attack Power and 3 Defense. Start a Dominion fight to confirm it uses those stats.

## Timed Dominion session

Start with a fresh account and play for 10 minutes
without Admin changes. Record character level, XP toward the next level,
stat choices, dummy levels, wins, defeats, gear purchases, and gold after
healing. Note when a harder dummy feels worth trying and when repeating the
same fight starts to feel slow. Use those observations to decide whether to
test a different XP curve or a less aggressive path to harder dummies.

## Recurring session checks

- **Early progression.** Repeat the starter-supplies playtest with the current Attack Power formula. Measure time and wins to the first few levels and to level 10, when players move up in dummy difficulty, how often they spend or save points, and how much they spend on healing.
- **Long-term progression.** Continue one primary manual-playtest character toward level 100. At regular level milestones, record lifetime XP, time played, activity mix, attributes, gear, supplies, gold, deaths, and which opponents still offer meaningful decisions. Keep the save between releases so pacing and accumulated inventory are experienced instead of reconstructed through Admin.
- **Ruins expeditions.** Track enemy difficulty, survival, retreat and defeat rates, and net gold after Sanctum healing. Record how often the Scavenger drop supplies usable healing. Measure how quickly materials and equipment accumulate, and record proceeds from sellback separately from encounter gold.
- **Economy.** Compare short, realistic sessions across training, fishing, contracts, exploration, equipment and material sales, and salvage. Account for Sanctum healing, gear purchases, and future crafting costs. Compare recipe costs with reagent sale values and gathering time. Keep rare ingredients tied primarily to gameplay if shops eventually stock basics.
- **Starter economy playtest.** Run separate 10-minute fishing and training sessions with fresh characters and the same starting gear. Record actions completed, gold earned, Sanctum costs, starter potions used, and gold kept after healing. Note how long it takes to earn 20 additional gold, the price of one starter gear piece. Characters start with 125 gold, three Lesser Potions, and one Revival Potion, so track earned gold separately. If a session ends before the player earns 20 gold, record their progress and ask whether either activity felt required to afford upgrades. Use a separate Ruins session to measure the value of equipment and material sales.
- **Activity roles.** Training builds combat progression, fishing offers steadier income, contracts reward bonus objectives, salvage supplies materials, exploration offers uncertain payouts, and The Forge gives players a place to invest in gear. Check that each activity has a reason to play. Keep average salvage resale at or below equipment buyback value even when a rare result can exceed it.
- **Combat builds.** Repeat the audit matchups with each new attribute, class bonus, allocation option, equipment modifier, enhancement, and enchantment. Include Speed and initiative, Defense, critical hits, and max HP. Start with training and repeat in practice PvP as soon as available. Compare equal investment and observed fight outcomes. Equal numerical bonuses can have very different effects.

- **PvE first.** Compare starter and better-prepared builds against ordinary and specialized foes. Repeat in practice PvP to look for competitive problems. For boss rewards, compare net payouts after healing across activities before adding cooldowns or limits.
- **Repeatable simulations.** As part of the combat audit (4), use a small script or test utility to run batches with controlled or seeded randomness. Reuse the same matchups before and after each change and swap fighter positions. Track win rates, remaining HP, attack counts, encounter duration, damage dealt and received, and how often fights reach the cap. For later effects, track activations per attack and per battle, bonus damage, peak stacks, and interactions with critical hits and long fights. Consider chance, magnitude, or explicit trigger and stack limits if the results show a problem with Speed or survivability. Keep the existing attack cap and define the outcome when a fight reaches it.

## Future balance phase

Once multiple equipment modifiers, class passives, enhancements, enchantments, and differentiated enemies coexist, consider reusable local tooling for build interactions, enemy matchups, dominant strategies, and competitive fairness. Seek multiple viable approaches with recognizable strengths and weaknesses rather than identical performance across every encounter. Simulations should guide focused manual sessions and should not replace them.
