# Drevan gameplay roadmap

**Current phase.** Gameplay expansion. The maintainer concluded V2 with accepted limitations, closed the extended solo alpha playtest, and lifted the gameplay freeze on December 13, 2026. The Ruins V2 and Fishing V2 implementation epics are complete. Both are live in private alpha. [Hands-on follow-up](playtesting.md#ruins-v2-private-alpha-follow-up) is active. Gate 6, external alpha testing, and public release remain deferred. The [V2 closeout](v2-implementation-roadmap.md#v28-candidate-release-and-solo-playtest) preserves the verification history. The [dedicated Floor 1 assessment](#6b-verify-floor-1-exploration-and-reduced-markers-medium) remains separately tracked.

**Engineering history.** The [verified ENG.6d merge](ruins-v2-implementation-roadmap.md) lifted the Foundations pause. Equipment comparison shipped with Ruins V2. ENG.6b is separate from gameplay milestone 6b for Floor 1.

The [gameplay philosophy](gameplay-philosophy.md) owns durable design direction. This roadmap owns broader gameplay priorities, milestone status, and deployment gates. **Complete** records delivered work. **Active** includes work with verification pending. **Planned** indicates an established direction whose scope may still be open. **Exploratory** ideas may be reprioritized, redesigned, combined, deferred, or dropped as player experience and creative direction become clearer. Size labels on retained milestones are historical estimates.

## Development sequence

1. [Fishing V2](#2a-expand-driftwater-progression) shipped in `0.1.0-alpha.3`. Continue the [post-deployment playtest plan](playtesting.md#fishing-v2-post-deployment-playtesting) and handle findings in focused follow-up PRs.
2. Playtest [Ruins V2](#20a-explore-the-next-playable-ruins-floor) in `0.1.0-alpha.4`. Use observations to prioritize fixes and inform later floor, equipment and economy decisions.
3. Use the [Crafting V1](#crafting-v1) implementation guide to plan a first working recipe alongside private playtesting.
4. Use further private playtests to refine these systems. Bring The Registry into Dominion and add foundational asynchronous PvP (11) after near-term solo progression work and follow-up playtesting.
5. Revisit competitive progression, rankings, and additional safeguards when play and population justify them (24).

The maintainer's [creative review](../world/lore.md#future-creative-review) can continue alongside development and playtesting.

## Release verification and integrity

The November 2026 UI pass updated authentication, The Quarters, The Driftwater, The Ruins, and Curious Emporium. The Chromium suite covers hidden cache discovery, mixed victory loot, inventory categories, purchase filters, and shop feedback. The [accessibility audit](../audits/2026-11-24-accessibility.md#follow-up-verification) owns the remaining manual checks.

### Modernize application rendering before alpha release verification (Large)

- **Status.** Implementation complete. Verification is candidate-specific. All pages use typed server rendering and browser enhancements use typed modules. The Driftwater line-cast pilot passed maintainer review. The [release candidate passed Gate 1 locally](../development/rendering-migration.md#phase-6-candidate-verification). The frozen solo staging commit passed hosted CI and local release verification. [Staging verification](../audits/2026-11-30-solo-staging.md#release-verification)
- **Scope.** Migrate the Express views to typed server-rendered HTML, retain native gameplay forms and the current design, and establish lightweight tooling and release checks. Review any progressive-enhancement pilot separately.
- **Done when.** All view routes pass the [migration checks](../development/rendering-migration.md), the compiled release runs with its documented runtime files, and Gate 1 is rerun on the selected release SHA. See the [release checklist](../development/releases.md).

## Alpha deployment gates

**Verification record.** The November 30 audit records Gate 1 for an earlier commit. The first mobile run records successful play through level 10. The V2.8 rollout records the approved SHA, paired backup and restored-copy rehearsal, private access checks, and session and save continuity after reboot. [V2.8 rollout evidence](../audits/2026-12-08-v28-upgrade-rollback-rehearsal.md#private-droplet-rollout) For the selected solo alpha candidate, verify and record Gates 1–3 against its exact version and SHA. Check clean build identity, hosted CI, persistent databases, and catalog refresh on disposable existing data before deployment. Gate 4 and Gate 5 are complete. Gate 6 and external testing remain deferred with no date. [First deployment guide](../development/deployment.md) · [Launch architecture](launch-architecture.md)

1. **Application deployment readiness.** Resolve the application-side launch blockers. Verify an explicit loopback bind, persistent sessions and secure cookies through the trusted proxy, and persistent game data with checked-in migrations. Local verification covers configuration failures, the production process listener, secure cookies using Serve-style forwarding, and a full restart with disposable game and session files. Rerun the release checks whenever the selected SHA changes. Actual Serve HTTPS and restart on the Droplet belong to Gate 3. [November 30 Gate 1 evidence](../audits/2026-11-30-solo-staging.md#release-verification)
2. **Server readiness.** Provision the Droplet, verify key-based operator access and the public firewall, apply OS updates, and install the pinned runtime and maintenance tools.
3. **First manual deployment.** Deploy from GitHub by hand. Verify private, trusted HTTPS on the Mac and phone, deny access from unenrolled devices, and confirm login and saved play survive a service restart and a reboot.
4. **First manual update (complete December 13, 2026).** The maintainer activated `d12c114`, rolled back to `5d045f6`, and reactivated `d12c114` on the private Droplet. The off-server backup restored and verified, and the browser session and character data survived. [Gate 4 evidence](../audits/2026-12-13-alpha-manual-update.md)
5. **Automated deployment (complete December 13, 2026, with accepted limitations).** GitHub Actions deployed the validated merge `9c3f20a` through the restricted deployment identity. The expanded policy later activated an eligible application-code change with session and character continuity. The maintainer approved routine compatible deployment and paused both controls at closeout until they restore them. [Production evidence](../audits/2026-12-13-alpha-automated-deployment.md) · [Accepted limitations and gameplay automation rollout](deployment-automation.md)
6. **Operational confidence (deferred).** Verify off-server backup restoration, failure diagnosis, release recovery, monitoring, and routine maintenance. Record small burst-test results before opening the invited alpha. [Recovery and maintenance guide](../development/deployment-recovery.md)

Follow the code-freeze process during candidate verification and deployment. The extended solo playtest followed Gate 3 and has concluded. Plan domain selection, branding, registration, and public DNS as a later public launch milestone. [Code freeze](playtesting.md#code-freeze) · [Extended solo alpha playtesting](playtesting.md#extended-solo-alpha)

### 12a. Finish the solo alpha foundations (Medium)

- **Status.** Implementation complete. The first manual mobile run reached level 10 and informed the revised priorities. The second solo run concluded the freeze. [First playthrough](playtesting.md#first-alpha-playtest-findings) · [Second playthrough](playtesting.md#second-solo-alpha-playthrough)
- **Implemented.** Curious Emporium stocks one provisional weapon and armor pair at every ten levels from 20 to 100 and two larger healing potions. The Conclave offered free attribute resets in the original alpha rules. V2 replaces allocation and reset with natural growth. [Equipment and potions](../gameplay/economy.md) · [Natural growth](../gameplay/character.md#natural-growth-and-combat-stats)
- **Remaining verification.** Record Gates 1–3 for the exact candidate. Use the extended playtest procedure for the next selected candidate. Level 100 is the mechanical ceiling. Developed content remains concentrated in approximately the first ten levels.

## Completed foundations

These milestones preserve delivered implementation and audit history.

### 1. Finish starter equipment effectiveness playtesting (Small)

- **Status.** Complete.
- Starter equipment was measured in seeded matchups. See the [equipment results](../audits/balance-playtests.md#starter-equipment-results).

### 2. Add basic fishing (Small)

- **Status.** Complete.
- The original Driftwater offered line and net casting, catch reports and inventory rewards under the [alpha allowance](../audits/2026-12-15-f20-fishing-baseline.md#implemented-behavior). [Fishing V2 (2a)](#2a-expand-driftwater-progression) retired **Cast net** and replaced the daily limit with [personal abundance in each habitat](../gameplay/activities.md#the-driftwater).

### 3. Establish equipment and fish buyback (Medium)

- **Status.** Complete.
- Curious Emporium buys spare equipment, fish, and eligible materials under the [implemented economy rules](../gameplay/economy.md).

### 4. Audit core combat stats (Medium)

- **Status.** Complete.
- The audit led to independent rolls for later tied attacks. Historical methods and results remain in the [balance audit](../audits/balance-playtests.md#combat-stat-audit).
- **Follow-up.** Revisit numerical balance after modifiers, passives, and additional enemies create meaningful matchups. It is not a prerequisite for ordinary feature work.

### 5. Add XP, leveling, and stat allocation (Large)

- **Status.** Complete.
- The original system tracked lifetime XP, progression to level 100 and points spent across five stats. V2 retained XP and levels and replaced attribute allocation with [natural growth](../gameplay/character.md#natural-growth-and-combat-stats) and [Aptitudes](../gameplay/character.md#aptitudes). Fresh-character playtests still inform progression reviews.

### 6. Open Floor 1 of The Ruins (Large)

- **Status.** Complete.
- Floor 1 has persistent fog of war, randomized finite enemy populations, mandatory fights, discoveries, walkout, Recall, and durable expedition summaries. Victories permanently clear generated enemies for that expedition.
- Exploring every square and defeating every enemy earns a [completion bonus](../gameplay/ruins.md#completion-bonus) once per expedition.

### 6a. Adopt split Floor 1 cache claims (Medium)

- **Status.** Complete.
- A hidden gold cache and potion cache are placed per expedition and follow the [implemented discovery rules](../gameplay/ruins.md#exploration-discoveries).

### 7. Add basic Ruins loot and material drops (Medium)

- **Status.** Complete.
- Floor 1 enemies grant fixed-stat equipment and materials through fixed loot tables. The +2 through +4 pairs are also available at Curious Emporium. The +5 and +6 pairs are merchant stock.

### 13. Add material selling and inventory filtering (Medium)

- **Status.** Complete.
- Materials have an inventory category and can be sold at their catalog prices. They do not yet have crafting or processing uses.

### 8. Complete class specialization with one passive per class (Large)

- **Status.** Complete.
- **Delivered.** Each specialization originally gained a passive alongside preferred-attribute Attack Power scaling. V2 replaced that scaling with [shared natural growth](../gameplay/character.md#natural-growth-and-combat-stats). Dominion and The Ruins still resolve and log one [automatic passive](../gameplay/character.md#class-passives) per class. The Conclave previews all three and the Registry profile shows the active passive. Controlled tests cover activation, damage limits, and class changes.
- **Deferred at the time.** Secondary universal attribute benefits, active abilities, skill trees, and exact balance targets.

### 8a. Adopt approved class names (Small)

- **Status.** Complete.
- **Dependencies.** Existing class selection and calculations (8).
- The Conclave, Quarters, and profiles use Vanguard, Ranger, and Arcanist consistently. The original stored identifiers remain internal so existing characters retain their classes without a data migration. Class calculations are unchanged.

## Pending Floor 1 verification

### 6b. Verify Floor 1 exploration and reduced markers (Medium)

- **Status.** Active.
- **Dependencies.** Floor 1 (6) and hidden caches (6a).
- **Delivered.** Unexplored and cleared squares are distinct. Map markup and movement labels conceal enemy locations and identities. The original sealed stairs appeared on arrival. Reaching them now [unlocks Floor 2](../gameplay/ruins.md#unlocking-and-travelling-between-floors).
- **Automated verification.** HTTP checks cover persistent map state, mandatory encounters, replay, claims, loot and summary totals, walkout, Recall, defeat, and draw. Chromium checks narrow and desktop layouts, hidden content, keyboard movement, result focus, and the final battle log. [Pre-alpha verification](../audits/2026-11-28-pre-alpha-verification.md)
- **Remaining scope.** Track this separately from casual solo sessions. Observe a first-time player navigating without a route or fixture hints. Verify screen reader feedback, real zoom, high contrast, touch in both orientations, and cross-browser behavior. Check that players understand discoveries, HP, battle outcomes, walkout, Recall, and next actions.
- **Done when.** First-time players can orient without a known route, notice rewards, judge whether to continue, and return to Nexaris. Record the remaining manual accessibility results separately from later balance work.

## Near-term alpha milestones

### Mobile usability and responsiveness

**Status.** V2 baseline follow-up. Inventory and shop lists place controls below item details on narrow screens. See the [V2 baseline milestone](v2-implementation-roadmap.md#v20-baseline-and-freeze-closeout) for the item-table reproduction. Check touch use, narrow layouts, orientation changes, and visibility of actions and results on a real phone. Use the existing [manual accessibility follow-up](../audits/2026-11-24-accessibility.md#follow-up-verification) and keep the dedicated first-time Floor 1 assessment (6b).

### Early progression and class selection

**Status.** Class selection opens at level 3. See the [class milestone](v2-implementation-roadmap.md#v23-class-identity-and-earlier-selection) and the [design record](character-progression-and-itemization-v2.md#class-identity). Explore later milestones, including level 10, once their purpose is clearer.

### Activity rewards and incentives

**Status.** Initial comparison belongs to [integrated V2 verification](v2-implementation-roadmap.md#v27-integrated-gameplay-verification). Judge each activity by its purpose and give harder content rewards that justify its risk and costs. Review dummy payouts while keeping training mechanically simple. Improve the rewards for stepping up before considering penalties for easier activities.

### 2a. Expand Driftwater progression

**Status.** Complete. The controlled F2.9 deployment passed verification on December 17, 2026. Track remaining non-blocking refinements as focused PRs from the [post-deployment playtest plan](playtesting.md#fishing-v2-post-deployment-playtesting). [Activation record](../audits/2026-12-17-f2-9b-alpha-deployment.md) The design record owns the initial scope and approved ecological decisions. [Fishing V2 design](fishing-v2.md) · [Milestones and approval gate](fishing-v2-implementation-roadmap.md) · [Candidate content](fishing-v2-content-catalog.md) · [Balance plan](fishing-v2-balance-plan.md)

### 20a. Explore the next playable Ruins floor

**Status.** Complete. The maintainer accepted milestone 20a on December 26, 2026 after the [verified private alpha deployment](../audits/2026-12-26-alpha-4-private-playtest.md) of `0.1.0-alpha.4`. Continue [hands-on playtesting](playtesting.md#ruins-v2-private-alpha-follow-up) and address findings in focused PRs. The [Ruins V2 specification](ruins-v2.md) owns Floor 2 scope and design decisions. The [Ruins V2 implementation roadmap](ruins-v2-implementation-roadmap.md) owns the epic sequence and acceptance gates.

### 20. Deepen The Ruins beyond the next floor

**Status.** Planned after 20a, with scope informed by play. Additional floors, crafting and processing, relic identification through The Reliquary, a Bestiary, and advanced gathering have separate [follow-up scope](ruins-v2-implementation-roadmap.md#follow-up-work). [Exploration questions](open-questions.md#exploration)

### Crafting V1

**Status.** The maintainer approved [C1.0 design and scope](crafting-v1.md) on December 28, 2026. Crafting gives existing materials a use beyond sale and lets players pursue known equipment alongside encounter drops. The maintainer approved the [C1.1 recipe catalog](crafting-v1-catalog.md) for implementation on December 28, 2026. The [C1.2 developer guide](crafting-v1-implementation-guide.md) proposes an implementation sequence and checks for the maintainer. The playable feature and release are unscheduled.

### Economic investment and alpha follow-up

**Status.** Planned. Add desirable purchases and uses for resources alongside fishing and expedition expansion. Use subsequent alpha sessions to assess spending choices, build variety, harder-content incentives, and whether the preferred level for class selection works. Revisit gold generation and prices once players have more reasons to spend. [Economic direction](gameplay-philosophy.md#economic-progression) · [Playtest checks](playtesting.md#recurring-session-checks)

## Later gameplay direction

### 11. Integrate The Registry and introduce asynchronous PvP

- **Status.** Planned after the near-term solo progression work and follow-up playtesting.
- **Scope.** Add a distinct Registry interface within Dominion alongside training, connect discovery and profiles to a battle action and report, and resolve fights from isolated character snapshots. Reuse the current directory, profiles, simulator, and battle reports where appropriate. Evaluate competitive matchups separately. [Dominion PvP design](gameplay-philosophy.md#dominion-and-asynchronous-pvp)

## Exploratory gameplay systems

The retained milestone IDs identify ideas for future review. Evaluate each idea against playtest findings, creative direction, and the player decisions or goals it would improve.

### Encounters, itemization, and records

- **4a and 24a. Named opponents.** The Blighted Guardian was proposed as a repeatable Dominion opponent with an advisory level and desirable named equipment. Other candidates could test different builds with fast, fragile attackers, durable foes, or powerful individual attacks. Which encounters belong in Dominion or The Ruins remains open.
- **9. Fixed equipment modifiers and requirements.** The V2 direction favors handcrafted gear and preserves tradeoffs and distinctive acquisition sources. Permanent primary-attribute requirements were an earlier candidate tied to the alpha attribute model. [V2 equipment direction](character-progression-and-itemization-v2.md#equipment-slots-and-eligibility)
- **22a and 22b. Lifetime records and comparisons.** Candidate records include training wins, completed expeditions, deepest floor, boss victories, lifetime gold, and discoveries. Start with events worth tracking that can be recorded reliably with their outcomes. Profiles could show selected accomplishments and make gear comparisons easier.
- **10 and 13a. The Bounty Board.** Try a small set of repeatable contracts using established gameplay events, with one active objective and bounded rewards. A boss bounty could coexist with direct challenges.
- **12. The Artificer.** The [Crafting V1 design](crafting-v1.md#first-playable-version) uses this working name for the crafting service. V2.5 puts aptitude resets in The Quarters. [Aptitude design](character-progression-and-itemization-v2.md#aptitudes)

### Equipment investment and resources

- **14, 15, and 18. The Forge, salvage, and materials.** Salvaging could trade guaranteed sale gold for useful materials, with yield previews and inventory protection. Pair new material sources with practical uses.
- **16 and 17. Enhancements and enchantments.** Consider guaranteed gold-funded upgrades and removable bonuses with explicit material costs. Track individual copies if different copies of the same item need different state.
- **2b. Fish processing.** Deferred beyond initial Fishing V2. Consider processing as an alternative to sale when its outputs have uses. [Fishing questions](open-questions.md#fishing-and-processing)
- **18a, 18b, and 19. Automatic effects.** A named item could have a fixed effect, or an encounter could introduce a temporary effect such as Poison. Regeneration, Armor Break, Retaliation, and other automatic effects could change how players prepare for a fight. Make any effect understandable from the encounter and combat report.
- **21 and 23. Rarity and character options.** Rarity labels and colors are approved direction in V2 and their exact presentation remains open. Appearance options remain exploratory. The [current itemization direction](gameplay-philosophy.md#character-and-itemization-direction) keeps base properties fixed across copies. Earlier proposals included multiple accessory slots and attribute options. [V2 rarity](character-progression-and-itemization-v2.md#rarity-presentation) · [V2 alternatives](character-progression-and-itemization-v2.md#alternatives-considered)

### Accomplishments, competition, and community

- **22. Achievements, titles, and collections.** Consider personal bests and discovery logs for rare fish, named gear, relics, and enemies. A discovery record could survive the sale or consumption of the item.
- **24. Competitive PvP.** Rankings and sophisticated anti-farming measures are deferred. Revisit competitive progression only after foundational PvP has real match history and the community has a reason to use it.
- **25. Player trading.** Direct trade or a marketplace would depend on useful differentiated items, inventory safeguards, economic integrity, and a population that can sustain it.
- **26. Guilds and cooperative objectives.** Look for ways to reinforce individual progression and social play if the player population and moderation tools can support it.
- **Factions and quests.** Explore if future worldbuilding suggests objectives that belong in the game.

See [open design questions](open-questions.md) for unresolved mechanics and candidate values. See [playtesting](playtesting.md) for verification, manual experience evaluation, and the later role of simulations.
