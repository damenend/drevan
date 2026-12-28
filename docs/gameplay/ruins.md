# The Ruins

The Ruins is Drevan’s first playable dungeon. Players leave Nexaris, explore a grid one step at a time, survive hidden ordinary encounters and choose whether to fight special enemies, and decide when to use supplies or retreat.

## Expedition loop

1. **Prepare in Nexaris.** Set equipment and bring healing potions. During the expedition, Consumables shows each potion's current capacity, including Endurance and gear. The result shows the HP actually restored. Entry requires positive HP. The first entry grants a permanent Recall Beacon.
2. **Explore your chosen floor.** Floor 1 is available immediately. Choose an unlocked floor before entering. Each floor starts at its own entrance at `(0, 0)`. Move one square north, south, east, or west on a fixed 7×7 grid. Unexplored walkable squares conceal enemies, caches, mineral deposits, and fixed interactions. The entered square becomes explored. A Floor 1 cache resolves on arrival, and an undefeated ordinary enemy immediately starts combat.
3. **Decide how much farther to go.** Current HP carries between mandatory fights. A victory permanently clears that enemy from the expedition. Players can safely retrace cleared squares, or use an owned healing potion while alive. Changing equipment, healing at Sanctum, and selling items require a return to Nexaris.
4. **Leave or resume later.** Walk back to your current floor’s entrance to use **Return to Nexaris**, or use the Recall Beacon from any square. The Beacon works once per Central calendar day and resets at midnight in America/Chicago. Logging out preserves the expedition position and login resumes it there.

A victory awards gold, XP, and any loot that reaches inventory, saves remaining HP, and leaves the player on the same square. The battle report appears once in The Ruins. Defeat and draw save remaining HP and rewards from earlier actions, award nothing for that fight, and conclude the expedition with its summary and final battle log. A player at zero HP must recover before entering again.

The Locations chapter in The Reliquary shows the entrance and upper passage. The entrance screen keeps HP, floor selection and entry actions together.

A battle report shows the opponent’s portrait beside its name. Ordinary enemies have a short description there. Special enemies have their description before the fight. Final battle reports use the saved name to look up the illustration and fall back to a generic portrait for an unknown name. The artwork and descriptions have no effect on battle results.

## Unlocking and travelling between floors

Step onto the Floor 1 stairs at `(2, 0)` to unlock Floor 2 permanently. Select **Descend to Floor 2** when ready. It leads to the return stairs at `(1, 0)` on Floor 2. Select **Ascend to Floor 1** there to return to the original stair square. Walk one space west from the Floor 2 stairs to its exit. Direct entry on a later trip starts at that floor’s exit checkpoint. There is no character-level gate.

Travel carries your HP, supplies, and earned rewards across floors. Each floor generates its contents when you first arrive during a trip. Its explored squares, surviving enemies, discoveries, and completion stay in place when you return. Walking out, Recall, defeat, and draw end the whole expedition. Permanent access survives each outcome.

## Floor 2 terrain and interactions

Floor 2 has 39 walkable squares on a 7×7 map. Walls use `#` and flooded squares use `~`. Both appear on entry and block movement. **Map markers** lists the coordinates and terrain of each obstruction. Checkpoints, stair landings, and fixed interactions are reserved from random placement. Floor 2 has no randomized caches.

- **Supply locker.** Enter its tile to reveal the locker. Choose **Open supply locker** to receive one Lesser Potion. If the stack cannot accept the potion, the unopened locker remains available. A successful claim appears in the expedition summary and stays claimed when you return. A new expedition supplies a fresh locker.
- **Research apparatus.** Choose **Examine research apparatus** for a short description of the facility. You can examine it again whenever you return to its tile. The response changes no resources or character stats and needs no saved claim.

Explore all 39 walkable squares and defeat all ordinary enemies to clear the floor. Opening the locker and examining the apparatus are optional. Clearing Floor 2 grants no completion bonus. Older active visits keep their saved enemies and map. Version 1 has 49 walkable squares. Versions 2–5 have 39.

## Floor 2 ordinary enemies

New Floor 2 visits place eight ordinary encounters across 34 eligible squares in versions 4 and 5. Version 3 uses 35. Each encounter draws from the same weighted roster, so a trip can feature several of the same enemy. Stepping onto its square starts combat immediately. The map conceals enemy identities and abilities until the encounter.

| Enemy                | Weight | Combat profile            |  Gold |  XP | Possible drop     |
| -------------------- | -----: | ------------------------- | ----: | --: | ----------------- |
| Resonance Drone      |      4 | Fast and fragile          | 42–52 |  50 | Frayed Circuitry  |
| Corrupted Researcher |      3 | Balanced                  | 46–56 |  55 | Dormant Microchip |
| Ferrite Sentinel     |      3 | Slow with heavy armor     | 53–63 |  65 | Shattered Alloy   |
| Ruptured Specimen    |      2 | Strong attacks and Frenzy | 56–66 |  70 | Metal Scraps      |
| Containment Wraith   |      2 | 15% critical-hit chance   | 53–63 |  65 | Frayed Circuitry  |
| Hemovore             |      2 | Regeneration              | 56–66 |  70 | Metal Scraps      |

Each victory rolls a 30% chance to grant one copy of the listed common material. Ferrite Sentinel also rolls an independent 8% chance to drop a Containment Vest. See [enemy abilities](combat.md#enemy-abilities) for their timing and effects.

## Floor 2 special encounters

Versions 4 and 5 reserve the boss chamber at `(6, 6)` and independently roll a 10% chance to place one rare enemy and a 35% chance to place one elite. Each encounter occupies its own square. The map and movement labels conceal their presence. Stepping onto an occupied square reveals the enemy’s name, classification emblem and description in **Surroundings**. The individual portrait appears only after you engage.

Use **Engage** on the encounter square to start combat. You can drink a healing potion, walk away, or use Recall before engaging. Your current HP carries into the fight. Exploring the chamber counts toward the 39 squares even if you skip the fight. Special victories are optional for floor completion, ascent, and retreat.

| Enemy                     | Class |  HP | Attack Power | Speed | Defense | Ability             |    Gold |  XP | Exclusive loot                                           |
| ------------------------- | ----- | --: | -----------: | ----: | ------: | ------------------- | ------: | --: | -------------------------------------------------------- |
| Phasebound Wraith         | Rare  |  30 |           10 |    10 |       3 | 20% critical chance |   65–80 |  80 | Phaseglass Shard (100%), Phasewalker Mantle (50%)        |
| Ferrite Overseer          | Elite |  48 |           10 |     5 |      12 | —                   |   75–90 |  90 | Overseer's Ferrite (50%), Overseer's Counterweight (20%) |
| The Containment Architect | Boss  |  65 |           13 |     5 |       6 | Frenzy              | 120–150 | 150 | Architect's Core (100%), Architect's Signet (15%)        |

The Signet is a rare accessory that grants +2 Speed at level 10 for any class. The existing Luck formula leaves its 15% base rate intact because it already exceeds the 10% cap for Luck bonuses. The materials and named equipment roll independently at the listed rates. The Mantle and Counterweight rates apply after a win, while the Wraith and Overseer still spawn on 10% and 35% of eligible visits. A full stack skips that drop and the victory still consumes the encounter.

A defeated special stays cleared until the expedition ends. The Architect returns in each new expedition, with normal rewards on every victory. The first victory also saves a permanent character prerequisite for future deeper access. It survives any expedition outcome and remains credited if you sell the rewards. Active visits on versions 1–3 keep their original saved populations.

## Completion bonus

Explore all 49 squares and defeat every enemy on Floor 1 to earn one Lesser Potion, 50 gold, and 60 XP. The entrance counts on entry, and you must visit the descending stairs. Claiming caches and mining deposits are optional.

The bonus is awarded once per expedition, on the move that satisfies both conditions. When the final fight and the completion bonus both grant XP, the encounter XP is counted first and the bonus XP second. The page shows the final level and maximum HP, with current HP carried forward from the fight. The floor stays open for movement, and you can leave by walking out or using Recall. The map shows the bonus and the expedition summary includes it in the reward totals. Gold and XP are limited by available balance capacity. A full potion stack or missing catalog item skips the potion.

## Expedition summary

Walking out, Recall, defeat, and a combat draw each finalize a durable expedition summary. The summary records successfully awarded gold, XP, and grouped items; levels crossed by that XP; encounters and victories, including special victories by name; claimed discoveries; unique explored tiles; cumulative actual HP lost; successful consumable use; and final HP. Recall is included in consumption even though the permanent Beacon remains in inventory. New summaries show floors in the order first visited, each floor’s exploration and completion, the deepest floor reached, and the floor of the final fight after defeat or draw. Earlier summaries retain their recorded exploration totals.

If the latest summary cannot be opened, **Expedition summary unavailable** links back to The Quarters or, during a new expedition, to The Ruins. Opening the page leaves progress and rewards unchanged. An unreadable active expedition still requires the separate logout and maintainer recovery procedure.

The receipt labels its saved health **HP at expedition end** and shows current HP when either the current or maximum value has changed. The first action follows the character’s current state. At full health, begin another expedition. When injured, heal at Sanctum or select an unlocked floor to re-enter. At zero HP, revive at Sanctum. If the receipt is available while already exploring, resume the active expedition. The Return to Nexaris link follows the same expedition guard as other location links. Rewards and exploration totals appear before the detailed floor record and any saved final battle.

Counters describe events rather than the difference between starting and ending inventory or HP. Healing therefore does not reduce HP lost, and acquiring then consuming an item reports both events. Failed awards, blocked item use, revisited tiles, rejected actions, and stale revisions do not increment counters.

Active counters live with the expedition and survive refresh, logout, and resume. Completion snapshots them in the same transaction that clears the active map; refreshing the summary is read-only. When defeat or a draw ends the expedition, its final battle log remains available with the latest summary after sign-in or a restart. Only the latest completed summary is retained. Beginning another expedition clears it and initializes clean active counters. Expeditions already active when summary storage is added begin counting new events only; their persisted explored tiles still provide the final unique-tile count.

Enemy instances, cleared enemies, explored squares, and cache claims persist for the expedition. Entering, moving (including its combat), engaging an optional encounter, taking stairs, using a fixed interaction successfully, mining a deposit, walking out, and recalling each advance the form revision when successful. That prevents an old form from repeating a move, fight, or reward. Potion use leaves the expedition revision unchanged.

## Floor 1 population

Coordinates start at the upper left. X increases to the right and Y increases downward. The first visit to Floor 1 during an expedition creates a finite population equal to 25% of eligible squares, rounded to a whole enemy. Floor 1 has 47 eligible squares after reserving the entrance and descending stairs, so it places 12 enemies on distinct squares.

| Enemy              | Weight | Win reward                                 |
| ------------------ | -----: | ------------------------------------------ |
| Vault Scavenger    |      6 | 25–35 gold, 30 XP, and victory loot rolls. |
| Fractured Sentinel |      3 | 35–45 gold, 40 XP, and victory loot rolls. |
| Alloy Warden       |      1 | 45–55 gold, 50 XP, and victory loot rolls. |

Weights select each identity independently, so an expedition can contain several of the same enemy. They do not change the population count. Gold ranges include both endpoints and XP is fixed for each enemy. The population remains unchanged across reloads, logout, and resume; the next expedition generates a new population.

### Exploration discoveries

On the first visit to Floor 1, the server places one gold cache and one potion cache on distinct, reachable tiles. The entrance, descending stairs, and generated enemy tiles are reserved. The map, movement controls, and marker list omit cache locations. **Surroundings** reveals the cache and its result when the player arrives.

- **Gold cache.** Awards up to 8 gold, limited by how much the player can carry. Any positive payout uses the player's gold claim for that Central calendar day. A full balance leaves the cache unclaimed. An unclaimed cache blocked by the daily limit can be retried after midnight by leaving the tile and returning. A cache already collected during the expedition stays empty after midnight.
- **Potion cache.** Awards one Lesser Potion per expedition. A full stack or unavailable item leaves it unclaimed, so the player can return and try again.

Placement and claims survive reloads, logout, movement, and combat. Rewards, claims, and movement revisions save together. Walking out, Recall, defeat, and draw clear the expedition's caches and preserve the player's daily gold claim. A new expedition draws two new locations.

Discovery definitions hold the reward and description. An expedition stores which definitions were placed, their tiles, and whether they were claimed. Caches and deposits use the same placement and claim record. Caches attempt their award on arrival. Deposits require an explicit mining action.

### Victory loot

The server rolls each listed item independently after a win. Each successful roll awards one unit, so one fight can award several items or none. The Alloy Warden also has a 12% chance to drop the [Warden Seal](economy.md#accessories). The victory report and expedition summary show the rarity of classified loot. Dominion training has no item rolls. Leaving, defeat, and draws do not roll loot.

| Item                  | Vault Scavenger | Alloy Warden |
| --------------------- | --------------: | -----------: |
| Lesser Potion         |             20% |            — |
| Metal Scraps          |             30% |          40% |
| Frayed Circuitry      |             25% |          25% |
| Shattered Alloy       |             15% |          30% |
| Dormant Microchip     |             10% |          20% |
| Enchantment Powder    |              8% |          10% |
| Power Cell            |              5% |          15% |
| Arcane Residue        |              4% |           8% |
| Crystallized Aether   |              1% |           3% |
| Fractured Energy Core |               — |           2% |
| Voidstone Fragment    |               — |           1% |

Luck improves the independent rolls for Crystallized Aether, Fractured Energy Core, and Voidstone Fragment. The table shows the base odds. Gear, potions, caches, gold, and XP use their usual rewards. The loot report records what you receive. [Aptitudes](character.md#aptitudes)

Equipment rolls are independent of the material and potion rolls. Each success grants one copy.

| Equipment | Vault Scavenger | Alloy Warden |
| --------- | --------------: | -----------: |
| Sword +2  |              5% |            — |
| Armor +2  |              5% |            — |
| Sword +3  |              1% |           5% |
| Armor +3  |              1% |           5% |
| Sword +4  |               — |           2% |
| Armor +4  |               — |           2% |

Vault Scavengers also have a 6% chance to drop a Salvager Charm. Each Fractured Sentinel independently rolls a 4% chance for Bulwark Hammer, Patrol Longbow, and Resonant Staff, plus an independent 6% chance for Vault Runner's Buckle. Your class affects whether you can equip a weapon. The same drop table applies to every character.

The numbered +5 and higher equipment tiers are available at Curious Emporium. See the [equipment catalog reference](economy.md#ruins-equipment) for stats and buyback prices.

The expedition checks the submitted revision before rolling. Drops create or increase normal inventory stacks in the same transaction as HP, gold, XP, and expedition state. An award that would exceed the stack limit is skipped in full. The battle summary lists only items successfully added. If a database write fails, the entire fight update rolls back.

At the provisional [Emporium prices](economy.md#ruins-materials), the theoretical material sale value per victory is 4.42 gold for Vault Scavenger and 9.16 for Alloy Warden. Each total adds the drop probability times the sale price for each material. These figures exclude ordinary gold, potions, healing costs, and the chance of winning. Economic balancing remains open.

## Mining deposits

Buy a permanent [Shovel](economy.md#buy-and-sell) for 30 gold at Curious Emporium before entering. Carrying it in inventory lets you mine. When you step onto a deposit, **Surroundings** describes it and offers **Mine deposit**. You can keep exploring without a Shovel. When your inventory stack cannot hold the full yield, the deposit stays available.

Each new Floor 1 version 2 visit places one Copper Ore deposit and one Ferrite Ore deposit. Floor 2 version 5 places one Primal Cobalt deposit and one Resonant Quartz deposit. Each deposit is placed on a distinct walkable tile after enemies, fixed interactions, and caches are accounted for. Positions stay concealed until you stand on the deposit. Earlier floor versions retain the populations they already generated.

Mining awards the [listed materials](economy.md#ruins-materials) without spending HP or supplies. A successful award counts as a discovery, appears under acquired items in the expedition summary, and leaves the deposit depleted through revisits and sign-ins. Each new expedition starts with fresh deposits. Mining is optional for completing floors and for travelling, retreating, or using Recall.

## Map visibility and persistence

The map shows `P` for the player and `E` for the exit. The player and exit symbols share a tile when you stand at the entrance. A dot marks every available movement button. Unexplored and explored squares have distinct surfaces. A staircase marker appears after reaching the stairs and shows an up or down arrow with the destination floor number. Enemy and deposit locations and identities are concealed in map markup, movement labels, and the marker list. Ordinary enemies initiate combat when entered. Special encounters are revealed in **Surroundings**, where you can choose **Engage**. Deposits are revealed there too. A cleared square remains visibly explored. See the [design system](../design/design-system.md#ruins-map) for layout and the [accessibility guide](../design/accessibility.md#maps-and-combat-reports) for keyboard behavior.

The player record stores the current tile (null outside), revision, shared counters, and a versioned record of visited floors. Permanent floor access and boss victories are stored separately from the trip. See the [database guide](../development/database.md#ruins-multi-floor-migration) for existing expeditions. Movement, discovery rewards, automatic combat, enemy removal, and exits save with the corresponding expedition state. The game router redirects other gameplay pages to The Ruins while the player is inside. It allows potion use.

If Drevan cannot open a saved expedition, it keeps the save unchanged and blocks gameplay, including potion use. Choose **Log out** and contact the maintainer. Logging out ends the session. It leaves the expedition in place without using Recall or granting rewards. Signing back in returns to the same message while the save remains unreadable.

[Map and encounter values](../../src/services/ruins/map.ts) · [Discovery placement](../../src/services/ruins/discoveries.ts) · [Loot tables](../../src/services/ruins/loot.ts) · [Cache and loot grants](../../src/services/ruins/rewards.ts) · [Expedition service](../../src/services/ruins/ruins.ts) · [Route tests](../../tests/game-routes.test.ts)
