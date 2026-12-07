# Drevan gameplay roadmap

**Current phase.** The maintainer concluded the solo alpha gameplay freeze on December 7, 2026, after a second playthrough produced no new findings. Begin [V2 implementation](v2-implementation-roadmap.md) with baseline checks and mobile usability. The [alpha playtest findings](playtesting.md#first-alpha-playtest-findings) inform these priorities. Track release verification and dedicated Floor 1 verification (6b) separately.

The [gameplay philosophy](gameplay-philosophy.md) owns durable design direction. This roadmap owns priorities, milestone status, and dependencies. **Complete** records delivered work. **Active** includes work with verification pending. **Planned** indicates an established direction whose scope may still be open. **Exploratory** ideas may be reprioritized, redesigned, combined, deferred, or dropped as player experience and creative direction become clearer. Size labels on retained milestones are historical estimates.

The [V2 design record](character-progression-and-itemization-v2.md) owns approved conceptual direction and unresolved mechanics. The [V2 implementation roadmap](v2-implementation-roadmap.md) owns the core V2 execution sequence and exit criteria. Migration policy and release targets remain open.

## Development sequence

1. Address mobile usability and responsiveness.
2. Add variety to early progression and move class selection earlier.
3. Compare existing activity rewards and strengthen incentives for harder content.
4. Expand fishing into a viable non-combat progression path (2a).
5. Expand Ruins difficulty, rewards, and equipment progression (20a and 20).
6. Add meaningful economic investments alongside equipment and resource progression.
7. Run further alpha playtests and refine these systems.
8. Bring The Registry into Dominion and add foundational asynchronous PvP (11).
9. Revisit competitive progression, rankings, and additional safeguards when play and population justify them (24).

These are the broader gameplay priorities. Follow the V2 implementation roadmap for the detailed core redesign sequence before expanding dependent content. Work can overlap where the same change improves several loops, such as expedition rewards and equipment investment. The maintainer's [creative review](../world/lore.md#future-creative-review) can continue alongside development and playtesting.

## Release verification and integrity

The November 2026 UI pass updated authentication, The Quarters, The Driftwater, The Ruins, and Curious Emporium. The Chromium suite covers hidden cache discovery, mixed victory loot, inventory categories, purchase filters, and shop feedback. The [accessibility audit](../audits/2026-11-24-accessibility.md#follow-up-verification) owns the remaining manual checks.

### Modernize application rendering before alpha release verification (Large)

- **Status.** Implementation complete. Verification is candidate-specific. All pages use typed server rendering and browser enhancements use typed modules. The Driftwater line-cast pilot passed maintainer review. The [release candidate passed Gate 1 locally](../development/rendering-migration.md#phase-6-candidate-verification). The frozen solo staging commit passed hosted CI and local release verification. [Staging verification](../audits/2026-11-30-solo-staging.md#release-verification)
- **Scope.** Migrate the Express views to typed server-rendered HTML, retain native gameplay forms and the current design, and establish lightweight tooling and release checks. Review any progressive-enhancement pilot separately.
- **Done when.** All view routes pass the [migration checks](../development/rendering-migration.md), the compiled release runs with its documented runtime files, and Gate 1 is rerun on the selected release SHA. See the [release checklist](../development/releases.md).

## Alpha deployment gates

**Verification record.** The November 30 audit records Gate 1 for an earlier commit. The first mobile run records successful play through level 10. Full Gate 2 and Gate 3 evidence for the selected SHA remains to be recorded, including restart, reboot, and denied access checks. For the selected solo alpha candidate, verify and record Gates 1–3 against its exact version and SHA. Check clean build identity, hosted CI, persistent databases, production Admin denial, and catalog refresh on disposable existing data before deployment. External testing is deferred with no date. Complete Gates 4–6 in order if and when the maintainer decides to invite testers. [First deployment guide](../development/deployment.md) · [Launch architecture](launch-architecture.md)

1. **Application deployment readiness.** Resolve the application-side launch blockers. Verify an explicit loopback bind, persistent sessions and secure cookies through the trusted proxy, persistent game data and checked-in migrations, and a server-side restriction on the self-editing Admin portal. Local verification covers configuration failures, the production process listener, secure cookies using Serve-style forwarding, Admin denial, and a full restart with disposable game and session files. Rerun the release checks whenever the selected SHA changes. Actual Serve HTTPS and restart on the Droplet belong to Gate 3. [Current Gate 1 evidence](../audits/2026-11-30-solo-staging.md#release-verification)
2. **Server readiness.** Provision the Droplet, verify key-based operator access and the public firewall, apply OS updates, and install the pinned runtime and maintenance tools.
3. **First manual deployment.** Deploy from GitHub by hand. Verify private, trusted HTTPS on the Mac and phone, deny access from unenrolled devices, and confirm login and saved play survive a service restart and a reboot.
4. **First manual update.** Deploy a second commit by hand, verify the off-server backup and persistent player data, and rehearse application rollback with a schema-compatible change. [Update and rollback guide](../development/deployment-updates.md)
5. **Automated deployment (deferred).** Have GitHub Actions deploy the exact commit that passed CI through a restricted deployment identity. Verify live health, the active SHA, and a failed or blocked deployment case. [Automation plan](deployment-automation.md)
6. **Operational confidence.** Verify off-server backup restoration, failure diagnosis, release recovery, monitoring, and routine maintenance. Record small burst-test results before opening the invited alpha. [Recovery and maintenance guide](../development/deployment-recovery.md)

Follow the code-freeze process during candidate verification and deployment. Begin extended solo playtesting after Gate 3. Plan domain selection, branding, registration, and public DNS as a later public launch milestone. [Code freeze](playtesting.md#code-freeze) · [Extended solo alpha playtesting](playtesting.md#extended-solo-alpha)

### 12a. Finish the solo alpha foundations (Medium)

- **Status.** Implementation complete. The first manual mobile run reached level 10 and informed the revised priorities. Record candidate-specific deployment evidence and remaining extended play separately. [Playtest findings](playtesting.md#first-alpha-playtest-findings)
- **Implemented.** Curious Emporium stocks one provisional weapon and armor pair at every ten levels from 20 to 100 and two larger healing potions. The Conclave offers free, independent attribute resets. Player-facing copy uses Attribute Points. [Equipment and potions](../gameplay/economy.md) · [Attribute resets](../gameplay/character.md#reset-attributes)
- **Remaining verification.** Record Gates 1–3 for the exact candidate. The maintainer concluded the planned solo playtesting; broader verification remains separate. Level 100 is the mechanical ceiling. Developed content remains concentrated in approximately the first ten levels.

## Completed foundations

These milestones preserve delivered implementation and audit history.

### 1. Finish starter equipment effectiveness playtesting (Small)

- **Status.** Complete.
- Starter equipment was measured in seeded matchups. See the [equipment results](../audits/balance-playtests.md#starter-equipment-results).

### 2. Add basic fishing (Small)

- **Status.** Complete.
- The Driftwater supports line and net casting, catch reports, and inventory rewards under the [implemented daily allowance](../gameplay/activities.md#the-driftwater). Further progression is planned in [2a](#2a-expand-driftwater-progression).

### 3. Establish equipment and fish buyback (Medium)

- **Status.** Complete.
- Curious Emporium buys spare equipment, fish, and eligible materials under the [implemented economy rules](../gameplay/economy.md).

### 4. Audit core combat stats (Medium)

- **Status.** Complete.
- The audit led to independent rolls for later tied attacks. Historical methods and results remain in the [balance audit](../audits/balance-playtests.md#combat-stat-audit).
- **Follow-up.** Revisit numerical balance after modifiers, passives, and additional enemies create meaningful matchups. It is not a prerequisite for ordinary feature work.

### 5. Add XP, leveling, and stat allocation (Large)

- **Status.** Complete.
- Level 100 progression, lifetime XP, five allocatable stats, and persistent point accounting are implemented. Fresh-character progression remains useful experience evidence, not unfinished functional scope.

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
- **Delivered.** Each specialization gains one [automatic passive](../gameplay/character.md#class-passives) alongside preferred-attribute Attack Power scaling. Dominion and The Ruins resolve and log these effects. The Conclave previews all three and the Registry profile shows the active passive. Controlled tests cover activation, damage limits, and class changes.
- **Deferred.** Secondary universal attribute benefits, active abilities, skill trees, and exact balance targets.

### 8a. Adopt approved class names (Small)

- **Status.** Complete.
- **Dependencies.** Existing class selection and calculations (8).
- The Conclave, Quarters, Admin, and profiles use Vanguard, Ranger, and Arcanist consistently. The original stored identifiers remain internal so existing characters retain their classes without a data migration. Class calculations are unchanged.

## Pending Floor 1 verification

### 6b. Verify Floor 1 exploration and reduced markers (Medium)

- **Status.** Active.
- **Dependencies.** Floor 1 (6) and hidden caches (6a).
- **Delivered.** Unexplored and cleared squares are distinct; enemy locations and identities are absent from map markup and movement labels; the sealed stairs appear after arrival.
- **Automated verification.** HTTP checks cover persistent map state, mandatory encounters, replay, claims, loot and summary totals, walkout, Recall, defeat, and draw. Chromium checks narrow and desktop layouts, hidden content, keyboard movement, result focus, and the final battle log. [Pre-alpha verification](../audits/2026-11-28-pre-alpha-verification.md)
- **Remaining scope.** Track this separately from casual solo sessions. Observe a first-time player navigating without a route or fixture hints. Verify screen reader feedback, real zoom, high contrast, touch in both orientations, and cross-browser behavior. Check that players understand discoveries, HP, battle outcomes, walkout, Recall, and next actions.
- **Done when.** First-time players can orient without a known route, notice rewards, judge whether to continue, and return to Nexaris. Record the remaining manual accessibility results separately from later balance work.

## Near-term alpha milestones

### Mobile usability and responsiveness

**Status.** Planned, first priority in V2.0. Inventory and shop tables already stack on narrow screens. Use the mobile playtest observation to reproduce any item-table issue in the current layout before choosing a fix. Check touch use, narrow layouts, orientation changes, and visibility of actions and results on a real phone. Use the existing [manual accessibility follow-up](../audits/2026-11-24-accessibility.md#follow-up-verification) and keep the dedicated first-time Floor 1 assessment (6b).

### Early progression and class selection

**Status.** Planned. Level 3 is the preferred first test for class selection. It gives players time to learn basic combat before gaining a build choice. The alpha still opens The Conclave class selection at level 10. V2 owns the changes to class mechanics and the relationship to specialization. Improve progression variety before reconsidering the XP curve. Explore later milestones, including level 10, once their purpose is clearer. [Current class rules](../gameplay/character.md#class-selection)

### Activity rewards and incentives

**Status.** Planned. Compare Dominion training, Floor 1 expeditions, and fishing through [matched manual sessions and focused calculations](playtesting.md#activity-reward-comparisons). Judge each activity by its purpose and give harder content rewards that justify its risk and costs. Review dummy payouts while keeping training mechanically simple. Improve the rewards for stepping up before considering penalties for easier activities.

### 2a. Expand Driftwater progression

**Status.** Planned. Remove the daily cast allowance during alpha, award character XP for successful catches, and add useful preparation and equipment choices. Test whether a player can progress through fishing and pursue meaningful upgrades without combat. Specific gear, species, and water mechanics remain exploratory. [Fishing direction](gameplay-philosophy.md#the-driftwater)

### 20a. Explore the next playable Ruins floor

**Status.** Planned. Floor 2 is the natural next candidate from the current sealed stairs. Use a distinct mix of encounters and discoveries, stronger equipment and material rewards, and meaningful preparation to give players a reason to move beyond Floor 1. Access through a guardian, key, or exploration milestone remains open. [Ruins direction](gameplay-philosophy.md#the-ruins)

### 20. Deepen The Ruins beyond the next floor

**Status.** Planned after 20a, with scope informed by play. Consider further floors, earned shortcuts, rare encounters, artifact identification through The Reliquary, and collection records. Let delivered floors show which rules are worth sharing. Floor count, themes, enemies, encounter mechanics, unlocks, bosses, loot, and narrative details remain open. [Exploration questions](open-questions.md#exploration)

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
- **12. The Artificer.** Revisit the character if play reveals a distinct service. The Conclave already handles free attribute resets.

### Equipment investment and resources

- **14, 15, and 18. The Forge, salvage, and materials.** Salvaging could trade guaranteed sale gold for useful materials, with yield previews and inventory protection. Pair new material sources with practical uses.
- **16 and 17. Enhancements and enchantments.** Consider guaranteed gold-funded upgrades and removable bonuses with explicit material costs. Track individual copies if different copies of the same item need different state.
- **2b. Fish processing.** Consider processing as an alternative to sale when its outputs have uses. [Fishing questions](open-questions.md#fishing-and-processing)
- **18a, 18b, and 19. Automatic effects.** A named item could have a fixed effect, or an encounter could introduce a temporary effect such as Poison. Regeneration, Armor Break, Retaliation, and other automatic effects could change how players prepare for a fight. Make any effect understandable from the encounter and combat report.
- **21 and 23. Rarity and character options.** Rarity labels and colors are approved direction in V2 and their exact presentation remains open. Per-copy quality and appearance options remain exploratory. Earlier proposals included multiple accessory slots and attribute options. [V2 rarity](character-progression-and-itemization-v2.md#rarity-presentation) · [V2 alternatives](character-progression-and-itemization-v2.md#alternatives-considered)

### Accomplishments, competition, and community

- **22. Achievements, titles, and collections.** Consider personal bests and discovery logs for rare fish, named gear, relics, and enemies. A discovery record could survive the sale or consumption of the item.
- **24. Competitive PvP.** Rankings and sophisticated anti-farming measures are deferred. Revisit competitive progression only after foundational PvP has real match history and the community has a reason to use it.
- **25. Player trading.** Direct trade or a marketplace would depend on useful differentiated items, inventory safeguards, economic integrity, and a population that can sustain it.
- **26. Guilds and cooperative objectives.** Look for ways to reinforce individual progression and social play if the player population and moderation tools can support it.
- **Factions and quests.** Explore if future worldbuilding suggests objectives that belong in the game.

See [open design questions](open-questions.md) for unresolved mechanics and candidate values. See [playtesting](playtesting.md) for verification, manual experience evaluation, and the later role of simulations.
