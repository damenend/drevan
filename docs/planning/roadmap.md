# Drevan gameplay roadmap

**Current priority.** Verify and privately deploy the solo alpha candidate, then play a fresh character on desktop and mobile. The pre-alpha gameplay foundations are implemented. Release gates, extended solo playtesting, and the dedicated Floor 1 verification (6b) remain open.

The [gameplay philosophy](gameplay-philosophy.md) owns durable design direction. This roadmap owns priorities, milestone status, and dependencies. **Complete** records delivered work. **Active** includes work with verification pending. **Planned** indicates an established direction whose scope may still be open. **Exploratory** ideas may be reprioritized, redesigned, combined, deferred, or dropped as player experience and creative direction become clearer. Size labels on retained milestones are historical estimates.

## Development sequence

1. **Completed pre-alpha gameplay foundations.** Automated combat, character progression and attribute allocation, class specialization and attribute resets, fishing, shop trading and inventory, baseline equipment and consumables, and Floor 1 exploration and encounters are implemented.
2. **Verify and deploy the private alpha.** Continue 12a under the gameplay code freeze and follow the release gates below.
3. **Play the solo alpha.** Follow the [extended solo playtest](playtesting.md#extended-solo-alpha). The maintainer will independently explore Drevan’s world, lore, narrative, atmosphere, and possible content alongside deployment and play. The [lore reference](../world/lore.md#future-creative-review) describes the scope of creative review.
4. **Assess the findings and creative direction.** Use the initial review to choose the first Ruins expansion work.
5. **Deepen solo PvE.** Make The Ruins a compelling multi-floor experience (20a and 20). Refine combat, equipment, progression, and the economy alongside it.
6. **Introduce practice PvP (11)** after solo PvE is compelling. Competitive, community, and additional gameplay systems remain possibilities.

This sequence sets priorities and allows the scope and order of individual features to evolve with the evidence.

## Release verification and integrity

The November 2026 UI pass updated authentication, The Quarters, The Driftwater, The Ruins, and Curious Emporium. The Chromium suite covers hidden cache discovery, mixed victory loot, inventory categories, purchase filters, and shop feedback. The [accessibility audit](../audits/2026-11-24-accessibility.md#follow-up-verification) owns the remaining manual checks.

### Modernize application rendering before alpha release verification (Large)

- **Status.** Active. All pages use typed server rendering and browser enhancements use typed modules. The Driftwater line-cast pilot passed maintainer review. The [release candidate passed Gate 1 locally](../development/rendering-migration.md#phase-6-candidate-verification). The frozen solo staging commit passed hosted CI and local release verification. [Staging verification](../audits/2026-11-30-solo-staging.md#release-verification)
- **Scope.** Migrate the Express views to typed server-rendered HTML, retain native gameplay forms and the current design, and establish lightweight tooling and release checks. Review any progressive-enhancement pilot separately.
- **Done when.** All view routes pass the [migration checks](../development/rendering-migration.md), the compiled release runs with its documented runtime files, and Gate 1 is rerun on the selected release SHA. See the [release checklist](../development/releases.md).

## Alpha deployment gates

**Current milestone.** Complete Gates 1–3 for the selected solo alpha candidate. The November 30 audit records Gate 1 for an earlier commit. Verify the selected candidate's clean build identity, hosted CI, persistent databases, production Admin denial, and catalog refresh on disposable existing data before deployment. Record the version, SHA, and verification results at each gate. External testing is deferred with no date. Complete Gates 4–6 in order if and when the maintainer decides to invite testers. [First deployment guide](../development/deployment.md) · [Launch architecture](launch-architecture.md)

1. **Application deployment readiness.** Resolve the application-side launch blockers. Verify an explicit loopback bind, persistent sessions and secure cookies through the trusted proxy, persistent game data and checked-in migrations, and a server-side restriction on the self-editing Admin portal. Local verification covers configuration failures, the production process listener, secure cookies using Serve-style forwarding, Admin denial, and a full restart with disposable game and session files. Rerun the release checks whenever the selected SHA changes. Actual Serve HTTPS and restart on the Droplet belong to Gate 3. [Current Gate 1 evidence](../audits/2026-11-30-solo-staging.md#release-verification)
2. **Server readiness.** Provision the Droplet, verify key-based operator access and the public firewall, apply OS updates, and install the pinned runtime and maintenance tools.
3. **First manual deployment.** Deploy from GitHub by hand. Verify private, trusted HTTPS on the Mac and phone, deny access from unenrolled devices, and confirm login and saved play survive a service restart and a reboot.
4. **First manual update.** Deploy a second commit by hand, verify the off-server backup and persistent player data, and rehearse application rollback with a schema-compatible change. [Update and rollback guide](../development/deployment-updates.md)
5. **Automated deployment.** Have GitHub Actions deploy the exact commit that passed CI through a restricted deployment identity. Verify live health, the active SHA, and a failed or blocked deployment case. [Automation plan](deployment-automation.md)
6. **Operational confidence.** Verify off-server backup restoration, failure diagnosis, release recovery, monitoring, and routine maintenance. Record small burst-test results before opening the invited alpha. [Recovery and maintenance guide](../development/deployment-recovery.md)

Follow the code-freeze process during candidate verification and deployment. Begin extended solo playtesting after Gate 3. Plan domain selection, branding, registration, and public DNS as a later public launch milestone. [Code freeze](playtesting.md#code-freeze) · [Extended solo alpha playtesting](playtesting.md#extended-solo-alpha)

### 12a. Finish the solo alpha foundations (Medium)

- **Status.** Implementation complete. Release and playtesting remain active, with candidate verification, private deployment, and extended solo play still pending.
- **Implemented.** Curious Emporium stocks one provisional weapon and armor pair at every ten levels from 20 to 100 and two larger healing potions. The Conclave offers free, independent attribute resets. Player-facing copy uses Attribute Points. [Equipment and potions](../gameplay/economy.md) · [Attribute resets](../gameplay/character.md#reset-attributes)
- **Done when.** The exact candidate passes Gates 1–3, the maintainer completes the extended solo playtest, and the findings inform the next priorities. Level 100 is the mechanical ceiling. Developed content remains concentrated in approximately the first ten levels.

## Completed foundations

These milestones preserve delivered implementation and audit history.

### 1. Finish starter equipment effectiveness playtesting (Small)

- **Status.** Complete.
- Starter equipment was measured in seeded matchups. See the [equipment results](../audits/balance-playtests.md#starter-equipment-results).

### 2. Add basic fishing (Small)

- **Status.** Complete.
- The Driftwater supports 50 daily casts, line and net casting, catch reports, and inventory rewards. Environments, rods, bait, and processing remain exploratory.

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

## Primary gameplay direction — The Ruins and solo PvE

**Status.** Planned after private deployment, extended solo play, and initial review. Make The Ruins the centerpiece of solo gameplay. Favor a few distinct, replayable floors with exploration and discovery, escalating challenges, memorable enemies and bosses, desirable rewards, and recognizable milestones. Give players reasons to prepare, test their builds, return, and uncover more of Drevan’s history. Deeper floors should eventually vary the experience beyond increases in enemy HP, damage, and payouts.

Use expeditions to refine combat, attribute scaling, class identity and passives, gear progression and build diversity, enemy differentiation, healing and supplies, rewards, and how players earn and spend gold across activities. Progression, gear, wealth, and specialization should give players useful options for expeditions while leaving room for different paths to preparation. Add systems when they improve play, strengthen build choices, or support an expedition. Specific balance questions can follow from play and development.

### 20a. Explore the next playable Ruins floor

Floor 2 is the natural place to consider the next expansion from the current sealed stairs. Permanent access through a guardian, key, or exploration milestone is one candidate. Temporary keys and optional discoveries within expeditions remain possibilities. Use playtesting and creative review to decide whether and how access, encounters, and rewards should change.

### 20. Deepen The Ruins beyond the next floor

Consider further floors, earned shortcuts, rare encounters, artifact identification through The Reliquary, and collection records. Let delivered floors show which rules are worth sharing. Floor count, themes, enemies, encounter mechanics, unlocks, bosses, loot, and narrative details remain open. [Exploration questions](open-questions.md#exploration)

## Later gameplay direction — Practice PvP

### 11. Introduce practice PvP in Dominion

- **Status.** Planned after a compelling solo PvE experience is established.
- **Direction.** Use the shared automated combat foundation to let players compare builds without changing either character’s persistent HP, gold, XP, equipment, or other resources. Useful profile and equipment comparisons may support this. Keep practice ahead of rankings, persistent rewards, and stakes.
- **Evaluation.** PvE will inform the shared combat, gear, progression, and economy. Competitive matchups will still need dedicated evaluation. Ongoing solo refinement can continue alongside practice PvP.

## Exploratory gameplay systems

The retained milestone IDs identify ideas for future review. Evaluate each idea against playtest findings, creative direction, and the player decisions or goals it would improve.

### Encounters, itemization, and records

- **4a and 24a. Named opponents.** The Blighted Guardian was proposed as a repeatable Dominion opponent with an advisory level and desirable named equipment. Other candidates could test different builds with fast, fragile attackers, durable foes, or powerful individual attacks. Which encounters belong in Dominion or The Ruins remains open.
- **9. Fixed equipment modifiers and requirements.** Handcrafted gear could offer signed modifiers, permanent attribute requirements, and visible acquisition sources and tradeoffs. Keep merchant upgrades useful alongside desirable PvE rewards.
- **22a and 22b. Lifetime records and comparisons.** Candidate records include training wins, completed expeditions, deepest floor, boss victories, lifetime gold, and discoveries. Start with events worth tracking that can be recorded reliably with their outcomes. Profiles could show selected accomplishments and make gear comparisons easier.
- **10 and 13a. The Bounty Board.** Try a small set of repeatable contracts using established gameplay events, with one active objective and bounded rewards. A boss bounty could coexist with direct challenges.
- **12. The Artificer.** Revisit the character if play reveals a distinct service. The Conclave already handles free attribute resets.

### Equipment investment and resources

- **14, 15, and 18. The Forge, salvage, and materials.** Salvaging could trade guaranteed sale gold for useful materials, with yield previews and inventory protection. Pair new material sources with practical uses.
- **16 and 17. Enhancements and enchantments.** Consider guaranteed gold-funded upgrades and removable bonuses with explicit material costs. Track individual copies if different copies of the same item need different state.
- **2a and 2b. Fishing environments and processing.** Keep a simple cast action and consider environments, rods, and bait for targeted catches alongside convenient net casting. Processing could compete with sale when its outputs have uses.
- **18a, 18b, and 19. Automatic effects.** A named item could have a fixed effect, or an encounter could introduce a temporary effect such as Poison. Regeneration, Armor Break, Retaliation, and other automatic effects could change how players prepare for a fight. Make any effect understandable from the encounter and combat report.
- **21 and 23. Rarity and character options.** Consider source and rarity cues, bounded per-copy quality, additional equipment slots, or appearance and attribute options where they improve discovery or build choices.

### Accomplishments, competition, and community

- **22. Achievements, titles, and collections.** Consider personal bests and discovery logs for rare fish, named gear, relics, and enemies. A discovery record could survive the sale or consumption of the item.
- **24. Competitive PvP.** Consider rankings and rewards after practice and dedicated matchup evaluation. Competitive systems would need trusted records and rules for power disparity, repeat opponents, and farming.
- **25. Player trading.** Direct trade or a marketplace would depend on useful differentiated items, inventory safeguards, economic integrity, and a population that can sustain it.
- **26. Guilds and cooperative objectives.** Look for ways to reinforce individual progression and social play if the player population and moderation tools can support it.
- **Factions and quests.** Explore if future worldbuilding suggests objectives that belong in the game.

See [open design questions](open-questions.md) for unresolved mechanics and candidate values. See [playtesting](playtesting.md) for verification, manual experience evaluation, and the later role of simulations.
