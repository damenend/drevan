# Fishing V2

**Status.** Approved direction from the December 13, 2026 design discussions and the F2.0 epic brief. Fishing V2 follows completed character progression and itemization V2. The maintainer approved the F2.0 foundation and the ecological rules below on December 15, 2026, after [PR #54](https://github.com/damenend/drevan/pull/54) merged. The [implementation roadmap](fishing-v2-implementation-roadmap.md) owns delivery and the approval gate. The [content catalog](fishing-v2-content-catalog.md) owns implemented provisional content, and the [balance plan](fishing-v2-balance-plan.md) owns validation. The [gameplay reference](../gameplay/activities.md#the-driftwater) documents the integrated gameplay and links to the deployed alpha baseline.

Unqualified rules below describe approved direction. Examples and proposed defaults require review before they become mechanics. Numerical values remain provisional until supported by simulation and gameplay tests.

## Approved direction

**Fishing is an ecological puzzle.** Players gain expertise through observation, experimentation, preparation, equipment choices, and discoveries. The primary interaction stays simple. Choose a location, prepare a rod and hook with optional bait, and cast a line.

Fishing provides a meaningful alternative to combat for character progression. Players can fish casually, earn gold commercially, discover and collect species, hunt a particular specimen, or deliberately seek hostile aquatic creatures. These are ways to play within the same activity. Specialization comes from decisions, equipment, and knowledge.

Fishing advances the existing character level through character XP. Independent fishing levels, XP bars, skill trees, fishing-specific point allocation, formal fishing classes or professions, and arbitrary progression gates are excluded. Catch totals and collection achievements do not unlock locations.

## Locations and habitats

Give each location a distinct ecological and thematic identity and a population of creatures suited to it. A creature can inhabit more than one appropriate environment. Location choice should reward exploration and experimentation, give players somewhere to pursue a particular species, create different economic opportunities, and support encounters that fit the setting.

Players should generally be free to visit available locations without level or achievement requirements. Gear capabilities can determine which inhabitants a player can reach or attract once there. Keep familiar locations relevant over time. A shallow freshwater habitat could contain valuable or exceptionally rare creatures found nowhere in deeper water.

**Initial scope.** Open Nexaris Spring, Kinetic Reservoir, Desolate Strait, and Spectral Sea. Include approximately 15–20 ordinary creatures, including Murkfin, Glassscale, and Astral Koi, eight hostile aquatic creatures, and the peaceful Aether Whale special encounter. The [content catalog](fishing-v2-content-catalog.md) records the maintainer’s 15-creature starting roster, habitat assignments, and environmental identities. Nexari Bay is outside the initial playable scope. Environmental hazards can inform lore and eligibility, and direct environmental damage is deferred.

## Catch eligibility and probability

Eligibility determines whether a creature can be caught under the current circumstances. Probability determines how likely it is to be caught if eligible.

- **Ordinary creatures.** An ordinary creature in its eligible habitat keeps a nonzero chance with basic or poorly suited but valid equipment and no bait. Some odds can be extremely low. An unexpected discovery should still be possible.
- **Conditional creatures.** A meaningful capability or environmental condition can establish eligibility where the creature's ecology, physical habitat, or theme explains it. Specialized bait may be required for an exceptional creature if its behavior warrants it. For example, a deep-water creature could require a rod capable of reaching its depth.
- **Unique creatures.** Narrative conditions could establish eligibility for a future quest-exclusive, bounty-exclusive, or otherwise unique creature. Quest and bounty catches are deferred.

Resolve a cast in two stages.

1. **Roll for a bite.** The chance that an eligible creature bites may depend on the base catch chance, bait, equipment modifiers, and local abundance.
2. **Select a creature on a bite.** Filter by eligibility, then use normalized weighted selection. Each eligible creature's share is its adjusted weight divided by the sum of eligible weights. The weights may reflect the location, rarity, the existing Luck aptitude, rod and hook affinities, and the selected bait.

Specialization should improve the desired outcome's relative odds while preserving other eligible outcomes wherever possible. The ecological rules below define the formula and modifier order. F2.4 records provisional weights and numerical safety limits.

## Abundance and daily replenishment

Replace the hard daily cast allowance with gradual depletion and retire **Cast net**. Cast line remains available without a daily action limit. Track one abundance state per player and location. Other players' catches leave that personal abundance untouched.

- Each successful ordinary catch depletes local abundance by the same amount regardless of species or rarity. Unsuccessful casts leave it unchanged.
- Abundance affects bite chance only. The relative distribution among eligible creatures stays the same.
- Abundance alone never reduces an otherwise eligible catch's chance to zero. Players can keep casting indefinitely and change locations freely.
- Every location fully replenishes at the existing midnight Central reset (`America/Chicago`). Simulate abundance for the location as a whole.

Communicate abundance with qualitative states. Abundant, Healthy, Diminished, Scarce, and Depleted are illustrative labels. The ecological rules below define the depletion curve. F2.4 supplies habitat-specific floors. Presentation thresholds and any abundance effect from hostile encounters remain open. Earlier illustrative catch counts establish no thresholds.

## Rods and hooks

The initial catalog includes four rods and three hooks. Players own permanent, interchangeable rods and hooks. Each has a dedicated fishing slot separate from conventional combat equipment. There is no durability, rod breakage, hook consumption, repair cost, or maintenance.

Gear should support different goals. A more expensive or rarer setup can serve one goal well while a cheaper one suits another. Possible effects include overall catch chance, rarity or creature affinity, bait preservation, environmental capabilities, hostile encounter affinity, and aquatic combat modifiers. Environmental capabilities can make otherwise unreachable creatures eligible. Lightweight tags give equipment and bait a way to target groups of creatures. Undead, mechanical, arcane, abyssal, and predatory are illustrative tags. The [initial gear lineup](fishing-v2-content-catalog.md#equipment-and-bait) records the intended roles. The implementation roadmap records the stacking rules, and the catalog records the provisional eligibility, tags, and values.

### Aquatic combat modifiers

Rods and hooks may supplement conventional combat gear with modifiers active exclusively during aquatic combat. Dominion, The Ruins, PvP, and unrelated fights receive no benefit from fishing equipment. Describe that scope clearly on each item so players can compare gear and optimize ordinary combat builds independently.

The Axe Rod carries a provisional +3 Attack Power modifier scoped to aquatic combat. F2.5 applies it through the shared battle engine using the committed rod. The [equipment and bait catalog](fishing-v2-content-catalog.md#equipment-and-bait) records provisional values and the remaining ecological decisions.

## Bait and merchant availability

Bait is optional and stackable. Start with eight dedicated bait varieties, including three for hunting and approximately three to five ordinary creatures usable directly as bait. A valid baited cast consumes one unit of the selected item directly from inventory by default, including on an unsuccessful cast. Equipment may provide a chance to preserve it. Players can fish unbaited indefinitely at substantially lower efficiency. Once selected bait runs out, the player must explicitly choose different bait or opt to fish unbaited. The cast should never silently switch strategies.

Bait can influence bite chance, creature affinity, rarity, hostile encounter probability, or eligibility for exceptional catches. Price alone should tell players little about which bait suits their goal.

Bait eligibility and effects are properties of individual items. Dedicated bait and eligible aquatic creatures share the same modifier model. Players can sell, keep, or use eligible catches directly as bait without processing or crafting. Creatures that make suitable bait give ordinary catches another use and can connect fishing in one environment to fishing in another.

Start with a selective, static Curious Emporium catalog and inexpensive, accessible starter bait. The primary starter path is buying the Simple Fishing Rod and Iron Hook for 15 gold through Curious Emporium. Restricted recovery supplies only missing starter pieces when a character cannot afford the missing set. Both starter pieces have no buyback because purchased and recovered units share an inventory stack. Dedicated bait also has no buyback. Merchants may stock appropriate ordinary fish and useful bait creatures, while exceptionally rare creatures may stay catch-only for discovery or economic reasons. A meaningful retail markup gives self-sufficient anglers an economic advantage and lets wealthier players pay for convenience. A self-caught bait fish still costs the sale gold the player forgoes by using it. Avoid profitable purchase-and-resale loops. The F2.4 catalog records provisional stock and prices. F2.8 evaluates economic targets.

## Hostile aquatic encounters

Hostile aquatic creatures are a possible fishing outcome. Use creatures that fit each environment, from ordinary opponents to exceptionally rare, powerful encounters. A player can encounter one unexpectedly or prepare to seek one with suitable bait and equipment. Ordinary fishing should remain peaceful, with unwanted encounters infrequent enough for relaxed play and combat optional for ordinary progression.

Give the player meaningful information about the creature before offering a choice to engage or release it. Releasing it before engagement deals no combat damage and refunds no consumed bait. The encounter itself records a Journal discovery. A victory is a separate record.

Persist the pending encounter and its engage-or-release choice across navigation, refresh, logout and restart. Those actions cannot reroll it. Use the existing combat engine and reward model with contextual aquatic equipment modifiers. Victories grant character XP and gold. Each species has a one-time first-victory XP bonus, and five hostiles can drop signature equipment. Hunter’s Scent increases hostile weights and opponent Attack Power independently. The roll keeps eligibility, bite, and weighted selection in that order. Specialized crafting reagents remain deferred.

Before engagement, players can heal and change conventional equipment. The original fishing setup remains committed through resolution, preserving the trade-off between attracting a creature and preparing to fight it.

The encounter records discovery as soon as it commits. The character may shop, heal, or change conventional gear before engagement. The original fishing setup stays committed until release or combat concludes. Release grants no rewards, applies no damage, and spends no additional bait. Engagement uses current conventional gear and HP. Hostile encounters and victories leave abundance unchanged.

Commercial fishing, hunting and observation are emergent playstyles. Future work may explore multi-phase bosses with tactical actions between phases, more aquatic modifiers, hunting-oriented aptitudes, creature-specific crafting reagents, more peaceful encounters and signature gear, environmental observation and field research, a broader field guide, and dedicated encounter art.

### Peaceful special encounter

Aether Whale is a peaceful Spectral Sea encounter requiring potent magical attraction. The sighting provides firsthand Journal discovery and has character XP as an intended reward. It resolves outside the combat system. Amplified Lure is required. The first lifetime sighting grants up to 500 XP and repeats grant up to 100 XP. Each sighting resolves with the cast and saves its observation and credited XP together. It grants zero gold and items and leaves abundance unchanged. The Aether Whale is a physical creature that developed extraordinary magical properties through long exposure to and consumption of natural magic.

## Character XP and economic progression

Award meaningful character XP for successful ordinary catches according to creature rarity. An individual creature's XP reward does not scale directly with the player's level. The first successful personal catch of each species adds 5 Common, 15 Uncommon, 40 Rare, 100 Epic, or 250 Legendary XP, subject to the existing XP cap. The bonus is lifetime and species-wide. Ordinary fishing primarily earns gold through selling catches. Aquatic combat follows the existing combat reward model. [Character progression](../gameplay/character.md) · [Combat](../gameplay/combat.md) · [Economy](../gameplay/economy.md)

Fishing should be viable for leveling, with combat generally the more efficient path. Compare expected rewards over comparable active playtime and account for preparation expenses, risk, recovery costs, and equipment investment. A rare catch can award substantial XP while the activity's long-run leveling pace stays below that of efficient combat.

**Exploratory benchmark.** Test whether an appropriately equipped angler using bait earns roughly 60–75% of a reasonably efficient combat player's character XP over comparable active playtime. This is a hypothesis for evaluation. Exact XP, earnings, prices, and formulas remain open.

Balance for the different reasons players fish. Casual anglers may invest little, commercial anglers care about net income, specimen hunters value discoveries over immediate profit, and aquatic combat hunters pursue encounters and victory rewards.

## Fishing Journal

The Journal is a persistent record of firsthand discoveries and observations. It supports collection, experimentation, and practical preparation. Knowledge should generally guide decisions without becoming a prerequisite for them.

A successful item grant, a committed hostile encounter, or a peaceful sighting constitutes a firsthand observation. The first observation identifies the species in its recorded habitat. Lifetime observations unlock ecological notes and targeting clues, while other habitats remain undiscovered until observed individually. The Journal keeps hostile victories and other terminal outcomes distinct from encounters.

The collection view groups entries by habitat. Undiscovered entries show rarity and a question mark. A classification filter applies to discovered entries because a match would reveal a hidden classification. Observed entries show artwork, name, rarity, description, and classification. The detail view lists observed habitats, lifetime counts, the first recorded date when known, and known successful fishing configurations. Identical configurations group by habitat, rod, hook, and bait. A creature used as bait is recorded like dedicated bait. These records show what worked for the player and omit attempt rates, exact probabilities, raw tags, and undiscovered habitat associations.

Buying, owning, selling, or consuming a creature does not add an observation. An ordinary full-stack release does not count as a successful catch. Discovery in another habitat, knowledge updates, and collection completion confer no extra XP. The [content catalog](fishing-v2-content-catalog.md#fishing-journal-content) records the provisional knowledge thresholds and authored clue policy.

Future directions include player annotations, attempt and failure analytics, applying a saved configuration, collection rewards, formal mastery, observer progression, environmental discoveries, behavioral variants and research quests, rare ecological and mechanical variants, treasure and salvage, crafting recipes and reagent sources, and broader bestiary and Reliquary integration.

## Interface and accessibility

The Driftwater should make it easy to choose a location, see its abundance, review and change the equipped rod and hook, and see the selected bait and its remaining quantity. Keep casting easy to reach and show clear catch and reward feedback, hostile encounter choices, and access to the Journal. Avoid unnecessary navigation and repeated equipment management. Follow existing patterns for inventory and equipment ownership.

Preserve responsive layout, keyboard access, and understandable feedback. Review the line-cast enhancement and native form fallback during implementation planning. F2.7 uses a compact tackle disclosure, native habitat selector, qualitative abundance meter, and saved results. The four habitats and Aether Whale use dedicated illustrations. Hostile encounters use shared artwork. [Accessibility conventions](../design/accessibility.md) · [ADR 0002](../development/decisions/0002-driftwater-line-casts.md)

## Scope boundaries

**Included.** Distinct locations and local creature populations, personal abundance and daily replenishment, rods and hooks with capabilities and modifiers, optional consumable bait and fish usable directly as bait, lightweight creature tags, catch XP, fishing economy and merchant integration, persistent optional hostile encounters, the peaceful Aether Whale encounter, contextual aquatic combat modifiers, and the Fishing Journal with discovery tracking.

**Deferred.** Salvage, treasure, old boots and other non-creature fishing loot, raw or unrefined reagent discoveries, specialized crafting reagent rewards, fish processing, forging and enchanting, quest-exclusive and bounty-exclusive catches, dynamic merchant inventories (including player-driven stock, supply and demand, and complex restocking), shared multiplayer populations, species-specific population simulation, Journal completion rewards and achievements, minigames, environmental damage, travel systems, weather, and automated fishing. Initial items should have practical uses with the systems available when they arrive. [Deferred roadmap ideas](roadmap.md#exploratory-gameplay-systems) · [Fishing and processing questions](open-questions.md#fishing-and-processing)

## Ecological rule decisions

The maintainer approved these rules for F2.1. Numerical tuning remains provisional.

- **Eligibility.** Require every explicit eligibility condition. Affinity modifiers apply only after eligibility and never grant it. Baseline-eligible ordinary creatures retain positive selection weights.
- **Cast stages.** Use a single bounded bite roll followed by normalized weighted selection across eligible ordinary, hostile, and peaceful outcomes. A valid empty eligible pool produces an empty outcome. Malformed catalog definitions fail validation.
- **Modifier combination and Luck.** Use bounded positive multiplicative weight modifiers. Apply the shared effective Luck bonus to designated rare outcome weights. Test the resulting hostile encounter rates to avoid unintentionally increasing unwanted hostility. Preserve the existing Ruins Luck behavior.
- **Abundance.** Use a tunable monotonic curve with a positive bite floor. Abundance affects bite probability only. Conditional outcome shares stay independent of abundance.

Numerical coefficients remain provisional and may use synthetic fixtures in F2.1. Final gear and bait values, reward amounts, abundance thresholds, and economy targets follow their owning milestones. The roadmap assigns full-stack handling to F2.2, starter acquisition and buyback to F2.3, encounter loadout and reward policies to F2.5, and Journal disclosure and retention to F2.6.

## Implementation and deployment considerations

Keep the existing character XP, combat, and inventory systems. Preserve character and item ownership through the upgrade. Start V2 abundance fresh. Preserve any existing F2.5 hostile encounters and peaceful sightings. Ordinary Journal history begins with successful F2.6 catches. Owned inventory, legacy alpha catches, and older receipts do not establish ordinary discovery. The [engineering contracts](fishing-v2-implementation-roadmap.md#engineering-contracts) describe proposed persistence, concurrency, migration, and activation boundaries. The final candidate requires a controlled deployment review against the actual active release and supported rollback target.
