# Crafting V1 recipe catalog

**C1.1 · Approved for implementation · December 28, 2026.** Five new pieces of equipment and one recipe for existing bait. No new drops, combat effects or item types. The [approved C1.0 design](crafting-v1.md#first-playable-version) governs tracking, protection, confirmation and equip eligibility. Balance values remain provisional for playtesting. The [C1.2 developer guide](crafting-v1-implementation-guide.md) describes a possible implementation. Nothing here changes the live catalog.

## The choice after two victories

You own the Architect's Signet and have two Architect's Cores. If you've landed a Decay Spine, you can build **Spinewheel** now and keep the Signet equipped. Or you can save for a third Core and make the **Containment Regulator** for your next long expedition. The Regulator competes with the Signet for the same slot. Both projects together cost five Cores, and selling the two you have would pay 100 gold.

That choice is the reason for two Core recipes. The Ruins alone can supply the Regulator. A trip to The Driftwater opens up a different weapon. Neither recipe consumes the Signet.

## Starting catalog

Show all six recipes from the start. Levels below govern equipping only. Every class and Unaligned characters can wear the gear. Each craft yields one fixed item unless a quantity is shown. Rarity describes acquisition, independent of level.

| Output                | Slot and rarity         | Equip level | Fixed result                              |
| --------------------- | ----------------------- | ----------: | ----------------------------------------- |
| Gatelatch             | Accessory · Common      |           2 | +1 Attack Power, +3 maximum HP            |
| Springglass Pendant   | Accessory · Uncommon    |           2 | +2 Luck ranks, +3 maximum HP              |
| Rot Shrimp ×4         | Existing dedicated bait |           — | Four bait units for targeting Decay Spine |
| Aetherweave           | Armor · Rare            |          10 | +5 Defense, +2 Attack Power               |
| Containment Regulator | Accessory · Rare        |          10 | +2 Defense, +7 maximum HP                 |
| Spinewheel            | Weapon · Rare           |          10 | +5 Attack Power, +1 Speed                 |

Only the **fee** leaves the purse. The **sale value** is what the ingredients would fetch at the Emporium. **Total** adds those two amounts. **Buyback** is what selling the result would pay. All amounts are gold.

| Output                | Ingredients per craft                                   | Fee | Sale value | Total | Buyback |
| --------------------- | ------------------------------------------------------- | --: | ---------: | ----: | ------: |
| Gatelatch             | 2 Copper Ore, 2 Ferrite Ore                             |  15 |         14 |    29 |      12 |
| Springglass Pendant   | 1 Emerald Catfish, 2 Glassscale                         |  15 |         11 |    26 |      10 |
| Rot Shrimp ×4         | 1 Plague Shrimp, 1 Bog Shrimp                           |   2 |          7 |     9 |       — |
| Aetherweave           | 1 Crystallized Aether, 4 Ferrite Ore, 2 Copper Ore      |  75 |         47 |   122 |      45 |
| Containment Regulator | 3 Architect's Cores, 4 Primal Cobalt, 2 Resonant Quartz |  80 |        206 |   286 |      75 |
| Spinewheel            | 2 Architect's Cores, 1 Decay Spine, 2 Primal Cobalt     |  65 |        131 |   196 |      60 |

The five new pieces stay out of purchase stock. Each needs at least one input the Emporium does not sell. No output can be sold for more than its inputs and fee. The totals exclude reusable tools, travel supplies, bait spent finding fish and the premium for buying missing ingredients. [Material prices](../gameplay/economy.md#ruins-materials) · [Fish prices](fishing-v2-content-catalog.md#ordinary-creatures)

## What each creation is for

### Gatelatch

_A strip of ferrite folded around a copper spring. It still snaps shut hard enough to bruise a thumb._

One deposit of each Floor 1 ore finishes the recipe in a single outing. Budget 30 gold for a permanent Shovel if the character needs one. A level 2 explorer gets a middle ground between the Wayfarer Band's +5 maximum HP and the Salvager Charm's +2 Attack Power. Reconsider at level 6 when the Vault Runner's Buckle offers healing utility. Extra maximum HP needs filling after equip.

### Springglass Pendant

_A pair of translucent scales frame a green stone from a catfish's belly._

An early angler can collect both species in Nexaris Spring. Allow about 35 unbaited casts at the median. Buying two Glassscale costs 16 gold in place of 6 gold in forgone sales. The catfish still has to be caught. Switch from Gatelatch when looking for rare catches or loot. With no invested Luck, two ranks give about 21.4% more weight to eligible rare catches. Actual catch odds depend on the other species in the water. At level 10 the Surveyor Lens offers stronger Rare Find at the cost of the Pendant's HP.

### Rot Shrimp ×4

Use the [existing Rot Shrimp](fishing-v2-content-catalog.md#equipment-and-bait) stack and behavior. One batch takes about 15 unbaited casts at the median in Kinetic Reservoir. Four purchased units cost 12 gold. Using both catches saves 3 gold. Buying the Bog Shrimp erases that saving. Keep the shop route available at every level.

This is a use for spare catches. Four casts with starter gear give only about a 5% chance of landing a Decay Spine in fresh Kinetic water. A player short of bait can buy it directly. No processing menu, mandatory refining step or new bait effect is needed.

### Aetherweave

_Thin copper threads carry a blue spark from one ferrite plate to the next._

A rare Floor 1 find gives a player a reason to revisit familiar deposits. Two trips supply the ore if mined. At level 10, exchange 3 Defense from Armor +6 for 2 Attack Power, or trade the Containment Vest's 6 maximum HP for offense at equal Defense. Compare again at level 15 against Scout Weave's Speed. The attack bonus can keep the armor useful for short fights.

Crystallized Aether is the long pursuit. At zero Luck, each of the 12 Floor 1 enemies has a 0.9% chance averaged over its identity. Clearing every enemy gives about a 10.3% chance of at least one Aether per expedition. Half of players would find one within seven full clears, and about one in ten would still be looking after 21. Keep this project optional. Check whether an unlucky player still wants the armor by the time the Aether drops.

### Containment Regulator

_Three broken rings turn inside a cobalt housing. When one catches, the other two hold it steady._

For a player who wants enough HP to reach the next fight. Three Architect victories supply the Cores. Mining both Floor 2 deposits on two of those trips covers the rest. No additional random drop is required. Compare with the Signet's +2 Speed for fast opponents or Grave Steel Gauntlets' +5 Defense for repeated hits. The accessory can stay useful after weapon and armor upgrades. Test it with healing as well as at full health.

### Spinewheel

_A serrated disc spins on a cobalt axle. A row of hooked spines folds flat on the return stroke._

A level 10 alternative to Sword +6. Give up 1 Attack Power for 1 Speed and keep the accessory slot free for another choice. Two Architect victories and one Floor 2 cobalt deposit cover the Ruins share. The angling cost varies widely. At the Kinetic median, buying 56 Rot Shrimp adds 168 gold to the 196 gold investment. Players who already saved a Decay Spine skip that expense. The level 20 Quicksteel Sabre offers the same attack bonus and another point of Speed. Check that players have enough time to enjoy Spinewheel before then.

## Hints for a tracked recipe

Use a recorded source where available, such as a habitat in the Fishing Journal. Without evidence, show the clue. An owned stack alone cannot prove where an item came from. These are suggested lines for the player and the corresponding sources for reviewers.

| Ingredient                     | First clue                                              | Confirmed source                                                                                |
| ------------------------------ | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Copper Ore, Ferrite Ore        | Take a Shovel to Floor 1. Look for two different seams. | One deposit of each per expedition, two ore each                                                |
| Primal Cobalt, Resonant Quartz | Search Floor 2 for blue metal and humming stone.        | One deposit of each per expedition, two cobalt and one quartz                                   |
| Crystallized Aether            | Look for a glint among the salvage on Floor 1.          | Vault Scavenger at 1% or Alloy Warden at 3% before Luck                                         |
| Architect's Core               | Seek the keeper of the chamber on Floor 2.              | One per Containment Architect victory with stack space                                          |
| Emerald Catfish, Glassscale    | Try a plain hook in Nexaris Spring.                     | Both in Nexaris Spring. Catfish also in Spectral Sea. Glassscale costs 8 at the Emporium.       |
| Plague Shrimp, Bog Shrimp      | Cast without bait in Kinetic Reservoir.                 | Both in Kinetic Reservoir and Desolate Strait. Bog Shrimp costs 5 at the Emporium.              |
| Decay Spine                    | Put Rot Shrimp on the line in Kinetic Reservoir.        | Kinetic Reservoir or Desolate Strait with Rot Shrimp. Buy bait for 3 gold each or make a batch. |

Sources verified against [Ruins loot](../gameplay/ruins.md#victory-loot), [special encounters](../gameplay/ruins.md#floor-2-special-encounters), [deposits](../gameplay/ruins.md#mining-deposits) and [habitat populations](fishing-v2-content-catalog.md#habitats). See the [discovery guidance](crafting-v1-implementation-guide.md#08-add-clues-and-equipment-comparisons) for what survives between trips.

## Balance checks before implementation

These are synthetic comparisons on revision `500ee9d` using Drevan's [equipment calculations](../../src/services/inventory/equipment-stats.ts), [battle simulator](../../src/services/combat/battle.ts) and [casting probabilities](../../src/services/fishing/ecology.ts). Each comparison used 10,000 trials with seeds 110000–119999. Players started at full HP and carried damage through fixed encounters with no level changes. These tests isolate equipment choices. They do not predict full expedition completion rates.

**Early comparison.** A level 2 Unaligned character with Sword +2, Armor +2 and no invested points faced a Vault Scavenger, Fractured Sentinel, Vault Scavenger and Alloy Warden without healing. Survival was 86.65% with Salvager Charm, 88.83% with Gatelatch and 91.62% with Wayfarer Band. Pairing +1 Attack Power with 1, 2 or 3 Defense instead gave the same 72.44% in this sequence. Small damage rolls rounded alike often enough to hide the distinction. Use the HP version.

**Core comparison.** A level 10 Ranger with four Dexterity ranks faced a Resonance Drone, Corrupted Researcher, Ferrite Sentinel and Containment Architect in order. In the potion trial, the Ranger used one Lesser Potion just before the Architect. The Ghost Kraken is a separate fight at full HP against a level 20 enemy, with no tackle bonus. It tests a difficult matchup.

| Weapon / armor / accessory                       | Four wins, no potion | Four wins, one potion | Ghost Kraken win |
| ------------------------------------------------ | -------------------: | --------------------: | ---------------: |
| Sword +6 / Armor +6 / Architect's Signet         |               31.35% |                75.89% |           64.83% |
| Sword +6 / Armor +6 / Containment Regulator      |               44.08% |                83.19% |           56.83% |
| Spinewheel / Armor +6 / Architect's Signet       |               35.80% |                85.08% |           52.31% |
| Sword +6 / Containment Vest / Architect's Signet |               38.24% |                78.03% |           69.31% |
| Spinewheel / Aetherweave / Containment Regulator |               50.49% |                88.39% |           71.17% |

The Regulator helps on the route while the Signet wins more often against the Kraken with the same sword and armor. The three crafted pieces together remain the main balance risk. A trial with +3 Attack Power and +4 Defense on Aetherweave took the combined Kraken result to 81.77%. At +2 Attack Power and +5 Defense, the crafted loadout finished within two percentage points of the Vest and Signet loadout against the Kraken. Compare across more levels and potion habits before locking these numbers.

**Fishing effort.** Start each trial in fresh water with the Simple Fishing Rod, Iron Hook and zero invested Luck. Keep ordinary catches, apply depletion, release hostiles and continue without a daily reset. A baited trial assumes enough Rot Shrimp for every cast. The last column is the cast count by which 90% of trials finished.

| Goal from empty ingredient stacks | Water             | Median casts | 90% finished |
| --------------------------------- | ----------------- | -----------: | -----------: |
| All Pendant inputs, unbaited      | Nexaris Spring    |           35 |           81 |
| Both bait ingredients, unbaited   | Kinetic Reservoir |           15 |           47 |
| Decay Spine, no accessory         | Kinetic Reservoir |           56 |          238 |
| Decay Spine, Springglass Pendant  | Kinetic Reservoir |           46 |          189 |
| Decay Spine, Surveyor Lens        | Kinetic Reservoir |           40 |          165 |
| Decay Spine, no accessory         | Desolate Strait   |           60 |          261 |

## Catalog decision

Use all six for the first playtest. Keep the bait batch because it reuses an existing item and offers a small saving. Defer the Mana Nexus until two worthwhile recipes compete for it. The Cores already give this catalog a shared resource.

Test fresh characters and existing stockpiles separately. Watch for players outgrowing Spinewheel, giving up on Aetherweave or treating all three crafted pieces as mandatory. If the rare fishing requirement lasts longer than the weapon's appeal, try a more accessible fish before increasing damage. Preserve [inventory protection and equip rules](crafting-v1.md#first-playable-version) in every case.
