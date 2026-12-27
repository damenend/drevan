# Activities in Nexaris

Nexaris at `/game/nexaris` is the signed-in location directory. Start at [The Quarters](character.md) to prepare, then choose [Dominion](combat.md), [the Emporium or Sanctum](economy.md), The Driftwater, or [The Ruins](ruins.md). [The Reliquary](../../src/views/pages/game/ReliquaryPage.tsx) preserves Drevan's lore.

## The Registry

The Registry currently stands on its own at `/game/users`, where signed-in players can browse the directory and open profiles. [Directory route](../../src/routes/game/users.tsx) · [Planned Dominion integration](../planning/gameplay-philosophy.md#dominion-and-asynchronous-pvp)

## The Driftwater

Fishing V2 opens Nexaris Spring, Kinetic Reservoir, Desolate Strait, and Spectral Sea. Choose a habitat without spending gold or meeting a level requirement. The Driftwater remembers your last selection and starts new characters at Nexaris Spring. Changing habitats clears the displayed cast result. Submitting the active habitat leaves the setup and result as they were.

Local abundance is personal. Successful ordinary catches deplete it, and it replenishes at midnight Central Time. From most to least abundant, the display reads Abundant (85% or more), Healthy (60% to below 85%), Diminished (35% to below 60%), Scarce (15% to below 35%), or Very scarce (below 15%). The display measures the distance between the habitat's minimum and fresh abundance. Even very scarce water remains fishable.

Equip an owned rod and hook in **Fishing setup**. You can change both and your selected bait in one save. Unequipping frees the slot while the tackle stays in your inventory. You can swap between the different rods and hooks you own. Bait is optional, and eligible fish can be used directly. When the selected bait runs out, it stays selected. Restock it, choose another bait, or explicitly switch to unbaited fishing. Curious Emporium supplies tackle, and qualifying characters can recover missing starter pieces at The Driftwater. The neutral fishing heading reports whether the current setup is ready. The latest displayed catch or encounter keeps its own heading alongside any reason another cast is unavailable.

**Cast line** shows the latest saved outcome. A successful ordinary catch grants one creature and base character XP by rarity. Common catches grant 3 XP, Uncommon 8, Rare 15, Epic 40, and Legendary 100. The first successful catch of each species also grants 5, 15, 40, 100, or 250 discovery XP, respectively. The shared XP cap applies to the base award first, then the bonus. Observing a species in another habitat records a new location without an extra bonus. A fish released from a full inventory stack grants no catch XP or abundance depletion, and the cast still applies its bait rule.

A hostile catch waits for **Engage** or **Release**. While it waits, you can visit Sanctum, use recovery items, shop, change combat equipment, or read the Journal. Fishing tackle and habitat stay locked until the encounter is resolved. Release leaves the creature unharmed, awards no rewards, and keeps the spent bait spent. Recover HP before engaging while defeated. Aquatic combat uses the same battle display and recovery rules as ordinary combat. An Aether Whale sighting grants its saved XP and Journal observation without a combat decision.

The Fishing Journal shows global discovery progress, observed habitats, known ecological notes, and successful past configurations. **Use this setup** applies an owned and available recorded configuration as one change. Casting remains a separate action.

[Design and catalog](../planning/fishing-v2.md) · [Native and enhanced actions](../development/decisions/0002-driftwater-line-casts.md)
