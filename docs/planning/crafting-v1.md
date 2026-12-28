# Crafting V1 design and scope

**C1.0 · Design and scope approved · December 28, 2026.** Crafting gives players a way to choose a piece of equipment, work toward it over several outings and know exactly what they will receive. The maintainer approved the scope of the first playable version. The [C1.1 catalog](crafting-v1-catalog.md) sets the initial recipes and provisional prices.

## Why another Core matters

A player already owns the Architect's Signet. After another victory, they find an Architect's Core and have a reason to keep it. They can see how close they are to making something useful, what they would give up by spending the Core and where to go next. They might still choose the 50 gold.

Today the [Containment Architect](../gameplay/ruins.md#floor-2-special-encounters) awards a Core on every victory with room in the stack and rolls separately for the Signet at 15%. The [Emporium buys the Core](../gameplay/economy.md#ruins-materials). Crafting adds a use for the guaranteed reward while preserving the excitement of the drop. The Signet should still have a place in a character's equipment after they finish the recipe.

## Agreed direction

- **Let players plan a result.** Every copy of a named item has the same base properties. Finding a reagent may take luck. Meeting the recipe requirements guarantees the displayed result. A fixed chance to trigger an effect in battle is compatible with this rule.
- **Give each source a purpose.** Curious Emporium offers dependable upgrades. Encounters can award distinctive gear outright. Crafting lets players target a particular combination of benefits and costs. A successful boss hunter can remain competitive without crafting.
- **Make preparation interesting.** Favor effects a player can explain in a sentence. A slower axe might suit someone willing to spend their accessory slot on Speed. Older gear can remain useful in a particular fight or throughout a long expedition. Ordinary play should still suit a generalist.
- **Respect the player's time.** Reward effort, discovery and difficult victories. Keep useful projects within a preferred activity. Reserve cross-activity requirements for selected rewards worth the detour. No failed crafts, daily limits, waiting periods or leveling through unwanted copies.

These principles follow the [character and itemization direction](gameplay-philosophy.md#character-and-itemization-direction). The examples below illustrate choices for review. They do not add items to the game.

## First playable version

A single service in Nexaris, provisionally **The Artificer**, serves all classes and Unaligned characters between expeditions. Keep the existing [expedition restrictions](../gameplay/ruins.md#expedition-loop). A player can arrive with materials they collected before crafting existed.

1. **Choose a goal.** Browse every recipe in the starting catalog, even when nothing is affordable. Each recipe shows the output and quantity, fixed effects, equip requirements, ingredient counts owned and needed, and any gold fee. Compare gear with the [current loadout](../gameplay/economy.md#compare-equipment) before spending. Players may craft gear above their level. Show the existing level and class requirements before they spend anything and enforce them when equipping.
2. **Track one recipe.** Put the tracked goal first on a phone. Show the shortfall for each ingredient and gold, with a useful source or clue. Remember the choice between visits. Changing or clearing it costs nothing. Tracking reserves no items or gold and changes no protection settings.
3. **Go looking.** Point players back to a known source when the game has evidence of discovery. Otherwise give an actionable clue without revealing every drop. A player who sells a tracked ingredient sees the updated shortfall on return. The introductory project needs no hidden recipe or guide.
4. **Review and make.** Show exactly what will be consumed, how much will remain and what will be added. Distinguish the fee from what the ingredients could sell for. Cancel without cost. Confirm one craft at a time.
5. **Use the result.** Add the promised quantity to Inventory, show the receipt and offer a path to the item in The Quarters. Leave equipped gear unchanged. A player can try a different build, pursue another recipe or simply return when they find something interesting.

**Inventory safeguards.** Recheck the recipe, usable quantities, gold and output capacity at confirmation. If the terms changed or the craft is no longer possible, explain why and spend nothing. Retrying the same confirmation after a lost response must never charge twice. A separate intentional craft requires a fresh confirmation.

**Protected ingredients.** [Protection](../gameplay/economy.md#protect-inventory) currently excludes a stack from sales. Protected fish can still be bait. In Crafting V1, show protected quantities separately and exclude them from usable ingredients. Players must unprotect the stack in The Quarters before using it. Explain that this also makes the remaining copies available for sale. If a player protects an ingredient after review, reject the craft without spending anything.

## What belongs in the first catalog

Start with a few creations that change what a player wants to do next. C1.1 records the selected items. The following are tests of coverage, with no fixed recipe count.

| Player goal                         | Candidate use of existing content                                                       | Question for the catalog review                                                 |
| ----------------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Make something useful early         | A simple accessory from Floor 1 [mining deposits](../gameplay/ruins.md#mining-deposits) | Can a new character finish it on a productive outing and still want to wear it? |
| Keep pursuing a boss after its drop | A defensive accessory using Architect's Cores                                           | When would a Signet owner trade +2 Speed for this? When would they switch back? |
| Progress through fishing            | A useful creation from ordinary catches without a boss victory                          | Can an angler pursue it independently? Can the Emporium supply every input?     |
| Prepare for a particular outing     | A specialized item that draws on two activities                                         | Does the benefit justify the detour without making it routine for everyone?     |

Use existing items and supported modifiers first. A competing stat allocation can distinguish two pieces even without a new combat effect. A new trigger, a new source of materials or a new encounter rule needs its own case. Avoid making a rare spawn, a rare drop and a rare catch all prerequisites for the same ordinary project.

**Cost example, for discussion only.** A recipe using three Cores, four Ferrite Ore, two Resonant Quartz and two Power Cells gives up 210 gold in sales at [current prices](../gameplay/economy.md#ruins-materials). A 150 gold fee would bring the economic cost to 360 gold. Only 150 gold leaves the purse. Three victories supply the Cores, but the Power Cells could still take longer. Check what actually limits progress before adjusting the fee.

For each candidate, record the intended player, the alternative they would give up, exact inputs and sources, expected trips, useful lifetime, fee and resale terms. Check buyable inputs for unintended profit and test how existing stockpiles change the first session. A player who misses a rare ingredient should still have something useful to keep or sell.

## Boundaries

| Outside V1                                                            | Reason to revisit                                                                                                                                                                  |
| --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Enhancing equipment, salvage, reforging and individual item histories | Try a named transformation when two variants give a duplicate real value. A fixed recipe could turn one spare axe into another named item while keeping identical copies together. |
| New aptitudes, professions, separate workshops and combat rules       | Test mechanical and arcane identities through equipment first. Explore a Speed penalty or an Endurance bonus only when a concrete build justifies it.                              |
| Blind combinations, schematic fragments and long refining chains      | Explore discovery after a visible recipe is satisfying. A Mana Nexus made from Rift Alloy and Phase Cells earns its extra step if several desirable uses compete for it.           |
| Changes to peaceful encounters and fish processing                    | The Stillwater Bell could someday let an angler approach a hostile creature for a different reward. That requires a separate Driftwater design.                                    |

Random rolls for base item quality, destructive crafting failures and artificial time gates conflict with the agreed direction. There is no need to prepare the inventory for them. Keep the [future design questions](open-questions.md#crafting-and-equipment-experiments) separate from delivery.

## How to judge the first playable version

These are proposed playtest scenarios for implementation. C1.0 documents them ahead of play.

- **One minute between trips.** Return on a narrow screen, find the tracked recipe, identify the missing ingredient and choose the next destination without consulting a guide.
- **A real choice.** Compare a crafted item with a merchant alternative and an encounter drop at the same stage. Find a reason to use each. Try both a single difficult fight and a longer expedition. Rework an item that wins everywhere or never earns its slot.
- **Two ways to progress.** Follow one project entirely within a preferred activity and another that rewards a deliberate detour. Record productive trips, unlucky stretches and whether a fresh character outgrows the reward before finishing.
- **A safe decision.** Try cancellation, insufficient gold, a protected ingredient, a full output stack and selling an ingredient after review. Verify balances and protection after each. Repeat a successful confirmation and verify a single deduction and award.
- **A reason to return.** After obtaining the desired drop, see whether another Core changes what the player plans to do. Ask what they kept, sold or equipped and why.

## Decisions before implementation

**C1.0 · Approved December 28, 2026.** The full starting catalog is visible from the outset. Ingredient sources can still be discovered through play. Protected stacks must be unprotected before use. Players can craft above their level while normal equip requirements remain in force.

**C1.1 · Approved December 28, 2026.** The [recipe catalog](crafting-v1-catalog.md) compares five equipment recipes and a batch of existing bait with current alternatives. It includes acquisition estimates, fees, buyback values, ingredient clues and early balance checks. The examples in C1.0 remain illustrative.

**C1.2 · Architecture and implementation planning.** The [developer guide](crafting-v1-implementation-guide.md) walks through Gatelatch, then the remaining five recipes. File names, storage choices and review lifetimes are implementation suggestions.

The [gameplay roadmap](roadmap.md#crafting-v1) tracks status. C1.0 changes no gameplay, saved data, catalog entries or release settings.
