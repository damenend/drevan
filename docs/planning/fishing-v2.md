# Fishing V2

**Status.** Approved direction from the December 13, 2026 design discussions and the F2.0 epic brief. Fishing V2 follows completed character progression and itemization V2. F2.0 consolidates the rules for maintainer review. The [implementation roadmap](fishing-v2-implementation-roadmap.md) owns delivery and the approval gate. The [candidate catalog](fishing-v2-content-catalog.md) and [balance plan](fishing-v2-balance-plan.md) own proposals and validation. The [gameplay reference](../gameplay/activities.md#the-driftwater) documents the live alpha.

Unqualified rules below describe approved direction. Examples and proposed defaults require review before they become mechanics. Numerical values remain provisional until supported by simulation and gameplay tests.

## Approved direction

**Fishing is an ecological puzzle.** Players gain expertise through observation, experimentation, preparation, equipment choices, and discoveries. The primary interaction stays simple. Choose a location, prepare a rod and hook with optional bait, and cast a line.

Fishing provides a meaningful alternative to combat for character progression. Players can fish casually, earn gold commercially, discover and collect species, hunt a particular specimen, or deliberately seek hostile aquatic creatures. These are ways to play within the same activity. Specialization comes from decisions, equipment, and knowledge.

Fishing advances the existing character level through character XP. Independent fishing levels, XP bars, skill trees, fishing-specific point allocation, formal fishing classes or professions, and arbitrary progression gates are excluded. Catch totals and collection achievements do not unlock locations.

## Locations and habitats

Give each location a distinct ecological and thematic identity and a population of creatures suited to it. A creature can inhabit more than one appropriate environment. Location choice should reward exploration and experimentation, give players somewhere to pursue a particular species, create different economic opportunities, and support encounters that fit the setting.

Players should generally be free to visit available locations without level or achievement requirements. Gear capabilities can determine which inhabitants a player can reach or attract once there. Keep familiar locations relevant over time. A shallow freshwater habitat could contain valuable or exceptionally rare creatures found nowhere in deeper water.

**Initial scope.** Open Nexaris Spring, Kinetic Reservoir, Desolate Strait, and Spectral Sea. Include approximately 15–20 ordinary creatures, including Murkfin, Glassscale, and Astral Koi, five hostile aquatic creatures, and the peaceful Aether Whale special encounter. The [candidate catalog](fishing-v2-content-catalog.md) proposes habitat relationships and keeps unapproved lore and item values open.

## Catch eligibility and probability

Eligibility determines whether a creature can be caught under the current circumstances. Probability determines how likely it is to be caught if eligible.

- **Ordinary creatures.** An ordinary creature in its eligible habitat keeps a nonzero chance with basic or poorly suited but valid equipment and no bait. Some odds can be extremely low. An unexpected discovery should still be possible.
- **Conditional creatures.** A meaningful capability or environmental condition can establish eligibility where the creature's ecology, physical habitat, or theme explains it. Specialized bait may be required for an exceptional creature if its behavior warrants it. As an illustration, a hypothetical Midnight Jellyfish in bathypelagic waters could require a rod capable of reaching those depths.
- **Unique creatures.** Narrative conditions could establish eligibility for a future quest-exclusive, bounty-exclusive, or otherwise unique creature. Quest and bounty catches are deferred.

Resolve a cast in two stages.

1. **Roll for a bite.** The chance that an eligible creature bites may depend on the base catch chance, bait, equipment modifiers, and local abundance.
2. **Select a creature on a bite.** Filter by eligibility, then use normalized weighted selection. Each eligible creature's share is its adjusted weight divided by the sum of eligible weights. The weights may reflect the location, rarity, the existing Luck aptitude, rod and hook affinities, and the selected bait.

Specialization should improve the desired outcome's relative odds while preserving other eligible outcomes wherever possible. Exact formulas, probability bounds, weights, and how modifiers combine remain open.

## Abundance and daily replenishment

Replace the hard daily cast allowance with gradual depletion and retire **Cast net**. Cast line remains available without a daily action limit. Track one abundance state per player and location. Other players' catches leave that personal abundance untouched.

- Each successful ordinary catch depletes local abundance by the same amount regardless of species or rarity. Unsuccessful casts leave it unchanged.
- Abundance affects bite chance only. The relative distribution among eligible creatures stays the same.
- Abundance alone never reduces an otherwise eligible catch's chance to zero. Players can keep casting indefinitely and change locations freely.
- Every location fully replenishes at the existing midnight Central reset (`America/Chicago`). Simulate abundance for the location as a whole.

Communicate abundance with qualitative states. Abundant, Healthy, Diminished, Scarce, and Depleted are illustrative labels. Thresholds, the depletion curve, the minimum catch chance, and any abundance effect from hostile encounters remain open. Earlier illustrative catch counts establish no thresholds.

## Rods and hooks

The initial catalog includes four rods and three hooks. Players own permanent, interchangeable rods and hooks. Each has a dedicated fishing slot separate from conventional combat equipment. There is no durability, rod breakage, hook consumption, repair cost, or maintenance.

Gear should support different goals. A more expensive or rarer setup can serve one goal well while a cheaper one suits another. Possible effects include overall catch chance, rarity or creature affinity, bait preservation, environmental capabilities, hostile encounter affinity, and aquatic combat modifiers. Environmental capabilities can make otherwise unreachable creatures eligible. Lightweight tags give equipment and bait a way to target groups of creatures. Undead, mechanical, arcane, abyssal, and predatory are illustrative tags. The gear catalog, requirements, tag vocabulary, modifier values, and stacking rules remain open.

### Aquatic combat modifiers

Rods and hooks may supplement conventional combat gear with modifiers active exclusively during aquatic combat. Dominion, The Ruins, PvP, and unrelated fights receive no benefit from fishing equipment. Describe that scope clearly on each item so players can compare gear and optimize ordinary combat builds independently.

**Illustrative equipment effects.** An Axe Rod could increase Attack Power, a Bulwark Rod could increase Defense, and a Serrated Hook could increase Critical Chance during aquatic combat. Item names and effects here illustrate options. Catalog entries and values remain open.

## Bait and merchant availability

Bait is optional and stackable. Plan for four to five dedicated bait varieties and approximately three to five ordinary creatures usable directly as bait. A valid baited cast consumes one unit of the selected item directly from inventory by default, including on an unsuccessful cast. Equipment may provide a chance to preserve it. Players can fish unbaited indefinitely at substantially lower efficiency. Once selected bait runs out, the player must explicitly choose different bait or opt to fish unbaited. The cast should never silently switch strategies.

Bait can influence bite chance, creature affinity, rarity, hostile encounter probability, or eligibility for exceptional catches. Price alone should tell players little about which bait suits their goal.

Bait eligibility and effects are properties of individual items. Dedicated bait and eligible aquatic creatures share the same modifier model. Players can sell, keep, or use eligible catches directly as bait without processing or crafting. Creatures that make suitable bait give ordinary catches another use and can connect fishing in one environment to fishing in another.

Start with a selective, static Curious Emporium catalog and inexpensive, accessible starter bait. Merchants may stock appropriate ordinary fish and useful bait creatures, while exceptionally rare creatures may stay catch-only for discovery or economic reasons. A meaningful retail markup gives self-sufficient anglers an economic advantage and lets wealthier players pay for convenience. A self-caught bait fish still costs the sale gold the player forgoes by using it. Avoid profitable purchase-and-resale loops. Exact stock, prices, and economic targets remain open.

## Hostile aquatic encounters

Hostile aquatic creatures are a possible fishing outcome. Use creatures that fit each environment, from ordinary opponents to exceptionally rare, powerful encounters. A player can encounter one unexpectedly or prepare to seek one with suitable bait and equipment. Ordinary fishing should remain peaceful, with unwanted encounters infrequent enough for relaxed play and combat optional for ordinary progression.

Give the player meaningful information about the creature before offering a choice to engage or release it. Releasing it before engagement deals no combat damage and refunds no consumed bait. The encounter itself records a Journal discovery. A victory is a separate record.

Persist the encounter so the engage-or-release choice survives refresh, sign-in, and restart. Use the existing combat engine and reward model with the contextual aquatic equipment modifiers. Victories may award existing reward types such as character XP, gold, equipment, and consumables. Specialized crafting reagent rewards are deferred. The Ferrite Leviathan is an illustrative hostile creature concept. Hostile identities, stats, encounter odds, post-engagement exit behavior, rewards, and effects on abundance remain open.

### Peaceful special encounter

Aether Whale is a peaceful special encounter. Its appearance can provide a firsthand Journal discovery. Its habitat, eligibility, frequency, presentation, and any further effects require creative review. The candidate flow resolves the sighting on the cast without starting a battle.

## Character XP and economic progression

Award meaningful character XP for successful ordinary catches according to creature rarity. An individual creature's XP reward does not scale directly with the player's level. Ordinary fishing primarily earns gold through selling catches. Aquatic combat follows the existing combat reward model. [Character progression](../gameplay/character.md) · [Combat](../gameplay/combat.md) · [Economy](../gameplay/economy.md)

Fishing should be viable for leveling, with combat generally the more efficient path. Compare expected rewards over comparable active playtime and account for preparation expenses, risk, recovery costs, and equipment investment. A rare catch can award substantial XP while the activity's long-run leveling pace stays below that of efficient combat.

**Exploratory benchmark.** Test whether an appropriately equipped angler using bait earns roughly 60–75% of a reasonably efficient combat player's character XP over comparable active playtime. This is a hypothesis for evaluation. Exact XP, earnings, prices, and formulas remain open.

Balance for the different reasons players fish. Casual anglers may invest little, commercial anglers care about net income, specimen hunters value discoveries over immediate profit, and aquatic combat hunters pursue encounters and victory rewards.

## Fishing Journal

The Journal is a persistent record of firsthand discoveries and observations. It supports collection, experimentation, and practical preparation. Knowledge should generally guide decisions without becoming a prerequisite for them.

For discovered creatures, record the name, illustration, description, rarity, thematic tags, observed habitats, known eligibility requirements, and acquired clues as appropriate. Track lifetime catch totals and successful configurations, including location, rod, hook, and bait. Record another aquatic creature's use as bait in the same way as dedicated bait. These observations tell players what worked for them. They need not reveal optimal odds.

Track discovery, catching, and defeating as distinct events. An ordinary catch establishes a catch and discovery. A released hostile encounter can establish discovery without incrementing catch or victory totals. Track hostile discoveries and lifetime victories separately. Purchasing a creature records neither discovery nor a catch. Selling, consuming, or otherwise losing it leaves the history intact.

**Exploratory presentation.** Undiscovered entries, silhouettes, rumors, and progressive disclosure could help players pursue particular creatures. Discovery granularity, hidden-entry behavior, layout, storage, and how to group observations remain open. The initial Journal has no completion stat bonuses or XP, mandatory collection gates, or achievement rewards.

## Interface and accessibility

The Driftwater should make it easy to choose a location, see its abundance, review and change the equipped rod and hook, and see the selected bait and its remaining quantity. Keep casting easy to reach and show clear catch and reward feedback, hostile encounter choices, and access to the Journal. Avoid unnecessary navigation and repeated equipment management. Follow existing patterns for inventory and equipment ownership.

Preserve responsive layout, keyboard access, and understandable feedback. Review the line-cast enhancement and native form fallback during implementation planning. Detailed interface designs follow the initial content and mechanical contracts. [Accessibility conventions](../design/accessibility.md) · [ADR 0002](../development/decisions/0002-driftwater-line-casts.md)

## Scope boundaries

**Included.** Distinct locations and local creature populations, personal abundance and daily replenishment, rods and hooks with capabilities and modifiers, optional consumable bait and fish usable directly as bait, lightweight creature tags, catch XP, fishing economy and merchant integration, persistent optional hostile encounters, the peaceful Aether Whale encounter, contextual aquatic combat modifiers, and the Fishing Journal with discovery tracking.

**Deferred.** Salvage, treasure, old boots and other non-creature fishing loot, raw or unrefined reagent discoveries, specialized crafting reagent rewards, fish processing, forging and enchanting, quest-exclusive and bounty-exclusive catches, dynamic merchant inventories (including player-driven stock, supply and demand, and complex restocking), shared multiplayer populations, species-specific population simulation, Journal completion rewards and achievements, minigames, environmental damage, travel systems, weather, and automated fishing. Initial items should have practical uses with the systems available when they arrive. [Deferred roadmap ideas](roadmap.md#exploratory-gameplay-systems) · [Fishing and processing questions](open-questions.md#fishing-and-processing)

## Remaining design questions

### Decisions before F2.1

The maintainer needs to approve the F2.0 foundation before F2.1 starts. Within that review, settle the reusable ecological rules where alternatives would change engine behavior.

- **Eligibility vocabulary.** Confirm that baseline-eligible ordinary species always retain positive weight, while an explicitly conditional species can require a capability or exceptional bait. Confirm how multiple requirements combine. Proposed default: all requirements must be met, and ordinary affinity never becomes a requirement.
- **Probability stages.** Confirm which modifiers affect bite chance and which affect selection, and how special and hostile outcomes enter the roll. Proposed default: filter the habitat, use one bounded bite roll, then normalize all eligible ordinary, hostile, and special weights together. Use Luck as a relative weight input on explicitly tagged rare targets, with the shared effective Luck calculation and unchanged Ruins behavior.
- **Combination and saturation.** Agree on a tunable, monotonic abundance curve with a positive bite floor, a bounded modifier combination rule, and handling for empty pools and invalid inputs. Proposed default: use bounded positive factors for affinities, clamp bite probability once after modifiers, and return an empty outcome for a valid empty pool. Reject malformed catalog definitions during validation.

F2.1 can use labeled fixture coefficients. Final catalog names, gear and bait values, encounter rewards, XP, abundance thresholds, and economy targets can follow their owning milestones. The roadmap assigns full-stack handling to F2.2, starter ownership and buyback to F2.3, encounter resolution and overlap rules to F2.5, and Journal disclosure and retention to F2.6. Any specific creative assignment in the candidate catalog remains open unless already approved in the brief.

## Implementation and deployment considerations

Keep the existing character XP, combat, and inventory systems. Preserve character and item ownership through the upgrade. Start V2 abundance fresh and Journal history empty for all players. Existing ownership cannot distinguish catches from other acquisition or recover the original cast conditions. The [engineering contracts](fishing-v2-implementation-roadmap.md#engineering-contracts) describe proposed persistence, concurrency, migration, and activation boundaries. The final candidate requires a controlled deployment review against the actual active release and supported rollback target.
