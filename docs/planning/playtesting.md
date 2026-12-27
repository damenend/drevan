# Gameplay playtesting

Choose the method that answers the question. Run repository commands with the pinned Node version and installed dependencies.

| Method                              | What it can establish                                                  | Example                                                                             |
| ----------------------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Deterministic mathematical analysis | Exact values under stated rules and assumptions                        | Calculate how much Attack Power a point gives before and after class selection.     |
| Automated functional testing        | Whether code follows rules and saves state through an expected request | Verify that a failed potion purchase leaves gold and inventory unchanged.           |
| Numerical simulation                | Outcomes across repeated controlled scenarios                          | Compare two builds against the same opponent using the same seeds.                  |
| Manual gameplay                     | Whether activities, choices, and rewards feel worthwhile in context    | Play across several sessions and record what made a harder expedition worth trying. |

During current development, prefer small independently playable features, provisional values, focused deterministic tests, type checking and builds, and manual sessions. Verify persistence, transaction boundaries, stale submissions, eligibility, and edge cases in proportion to the feature's risk. Do not make large simulations, exhaustive matchup matrices, or speculative tuning a default gate.

## Solo staging baseline

The [November 30 staging audit](../audits/2026-11-30-solo-staging.md) records release checks and gameplay measurements for the earlier catalog. Keep those observations tied to that candidate. The current mechanics and the next candidate's deployment gates are tracked in the [roadmap](roadmap.md#alpha-deployment-gates).

## First alpha playtest findings

The first manual alpha playtest took one character from level 1 to level 10 on a mobile device. These observations describe a single run. Use them to choose what to test next and collect more evidence before tuning rewards or prices.

| Area              | Observation                                                                                                                                                                                                                   |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Early progression | Levels 1–10 felt repetitive because few new systems opened. Time to level 10 did not itself stand out as excessive. Class selection felt late because the player wanted customization and more build decisions.               |
| Dominion          | Harder dummies caused more damage for rewards that felt insufficient. Play often repeated several fights followed by Sanctum healing. Training became less attractive after trying expeditions.                               |
| The Ruins         | Exploring, navigating, fighting, discovering rewards, and managing supplies made expeditions the most engaging activity. Repeating the same Floor 1 route remained more efficient than harder dummies on the way to level 10. |
| The Driftwater    | The daily allowance ran out quickly. Fishing felt promising, with too little variation, choice, or character progression to sustain interest.                                                                                 |
| Equipment         | Upgrades felt incremental and gave the player little to save for or look forward to.                                                                                                                                          |
| Mobile usability  | Item tables caused friction on a phone. The affected screens and device conditions still need reproduction.                                                                                                                   |
| Economy           | The character had about 6,000 gold at level 10. Healing, potions, and equipment were the main expenses, with few desirable investments or consequential purchases.                                                            |

Choosing Arcanist exposed an uneven starting distribution of offensive attributes. The mathematics audit then showed that the three offensive attributes grant the same bonus before class selection and favor one investment afterward. Repeating Floor 1 may continue to outperform harder options for some builds. Check that hypothesis with matched sessions and include supplies, recovery, and retained loot. The [roadmap](roadmap.md#development-sequence) records the resulting priorities. A completed mobile run alone leaves deployment gates, extended desktop and mobile coverage, and first-time Floor 1 verification to their respective records.

The follow-up [character statistics and combat mathematics audit](../audits/2026-12-05-character-and-combat-mathematics.md) examined the current rules. The [V2 design record](character-progression-and-itemization-v2.md) captures the design response and open mechanics.

### V2.0 mobile item-table check

On baseline `dd78de08dae761f790a217ce6b58c468efbdca71`, a touch-enabled Chromium 158.0.8127.108 context opened The Quarters inventory (`/game`) and the Curious Emporium purchase and sale tables (`/game/store`). The disposable seed included a seven-digit stack quantity and an extra illustrated item called “Calibrated Expedition Survival and Emergency Recovery Kit” that appeared in all three tables.

| Viewport (CSS pixels) | Orientation | Observed wrapping                                                                                                                             |
| --------------------- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| 320 × 568             | Portrait    | All three tables stacked. The long fixture name took three lines in each.                                                                     |
| 390 × 844             | Portrait    | All three tables stacked. The long fixture name took two lines in each.                                                                       |
| 568 × 320             | Landscape   | All three tables stacked. The long fixture name took two lines in each.                                                                       |
| 844 × 390             | Landscape   | The purchase table stayed stacked and fit the long name on one line. Inventory and sales used columns and wrapped the long name to two lines. |

Seeded names stayed within their cells, including “Fractured Energy Core” in inventory and sales and “Superior Potion” in purchases. No tested table or page scrolled horizontally. The original observation leaves the device and exact friction unspecified. This attempt used Chromium emulation at default text sizing with external font requests disabled. Physical touch, enlarged text, and mobile Safari remain to be checked in [V2.7](v2-implementation-roadmap.md#v27-integrated-gameplay-verification).

## Second solo alpha playthrough

On December 7, 2026, the maintainer reported that the second solo alpha playthrough was complete and produced no additional findings. The maintainer concluded the gameplay freeze and authorized V2 development. This entry records the reported outcome. Candidate-specific evidence remains tracked under [deployment gates](roadmap.md#alpha-deployment-gates) and [dedicated Floor 1 verification](roadmap.md#6b-verify-floor-1-exploration-and-reduced-markers-medium).

## First manual V2 playthrough

On December 8, 2026, the maintainer reported a fresh level 1–10 Vanguard run, beginning with Dominion and regularly exploring The Ruins from about level 5. The session supplied qualitative evidence about early progression, specialization, gear, spending, and expeditions. The detailed observations, evidence limits, and recommended dispositions live in the integrated audit. [Manual Vanguard playthrough](../audits/2026-12-08-v27-integrated-gameplay.md#manual-vanguard-playthrough-december-8-2026) · [V2.7 verification status](v2-implementation-roadmap.md#v27-integrated-gameplay-verification)

## Code freeze

A Drevan code freeze pauses gameplay-related commits so the maintainer can deploy a stable build and spend time playing it. It starts when the maintainer calls the freeze and ends when the maintainer confirms gameplay development can resume. Record candidate verification and the freeze decision independently.

- **Start.** Record the candidate commit SHA and use it for release verification, deployment, and playtest notes. For the solo alpha, begin manual play after [Gates 1–3](roadmap.md#alpha-deployment-gates) pass.
- **During the freeze.** Pause gameplay features, balance changes, routine fixes, and gameplay refactors. Focus on deployment, manual play, and documentation. Use the [session journal](#session-journal) to capture defects, friction, and ideas for later review.
- **Urgent fixes.** Raise security or data integrity issues promptly. If a bug blocks play or access, bring it to the maintainer for a decision. Keep any fix narrow, verify the new candidate, and record the change and the before-and-after SHAs.
- **Resume.** Review the playtest notes with the maintainer and use the findings to choose the next gameplay work.

### V2.8 freeze

The freeze began December 8, 2026, when the maintainer approved `0.1.0-alpha.2` at `5d045f62d41d8f095890c1c7bc5306bcb680cd7e` for the private solo playtest. The maintainer verified the private deployment on that SHA, including session and save continuity after reboot. It was the baseline for the extended solo playtest. [Deployment record](../audits/2026-12-08-v28-upgrade-rollback-rehearsal.md#private-droplet-rollout)

On December 13, 2026 (Central time), the maintainer closed the extended solo playtest as successful with no reported gameplay blockers. The maintainer accepted the final automated verification and balance audit and its nonblocking findings. The applicable private deployment and recovery evidence was complete. The supervised application-code deployment passed, and the maintainer approved routine compatible deployment. The maintainer formally lifted the gameplay freeze on December 13, so gameplay development may resume. Gate 6, external tester onboarding, and public release remain deferred. [Final V2 disposition](../audits/2026-12-13-v28-final-verification.md#final-maintainer-disposition) · [Deployment and routine approval](../audits/2026-12-13-alpha-compatible-gameplay-deployment.md)

## Extended solo alpha

The extended playtest starts after the selected candidate passes Gates 1–3. Spend about a week casually playing a single fresh character on the private deployment. Keep the same save across desktop and phone sessions. Start with the normal resources and choose activities, gear, supplies, and Aptitude Point allocations as they interest you. Try resetting aptitudes and changing class when it fits your play. Record session length, activity mix, and level reached without setting quotas or target levels.

**Functional verification** asks whether rules, transactions, saved state, and recovery work. Run the required candidate checks before beginning. For a specific question about a high-level build or an edge case, set it up locally using a disposable fixture. Compare the same opponent before and after a single change such as equipping a weapon, switching class, or moving points between Fortitude and Speed. Record the conditions and outcome of each attempt.

**Gameplay experience** asks how the systems feel together over repeated sessions. Play toward whatever objective interests you, and briefly record what motivated you to take the next action or come back later.

| Area                  | What to notice during ordinary play                                                                                                                                                                                                                    |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Character progression | When build choices first appear, readiness to choose a class, spending or banking points, useful later milestones and upgrades, and where play starts to feel repetitive.                                                                              |
| Combat and builds     | Attack Power, Speed, Defense, maximum HP, aptitudes, class identity and passive visibility, fight length, log readability, and whether wins and defeats make sense.                                                                                    |
| Equipment and economy | Whether upgrades are noticeable and worth saving for, tier skipping, gold income and spending, potions and recovery decisions, and whether fishing feels like a choice or a chore.                                                                     |
| Activity loop         | How naturally The Quarters, Dominion, Curious Emporium, Sanctum, The Driftwater, The Ruins, and The Conclave connect challenge, reward, recovery, and preparation. Notice tension, uncertainty, retreat, and whether rewards prompt another objective. |
| Repeated use          | Clicks, scrolling, navigation, confirmation, form behavior, action feedback, touch targets, readability, keyboard access and focus. Saving for an upgrade can be part of play. Extra navigation for a common action can make it tedious.               |
| Persistent play       | Short and long sessions, reopening tabs, refresh, back and forward, repeated submissions, expired sessions, orientation, and interrupted or changing network connections. Verify that the character's save still makes sense when returning.           |

**Numerical balance** can follow when an observation gives you a specific question. Flag recurring patterns such as grinding low-risk dummies, investing in one stat, skipping tiers, avoiding potions, or choosing a class for its passive. Record whether the strategy reduces choices, risk, activity variety, or enjoyment. Treat individual fights and efficient strategies as observations. Dedicated first-time-player and manual accessibility work remains in [milestone 6b](roadmap.md#6b-verify-floor-1-exploration-and-reduced-markers-medium).

### Accepted limitations

Level 100 is the mechanical ceiling. Developed content remains concentrated in approximately the first ten levels. Higher-level training dummies are available while playable expeditions currently end at Floor 1. Equipment diversity is limited, and equipment, combat, and economy values are provisional. Item names, descriptions, and artwork may be placeholders. World-building is incomplete. Advanced itemization and endgame systems are deferred, as is external player testing.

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

Review the playtest findings alongside the maintainer’s parallel creative exploration. Use both to choose which experiences to develop first in The Ruins, which existing systems need support, and which questions need another focused session. Record the resulting priorities in the [roadmap](roadmap.md).

## Manual gameplay experience

Play a fresh character when evaluating progression or enjoyment. For isolated rule checks, use a [disposable database fixture](../development/testing.md). Use these questions during a session:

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

Start with the [simulation reference](../development/simulations.md) for current comparisons, seeds and disposable setup. Use controlled simulations when a numerical question is specific enough to compare. Preserve the historical procedures below; they are not required for every feature.

- Record the player build, opponent, rules under test, seed range, and fights
  per matchup. Change one rule or item value at a time and rerun the same fights.
- In the historical starter comparison, read win rate alongside **mean HP on wins** and **mean attacks across all
  fights**. A higher win rate brings new fights into the winning group. More
  attacks can also mean a losing player survived longer.
- The starter CSV matches incoming hits by seed and attack order up to the point
  where either fight ends. The comparison isolates damage changes here
  because only Defense varies within each pair. For changes to Speed, attack
  order can change, so compare outcomes and each side's share of attacks.
- For economy comparisons, account for gold earned and missing HP on every
  outcome. At Sanctum, each HP restored costs one gold. The starter run
  resets HP between fights, so use a separate session playtest to assess how
  quickly someone can afford gear or recover after a loss.
- Keep deterministic rule checks in the [battle unit tests](../../tests/battle.test.ts).
  Record balance decisions with the matchups that support them. The [balance reports](../audits/balance-playtests.md) contain past results.

| Script in `scripts/`                                             | What it measures                                                                                                               |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| [playtest-ruins.ts](../../scripts/playtest-ruins.ts)             | Fixed alpha builds against every imported enemy and paired dummy. The optional `--historical` flag selects the earlier builds. |
| [playtest-battle.ts](../../scripts/playtest-battle.ts)           | Historical starter gear comparison with player-first ties.                                                                     |
| [audit-battle.ts](../../scripts/audit-battle.ts)                 | Historical stat, timing, and build sensitivity experiments.                                                                    |
| [playtest-progression.ts](../../scripts/playtest-progression.ts) | Historical early XP pacing.                                                                                                    |
| [playtest-level-cap.ts](../../scripts/playtest-level-cap.ts)     | Historical paths to level 10.                                                                                                  |
| [playtest-level-100.ts](../../scripts/playtest-level-100.ts)     | Historical level 100 XP checkpoints, winning-bout pacing, and milestone combat viability.                                      |

```sh
node --import tsx scripts/playtest-ruins.ts > /tmp/drevan-ruins.csv
```

At `4009da5` run `node --import tsx scripts/playtest-level-100.ts > /tmp/drevan-level-100.csv` for XP checkpoints and carryover under three training policies. Its combat section uses fixed starter gear and Speed, without class bonuses, at every level. It runs 1,000 seeded bouts per allocation plan, character-level milestone, and representative dummy level. Net gold subtracts the cost of restoring all missing HP after each bout. The final scan reports the highest dummy with at least a 90% win rate and nonnegative mean gold after healing across 250 seeded bouts.

The staging script used the pre-V2 progression and class rules. Run `node --import tsx scripts/playtest-staging.ts` at pre-V2.2 checkout `4009da5` for that comparison. Use the same checkout for the archived V2.1 combat comparison, which applies the candidate Speed curve outside the simulator. [Solo staging baseline](../audits/2026-11-30-solo-staging.md#how-the-simulations-ran) · [V2.1 comparison](character-progression-and-itemization-v2.md#first-combat-comparison)

For the historical starter equipment trial on the same pre-V2.2 checkout, run `node --import tsx scripts/playtest-battle.ts`. Expect 64 data rows, each covering 1,000 fights per combination of dummy level, offensive rating, and Defense. Explicit loadouts keep the trial reproducible after catalog changes.

The pre-V2.2 Ruins run at `4009da5` prints 18 data rows. At the ENG.6b.5 base, three fixed builds × 12 enemies (including later floors and special encounters) × two opponents give **72 rows** with 1,000 seeded fights each. The default and `--historical` change build values only. Mean HP covers all attempts. It imports live enemy definitions without opening SQLite. Both modes start at full HP and use midpoint gold payouts so a separate reward roll cannot shift the combat rolls. This comparison omits travel, supplies, and drops.

## Full expeditions

Use a disposable, seeded game. Record starting gear and supplies, route, fights, carried HP, potions found and used, retreat or defeat, and net gold after healing. Record the discovered cache tiles and successful claims across expeditions. Compare exploration and encounter income with Dominion and The Driftwater using the [current discovery rules](../gameplay/ruins.md#exploration-discoveries). Check entry, a cache discovery, a mandatory encounter, victory with loot, a low-HP decision, and return to Nexaris. Note which actions are visible, where focus goes, and whether the Warden still feels like a tougher fight.

For a starter gear smoke check, equip both pieces on a fresh character after seeding. The Quarters should show 11 Attack Power and 3 Defense. Start a Dominion fight to confirm it uses those stats.

## Timed Dominion session

Start with a fresh account and play for 10 minutes
through ordinary gameplay. Record character level, XP toward the next level,
stat choices, dummy levels, wins, defeats, gear purchases, and gold after
healing. Note when a harder dummy feels worth trying and when repeating the
same fight starts to feel slow. Use those observations to identify where new
choices or better incentives could improve progression.

## Activity reward comparisons

Compare timed training, fishing, and expedition sessions with comparable characters, gear, and starting supplies. Include a familiar low-risk route and a harder option where available. Record XP and net gold per time spent, including travel, recovery, and preparation. Record HP lost, healing and consumable costs, gear requirements, defeats or retreat, and item rewards. Keep retained loot visible separately from sale proceeds and account for supplies gained and used. This lets a useful drop or a better-equipped build explain a difference in how a route pays off.

Use small deterministic calculations from current rewards and costs to explain specific observations, then verify them in actual play. Ask whether the harder option gives players a reason to prepare and take a risk, and whether each activity still serves its purpose.

## V2.7 maintainer verification

**Outcome.** The maintainer reported the remaining manual gameplay, mobile, and accessibility verification complete on December 8, 2026. The integrated audit records the brief report and closeout disposition. The checklist below remains available for reproductions and later regression sessions. [Manual verification record](../audits/2026-12-08-v27-integrated-gameplay.md#maintainer-session-and-candidate-gate)

Use the December 8 Vanguard run for early progression, first class choice, gear longevity, and ordinary Floor 1 exploration. Continue on an existing low-level save or use a comparable disposable character for these focused sessions. Record the build SHA and observations that affect the candidate decision. [Vanguard observations and evidence limits](../audits/2026-12-08-v27-integrated-gameplay.md#manual-vanguard-playthrough-december-8-2026)

### Timed activities

- [ ] Run about five minutes each of safe Dominion training, harder Dominion training, and Driftwater fishing. Record both dummy levels. Choose the harder target where healing frequency or defeat risk could affect the choice. Use one natural Ruins outing for the fourth comparison. Include preparation and recovery in all elapsed times.
- [ ] Keep starting conditions as comparable as practical. Use one copy of the record per activity. If the character levels up, changes gear, or runs into a cast limit, record when it happened.

| Field      | Record                                                                                                     |
| ---------- | ---------------------------------------------------------------------------------------------------------- |
| Session    | Date, build SHA, activity, dummy level or Floor 1 objective, actual elapsed minutes                        |
| Character  | Starting level, class, equipment, invested aptitudes, starting HP and supplies                             |
| Rewards    | XP, gross gold, item-sale proceeds, and equipment and materials retained                                   |
| Costs      | Gold spent on revival/healing and purchased supplies, net gold as gross plus sales minus those costs       |
| Supplies   | Consumables bought, used and acquired, with quantities                                                     |
| Outcomes   | Bouts/casts/moves if convenient, defeats or retreats, major gear or spending decisions                     |
| Experience | What was enjoyable, whether the rewards felt worthwhile, and whether you would repeat or switch activities |

### Aptitudes and progression

- [ ] Review an allocation, confirm it, and use the free reset. Check the available point count, rank changes, and review clarity. Try Luck for fishing or Ruins rewards and Endurance for supplies. Compare perceived value with Dexterity from the Vanguard run. Record changes in gear or spending and any reason to reset before another activity.
- [ ] With an Endurance bonus active, compare one potion in The Quarters, Emporium Buy, and Ruins Consumables. Predict the effective capacity and then use it while missing less HP than that capacity. Check that feedback matches HP gained. After resetting, check that capacity reflects the current build.

### Expeditions

- [ ] Make a deliberate Floor 1 clear attempt using ordinary gear and a realistic supply budget. Three or four Lesser Potions gives a useful reference. Record potion decisions, encounter pressure, the clear bonus and retained loot. Use this outing for the timed comparison if practical.
- [ ] Walk out or Recall voluntarily, recover, and re-enter. Record what prompted the exit, recovery costs, and whether re-entry felt practical. Observe defeat, the summary and revival on a disposable save if the ordinary session supplies no defeat.
- [ ] Keep observations from a first-time player using reduced markers in the separate [Floor 1 assessment](roadmap.md#6b-verify-floor-1-exploration-and-reduced-markers-medium).

### Physical phone and assistive technology

- [ ] On a physical phone in portrait and landscape, browse and paginate inventory and both Emporium views. Check long names and descriptions, touch targets, quantity inputs, purchase and sale checkout, and reflow at enlarged text settings.
- [ ] With a keyboard, verify tab order, visible focus, checkout, aptitude allocation and reset, map movement and potion use. Check where focus lands after actions. Repeat the relevant flows with a screen reader. Listen for control names, the effective capacity on the potion control, actual healing feedback, checkout and aptitude results, and movement feedback.
- [ ] Record device, OS, browser, input method, assistive technology and version, orientation, text size or zoom, and any display settings. Note the scenario and outcome for each setup. [Accessibility regression procedure](../design/accessibility.md#regression-procedure)

Record any material finding with the action, outcome, and impact. Link the session evidence and maintainer disposition from the [V2.7 candidate gate](../audits/2026-12-08-v27-integrated-gameplay.md#maintainer-session-and-candidate-gate).

## Recurring session checks

Apply these checks to the systems available in the build under review. Future activities, equipment options, and modes are examples of what to evaluate if they are introduced.

- **Early progression.** Use fresh characters with normal starter supplies. Track when players try a new activity, spend points, and change target difficulty. When an earlier class milestone is available in a candidate build, test whether it is understandable and creates useful build choices before considering XP curve changes.
- **Long-term progression.** Continue one primary manual-playtest character toward level 100. At regular level milestones, record lifetime XP, time played, activity mix, attributes, gear, supplies, gold, deaths, and which opponents still offer meaningful decisions. Keep the save between releases to experience pacing and accumulated inventory over time.
- **Ruins expeditions.** Track enemy difficulty, survival, retreat and defeat rates, and net gold after Sanctum healing. Record how often the Scavenger drop supplies usable healing. Measure how quickly materials and equipment accumulate, and record proceeds from sellback separately from encounter gold.
- **Economy.** Compare short, realistic sessions across training, fishing, contracts, exploration, equipment and material sales, and salvage. Account for Sanctum healing, gear purchases, and future crafting costs. Compare recipe costs with reagent sale values and gathering time. Keep rare ingredients tied primarily to gameplay if shops eventually stock basics.
- **Starter economy playtest.** Run separate 10-minute fishing and training sessions with fresh characters and the same starting gear. Record actions completed, gold earned, Sanctum costs, starter potions used, and gold kept after healing. Note how long it takes to earn 20 additional gold, the price of one starter gear piece. Characters start with 125 gold, three Lesser Potions, and one Revival Potion, so track earned gold separately. If a session ends before the player earns 20 gold, record their progress and ask whether either activity felt required to afford upgrades. Use a separate Ruins session to measure the value of equipment and material sales.
- **Activity roles.** Check whether training, fishing, and exploration each give players a reason to choose them. If contracts, salvage, or The Forge are introduced, check how their objectives and rewards fit those activities. Compare average salvage resale with equipment buyback value if salvage becomes available.
- **Combat builds.** When play raises a specific question, compare builds with similar investment in training and expeditions. Include Speed and initiative, Defense, critical hits, and max HP where they matter. Evaluate PvP matchups separately once asynchronous combat is available.
- **PvE rewards.** Compare starter and better-prepared builds against ordinary and specialized foes. For boss rewards, compare net payouts after healing across activities before adding cooldowns or limits.
- **Repeatable simulations.** As part of the combat audit (4), use a small script or test utility to run batches with controlled or seeded randomness. Reuse the same matchups before and after each change and swap fighter positions. Track win rates, remaining HP, attack counts, encounter duration, damage dealt and received, and how often fights reach the cap. For later effects, track activations per attack and per battle, bonus damage, peak stacks, and interactions with critical hits and long fights. Consider chance, magnitude, or explicit trigger and stack limits if the results show a problem with Speed or survivability. Keep the existing attack cap and define the outcome when a fight reaches it.

## Future balance phase

If new encounters and build options raise recurring balance questions, consider reusable local tooling for build interactions, enemy matchups, dominant strategies, and competitive fairness. Seek multiple viable approaches with recognizable strengths and weaknesses. Use simulations to guide focused manual sessions.

## Fishing V2 post-deployment playtesting

F2.9b activation and verification are complete. Continue these checks in private alpha. Record the active SHA, setup, active playtime, and results using the [F2.8c checklist](fishing-v2-f2-8c-playtest-checklist.md). These checks remain open.

- Compare fishing XP and net gold over active playtime against Dominion and The Ruins. Include travel, purchases, recovery, and sales.
- Review Cinder Minnow and Illusion Fang payouts, signature equipment effectiveness, and practical rare specimen acquisition before proposing tuning.
- Complete hands-on accessibility checks for keyboard and screen reader use, zoom and text sizing, high contrast, touch, orientation, and cross-browser behavior. Record the device, browser, assistive technology, and affected task. [Manual accessibility procedure](../design/accessibility.md#regression-procedure)

File focused gameplay or accessibility PRs as findings warrant under [roadmap item 2a](roadmap.md#2a-expand-driftwater-progression).

## Ruins V2 private alpha follow-up

**Active on `0.1.0-alpha.4` since December 26, 2026.** The [implementation epic](ruins-v2-implementation-roadmap.md#integration-and-approval) is complete. The [deployment and first checks](../audits/2026-12-26-alpha-4-private-playtest.md) cover sign-in, saved progress, browser journeys and keyboard navigation. The maintainer reported no issues so far. Record only observed tasks from the [deferred hands-on checks](../audits/r29d-player-acceptance.md). The [Floor 1 reduced-marker assessment](roadmap.md#6b-verify-floor-1-exploration-and-reduced-markers-medium) and invitations to external testers have separate decisions.

For each session, record the date, running commit, device, OS, browser, input method, assistive technology and settings. Note the task, observed result, any help given and whether the player could continue. Use the [R2.9b observation prompt](../audits/r29b-player-accessibility.md#hands-on-acceptance-record) before providing any directions. Keep guided checks separate from the first trip.

- [ ] **Safari keyboard.** Start with full keyboard navigation enabled. Follow the unlock message to Descend, then check Mine, Engage, Recall and recovery. Open the active and final battle logs at enlarged text. Tab into Combat actions, use short presses and held arrows to read Damage and Modifiers, then Shift+Tab back. Record any skipped control, trapped focus or column that needs a pointer.
- [ ] **First trip.** Observe preparation, movement and the decision to retreat without hints. Ask what the player kept. Follow up on equipment comparisons, treatment and trade.
- [ ] **Screen readers.** With VoiceOver and Safari, then NVDA and Firefox on Windows, listen for position after consecutive moves, discoveries, invalid actions, HP, requirements, modifiers, battle results, receipts and the next action. Record missing or repeated speech.
- [ ] **Physical touch.** Try a phone and tablet in both orientations. Check movement beside walls, healing, stairs, optional encounters, log scrolling and retreat. Repeat with pinch zoom and larger system text.
- [ ] **Contrast and zoom.** Check Windows High Contrast, browser zoom through 400% and 200% text. Inspect requirement symbols and text, native selects and arrows, focused controls, map symbols and the full ledger. Use the [contrast group breakdown](../audits/r29b-player-accessibility.md#inconclusive-contrast-results) to record which states were examined.

For a returning player, compare the last expedition summary and inventory before leaving town. After the trip, compare the receipt with retained loot, gold and supplies. Ask what made the player continue or retreat and which reward would justify another trip. Note active minutes and recovery costs before suggesting balance changes.

Use one row per observation. Leave a check open when a control, platform or outcome went unobserved.

| Date and SHA | Device, OS, browser, input and settings | Task and starting state | Expected and observed result | Help given and ability to continue | Next check |
| ------------ | --------------------------------------- | ----------------------- | ---------------------------- | ---------------------------------- | ---------- |
|              |                                         |                         |                              |                                    |            |

Record reproducible problems with the affected step and smallest example. Escalate blocked navigation, unreadable outcomes or unexpected changes to saved progress for maintainer review before expanding access. Avoid including account or session data in reports.
