# Inventory and economy

Prepare in The Quarters, trade at Curious Emporium, and restore missing HP at Sanctum. The [seed catalog](../../src/db/seed.ts) supplies current item effects and prices. Gameplay can grant items that the shop does not sell.

## The Artificer

Between expeditions, open **The Artificer** from Nexaris to preview a recipe against your inventory. You can check Gatelatch at any level, including before you meet its level 2 equipment requirement. [Protected stacks](#protect-inventory) count as owned and supply no usable ingredients.

Choose **Track recipe** to keep one recipe first, even if you lack ingredients or gold. Your choice survives signing out. Tracking another recipe replaces it. **Clear tracking** removes the bookmark. Neither action spends gold, reserves items or changes protection. The page checks your current supplies on each visit.

When you track Gatelatch, the Artificer gives one Floor 1 mining clue if you own too little of either ore. If you own enough but a stack is protected, the page explains how to unprotect it in The Quarters. Once you meet the equipment requirements, **View stat changes** compares the result with the gear you wear. You can compare even if you lack supplies. Previewing never equips the item or changes HP.

Gatelatch takes 2 Copper Ore, 2 Ferrite Ore and a 15 gold fee. The ore would sell for 14 gold, bringing the combined value to 29 gold. With 40 gold, the preview shows 25 gold left after the fee. The [recipe preview](../../src/services/crafting/recipes.ts) shows projected balances only when you have the ingredients, gold and space for the result.

### Recipes

| Result                | Ingredients                                             | Fee | Equip level |
| --------------------- | ------------------------------------------------------- | --: | ----------: |
| Gatelatch             | 2 Copper Ore, 2 Ferrite Ore                             |  15 |           2 |
| Springglass Pendant   | 1 Emerald Catfish, 2 Glassscale                         |  15 |           2 |
| 4 Rot Shrimp          | 1 Plague Shrimp, 1 Bog Shrimp                           |   2 |           — |
| Aetherweave           | 1 Crystallized Aether, 4 Ferrite Ore, 2 Copper Ore      |  75 |          10 |
| Containment Regulator | 3 Architect's Cores, 4 Primal Cobalt, 2 Resonant Quartz |  80 |          10 |
| Spinewheel            | 2 Architect's Cores, 1 Decay Spine, 2 Primal Cobalt     |  65 |          10 |

All five pieces have fixed bonuses and work for every class. Levels apply when equipping. Rot Shrimp joins the same bait stack sold by Curious Emporium. You need room for all four units. The shop still sells each unit for 3 gold and does not buy it back.

When you track a recipe, missing fish can show a past catch location from your Fishing Journal. Buying Glassscale counts toward the Pendant without recording a catch. A recorded victory over the Containment Architect unlocks a more specific Core clue. Making Spinewheel from a stock of three Cores leaves one toward the Regulator.

### Review and confirm

Choose **Review craft** when you have enough supplies and space. Check each ingredient, the fee, the result and the balances you will have left. **Cancel** is free. **Confirm craft** makes one batch. Protecting an ingredient, changing a balance or losing space can invalidate the review. Check the updated amounts and start again. You can craft only between expeditions.

A review lasts 30 minutes. Repeating a successful confirmation shows the original receipt without another charge. **Latest crafting receipt** reopens the most recent result for this sign-in for up to seven days. **View Inventory** opens the matching category in The Quarters. Crafting never equips an item or restores HP. Use **Back to recipes** to start a separate craft.

## Items and equipment

Inventory keeps one stack per player and item. Equipping reserves one owned copy in the matching weapon, armor, or accessory slot. The Quarters shows the equipped copy under Equipment. Stacks with spares also appear in Inventory with the owned and spare counts and the equipped status. Each equipped piece contributes each of its listed modifiers once, even when the stack contains spare copies. Sword +1 grants +1 Attack Power and Armor +1 grants +3 Defense.

Class-passive gear adds percentage points to the matching passive, up to that passive's cap. For example, the item label `+3% Iron Resolve` adds three percentage points, bringing a Vanguard from 10% to 13% damage reduction after Defense. [Modifier terminology](../world/terminology.md#equipment-modifiers) Another class can equip the item if its requirements allow it and receives any applicable other effects. [Class passives](character.md#class-passives)

Equipment can require both level and class. Item entries show whether the character meets each requirement. Level and class govern equipping. Players of any level or class can buy gear the Emporium stocks, keep gear they loot, and sell gear that qualifies for buyback. A class change or catalog refresh that makes equipped gear ineligible clears its slot and leaves the copy in inventory. A higher maximum HP preserves current HP, and a lower maximum caps it. For example, replacing a +8 Max HP accessory with a +5 accessory on a level-3 character at 39 HP leaves them at 36 HP.

In the Inventory view of The Quarters, use category links to find an item. **Only show equipment I can use** filters gear by the character’s current level and class and keeps other items visible. Inventory lists up to 15 stacks per page. Use and Equip return to Inventory with the current filters and page when possible. Unequip returns to Equipment. When the last stack on a page disappears, Inventory shows the nearest remaining page.

### Compare equipment

On Buy, Inventory and at The Artificer, eligible weapons, armor and accessories show what would change if you equipped one copy in place of your current piece. The item’s own bonuses stay beside its name. The signed differences use your character’s totals. For example, replacing Armor +7 with Scout Weave trades 5 Defense for 1 Speed. Each preview starts from your worn gear, regardless of the other items or quantities in your cart. Buying never equips an item.

Open **View stat changes** for both totals. A Ranger switching from Patrol Longbow to Breach Bow keeps the same Attack Power and gains 8 percentage points of Armor Penetration. Temporary ranks respect the rank limit. Direct bonuses can still matter, although healing can round to the same whole HP. Rare Find describes the relative bonus to eligible rewards.

Check for an HP warning before using Equip. Switching back after a drop in current HP cannot restore that HP. An empty slot has no old bonus. A spare of the same piece shows **Already equipped**. Requirements remain visible on unusable gear, which can still be bought. Fishing tackle and selling have no combat comparison.

### Accessories

| Item           | Rarity   | Requirement       | Modifier        | Source                          | Buyback |
| -------------- | -------- | ----------------- | --------------- | ------------------------------- | ------: |
| Wayfarer Band  | Common   | Level 1           | +5 Max HP       | Curious Emporium, 35 gold       | 17 gold |
| Warden Seal    | Uncommon | Level 3, Vanguard | +8 Max HP       | Alloy Warden, 12% per victory   | 30 gold |
| Salvager Charm | Uncommon | Level 2           | +2 Attack Power | Vault Scavenger, 6% per victory | 15 gold |

The Salvager Charm trades the Wayfarer Band's extra HP for stronger attacks. It can be equipped by Unaligned characters and every class.

The catalog has five rarity tiers from Common through Legendary. Rarity describes scarcity and appears as visible text alongside the item. Each equipped copy is reserved from ordinary and bulk sales until it is unequipped. [Rarity design](../planning/character-progression-and-itemization-v2.md#rarity-presentation)

### Class weapons

Curious Emporium sells each weapon for 55 gold. Each is Uncommon, requires level 3 and the listed class to equip, and sells back for 27 gold. Fractured Sentinels can drop any of the three weapons. Switching class returns an ineligible weapon to your available inventory.

| Weapon         | Class    | Modifier        |
| -------------- | -------- | --------------- |
| Bulwark Hammer | Vanguard | +7 Defense      |
| Patrol Longbow | Ranger   | +3 Attack Power |
| Resonant Staff | Arcanist | +6 Max HP       |

The hammer and staff trade the Attack Power on a comparable sword for protection or more room to recover HP. Equipping the staff does not raise current HP. The longbow offers the same Attack Power as Sword +3 one level sooner.

### Ruins equipment

[Floor 1 victories](ruins.md#victory-loot) can award equipment from the +2, +3, and +4 pairs. Curious Emporium stocks these pairs and the +5 and +6 pairs. The number identifies each pair's place in the equipment ladder. A player can own or sell equipment above their level and can equip it once they meet the required level. All tiers use the same placeholder weapon and armor images.

| Required level | Sword and Armor tier | Attack Power | Defense | Purchase per item | Buyback per item |
| -------------: | -------------------: | -----------: | ------: | ----------------: | ---------------: |
|              1 |                   +1 |           +1 |      +3 |                20 |               10 |
|              2 |                   +2 |           +2 |      +4 |                30 |               15 |
|              4 |                   +3 |           +3 |      +5 |                50 |               25 |
|              6 |                   +4 |           +4 |      +6 |                80 |               40 |
|              8 |                   +5 |           +5 |      +7 |               105 |               60 |
|             10 |                   +6 |           +6 |      +8 |               150 |               90 |

Catalog seeding clears an equipped slot when a newly applied requirement exceeds the player's current level. The item remains in inventory.

### Named equipment alternatives

Curious Emporium stocks three class weapons at level 5 for 75 gold each. Brace Maul adds Defense and Iron Resolve for Vanguards, Breach Bow adds Attack Power and Armor Penetration for Rangers, and Pulse Rod adds Attack Power and Surge Chance for Arcanists. At level 10, each class can pair its weapon with a matching 110-gold accessory or use that accessory with a numbered weapon.

Any class can buy and equip Runner's Clasp at level 8, then choose Surveyor Lens for Luck and Rare Find, Field Medic Loop for Endurance and Potion Healing, or Duelist Pin for Dexterity and Critical Chance at level 10. Surveyor Lens affects eligible rare ordinary catches in The Driftwater and eligible material rolls in The Ruins. The four new named equipment drops have fixed odds. At level 15, Scout Weave offers Speed in exchange for lower Defense than the numbered armor. At level 20, Quicksteel Sabre trades Attack Power for Speed, and Anchor Plate trades some Defense for maximum HP.

Four more alternatives come from [Ruins victories](ruins.md#victory-loot). Vault Runner's Buckle adds Endurance and maximum HP, Containment Vest and Overseer's Counterweight add protection and maximum HP, and Phasewalker Mantle adds Speed and Defense. See the [production catalog](../../src/db/ruins-equipment-catalog.ts) for exact item profiles, prices, and requirements.

Only victories in The Driftwater can earn you [aquatic signature equipment](../planning/fishing-v2-content-catalog.md#signature-equipment). Curious Emporium buys these drops, including your last unequipped copy. [Protect the stack](#protect-inventory) in The Quarters to keep every copy out of sales.

### Emporium equipment above level 10

Curious Emporium stocks one weapon and armor pair at each ten-level milestone from level 20 through level 100. Players of any class and Unaligned characters can buy them at any level and equip them once they meet the level requirement. These tiers are acquired at the Emporium and reuse the existing weapon and armor images.

| Required level | Tier (Sword and Armor) | Attack Power | Defense | Purchase per item | Buyback per item |
| -------------: | ---------------------: | -----------: | ------: | ----------------: | ---------------: |
|             20 |                     +7 |           +9 |     +10 |               300 |              150 |
|             30 |                     +8 |          +12 |     +12 |               420 |              210 |
|             40 |                     +9 |          +15 |     +14 |               540 |              270 |
|             50 |                    +10 |          +18 |     +16 |               660 |              330 |
|             60 |                    +11 |          +21 |     +18 |               780 |              390 |
|             70 |                    +12 |          +24 |     +20 |               900 |              450 |
|             80 |                    +13 |          +27 |     +22 |             1,020 |              510 |
|             90 |                    +14 |          +30 |     +24 |             1,140 |              570 |
|            100 |                    +15 |          +33 |     +26 |             1,260 |              630 |

Starting at level 20, each subsequent ten-level step adds 3 Attack Power to the weapon, 2 Defense to the armor, and 120 gold to each purchase price. Buyback for these tiers stays at half the purchase price. These fixed increments give the solo alpha a predictable upgrade path. Their combat impact and affordability are provisional.

## Protect inventory

Select **Protect** beside an item in The Quarters. A lock and the **Protected** label identify the stack. **Unprotect** makes its spare copies available to sell again. Equipment also offers protection for equipped items, including when the equipped copy is the only one you own.

Protection covers every copy in a stack. It applies to the weapons, armor, accessories, fish, and materials the Emporium buys. Copies added by purchases, fishing, mining, or other rewards inherit the stack’s setting. Protection persists between visits and sessions. Existing and newly acquired stacks start unprotected. If a stack is deleted and later reacquired, its protection starts over. Equip and unequip work normally. Fish can still be used as bait.

## Buy and sell

Curious Emporium opens on **Buy items**. Choose **Sell items** to see what the merchant buys from your inventory. Both views show up to 15 entries per page. A bulk review includes the whole category. Purchase stock is ordered by required level and then price, with items that have no required level listed first. Sale stock is ordered by name. Use **Only show equipment I can use** on Buy to find gear the character can equip now. Affordability is checked at purchase.

Enter quantities on the current page. Blank and zero fields leave items out. With JavaScript, the transaction bar previews the total and **Review items** lets you remove lines. When tab storage is available, Buy and Sell keep separate selections across pages, categories and refreshes during the same sign-in.

Choose **Review purchase** to check every item, quantity, unit price, total and your current gold. The server uses catalog prices and omits items without a purchase price. Review spends nothing. **Edit selection** and **Cancel purchase** invalidate this confirmation. Editing brings together the items you reviewed across pages. Set a quantity to zero to remove it. Items that are no longer available are marked and left out. A separate Buy draft stays available when you return to Buy items.

Going Back leaves the review open. Follow its link under **Pending purchases** to edit or cancel it. **Review separate purchase** starts an independent order, so you can confirm both. If the Buy form expires or your gold changes before review, check the retained quantities and current prices before reviewing again.

Choose **Confirm purchase** within 30 minutes of review and during the same sign-in. A price change in either direction, unavailable stock, permanent item conflict, insufficient gold or an unsafe total or stack prevents the whole purchase. Correct the selection and review again. Success clears only the matching Buy draft.

If the response disappears, retry that confirmation or open **Recent transactions**. You can recover your purchases for seven days after completion, even after signing in again. The receipt shows what you paid at the time. **Your Gold** shows your current balance. Retrying the same order cannot charge or grant twice. Starting a new order for identical items can.

Choose **Review sale** to check your selected quantities across categories. Review spends nothing and reserves no stock. **Confirm sale** sells only those quantities within 30 minutes, during the same sign-in. Back leaves the order under **Pending manual sales**. **Review separate sale** starts another order. **Edit selection** and **Cancel sale** close the old confirmation. Use **Edit selection** to reopen the quantities, including after cancellation. Set unavailable lines to zero or make the items available and review again.

Suppose you review two of ten fish worth two gold each. If the same stack has eight eligible fish when you confirm, six remain. If it has twelve, ten remain. In either case you receive four gold once. A bulk review of all ten would close without selling in either case. Replacing the stack or changing a price also closes the review. When a reopened review has no known refusal reason, it simply says nothing sold. Start a fresh review to try again.

Buyback has its own catalog sell price. The Emporium accepts owned weapons, armor, accessories, fish, and materials with positive sell prices. The Sell tab shows only stacks with at least one sellable copy. An equipped copy stays reserved, and a protected stack is excluded entirely. If a stack becomes protected after you select it, the Emporium declines the entire manual sale and pays no gold. Remove it from **Review items** or unprotect it in The Quarters before trying again. Fishing rods and hooks are permanent and cannot be sold, even after unequipping. Buy shows **Owned** when you already have the rod or hook. You can own one of each distinct piece. Selling checks current quantities, equipped slots, and available gold balance capacity before reducing stacks and crediting the payout together.

Curious Emporium sells a Common Shovel for 30 gold in **Other**. It has no level or class requirement and the Buy view shows **Owned** after purchase. Keep your single permanent Shovel in the Quarters inventory under **Other**. It works from your inventory, with no equipment slot, use action, or durability. It is excluded from individual and bulk buyback. [Mining deposits](ruins.md#mining-deposits)

Choose **Review sale of all weapons** or the corresponding action for your category to check every eligible spare across all pages. **All items** covers every eligible category. The action appears only when there are copies to sell and is disabled if the payout exceeds the gold limit. The review shows each stack, quantity, unit price, proceeds and total. Protected stacks and equipped copies stay with you.

**Confirm sale** completes that exact sale during the same sign-in, within 30 minutes. **Cancel sale** closes it. Back leaves it under **Pending bulk sales**. You can open independent reviews, but none reserves inventory. If the eligible stacks, quantities or prices change, nothing sells. Start a fresh review. A change outside the category is fine. For an oversized selection, narrow the category or sell individual quantities.

A lost response is safe to retry on the same order. Selling a sword for 10 gold takes you from 125 to 135 gold. If you acquire another sword, retrying the first confirmation still shows the original receipt and leaves the new sword alone. Only a new sale pays another 10 gold. **Recent transactions** shows purchases, manual sales and bulk sales together for seven days, including after signing back in.

Bulk sales leave both drafts intact. If your manual Sell selection includes a stack that is now unavailable, protected or too small, use **Review items** to remove that line or change the quantity on its page. The Emporium blocks the entire selection until it is valid.

## Ruins materials

Mining and victories on both floors of The Ruins can award stackable materials. In The Quarters, use the **Materials** filter to see each stack, its description, and its sale price. Materials have no equipment or use actions. The Emporium buys them at the listed price per unit and keeps them out of purchase stock. For example, three Metal Scraps sell for six gold.

The following materials come exclusively from [mineral deposits](ruins.md#mining-deposits). Each has its own image in the [mining catalog](../../src/db/ruins-mining-catalog.ts). Their prices are provisional.

| Material        | Floor | Rarity   | Yield per deposit | Buyback per unit (gold) |
| --------------- | ----: | -------- | ----------------: | ----------------------: |
| Copper Ore      |     1 | Common   |                 2 |                       3 |
| Ferrite Ore     |     1 | Common   |                 2 |                       4 |
| Primal Cobalt   |     2 | Uncommon |                 2 |                       8 |
| Resonant Quartz |     2 | Uncommon |                 1 |                      12 |

The first ten materials below drop from [Floor 1 enemies](ruins.md#victory-loot). [Ordinary Floor 2 enemies](ruins.md#floor-2-ordinary-enemies) also drop Metal Scraps, Frayed Circuitry, Shattered Alloy and Dormant Microchip. The last three come from [Floor 2 special encounters](ruins.md#floor-2-special-encounters). The [seed](../../src/db/seed.ts) uses `material-placeholder.webp` for all thirteen because the [loot catalog](../../src/db/ruins-loot-catalog.ts) supplies no individual images.

| Material              | Rarity   | Buyback (gold) |
| --------------------- | -------- | -------------: |
| Metal Scraps          | Common   |              2 |
| Frayed Circuitry      | Common   |              3 |
| Shattered Alloy       | Common   |              4 |
| Dormant Microchip     | Common   |              6 |
| Enchantment Powder    | Uncommon |              8 |
| Power Cell            | Uncommon |             10 |
| Arcane Residue        | Uncommon |             12 |
| Crystallized Aether   | Rare     |             25 |
| Fractured Energy Core | Rare     |             35 |
| Voidstone Fragment    | Rare     |             50 |
| Phaseglass Shard      | Rare     |             25 |
| Overseer's Ferrite    | Uncommon |             25 |
| Architect's Core      | Rare     |             50 |

## Heal

Sanctum shows current and maximum HP, the cost of the available treatment, the current gold balance, and the projected gold balance if you can afford treatment. A recovery visit from The Driftwater includes a link back to the water before and after treatment.

| Potion          | Maximum HP restored | Purchase (gold) |
| --------------- | ------------------: | --------------: |
| Lesser Potion   |                  10 |               5 |
| Potion          |                  50 |              25 |
| Greater Potion  |                 100 |              50 |
| Superior Potion |                 180 |              90 |
| Supreme Potion  |                 300 |             150 |

Bare maximum HP starts at 25 and grows by 3 per level, reaching 322 at level 100. The two larger potions cover deeper injuries at the existing rate of one gold per two points of healing capacity. All ordinary potions are usable at any level.

The Quarters inventory and aptitude previews, Curious Emporium's Buy view, and Ruins supplies show your healing capacity with current Endurance and eligible gear. When there is a bonus, the display breaks down the total into the item's base capacity and the Endurance bonus. For example, a Lesser Potion shows 12 HP capacity at rank 9, with 10 base and 2 from Endurance. Buyback accepts the categories listed above. Healing potions require positive HP and restore at most the missing amount. The use result reports the actual HP restored, so the same potion restores 3 HP when you are missing 3. Healing and consumption save together. At full HP the potion stays in inventory. Sanctum and revival use their ordinary HP rules and fees.

Revival Potion is a provisional 25-gold Emporium consumable, and each new character starts with one. A defeated character can consume one at zero HP to revive with exactly 1 HP without visiting Sanctum. Living characters cannot use it. The HP change and consumption save together, so a repeated request after revival cannot consume another potion. Revival does not restore an expedition or reverse other defeat consequences.

Sanctum healing is available only while alive. It restores all missing HP for one gold per HP. The update requires enough gold and current matching HP and max HP, so the charge and heal are applied together.

At zero HP, a character must revive through Sanctum or a Revival Potion before healing or using a healing potion. Sanctum revival restores exactly 1 HP and has a provisional flat fee of 10 gold. If the character has fewer than 10 gold, Sanctum takes their remaining gold; with no gold, revival is free. The balance deduction and revival are saved together, and a repeated request cannot charge an already-revived character. Afterward, the character can buy normal Sanctum healing or use a healing potion.

[Equipment rules](../../src/services/inventory/equipment.ts) · [Inventory service](../../src/services/inventory/inventory.ts) · [Category and effect display](../../src/presentation/items.ts) · [Emporium transactions](../../src/services/commerce/emporium.ts) · [Sanctum revival](../../src/services/sanctum.ts) · [Sanctum route](../../src/routes/game/hospital.tsx) · [Transaction tests](../../tests/game-routes.test.ts)

## Fishing tackle and bait

Fishing gear and bait have their own categories in The Quarters and Curious Emporium. Selecting a rod or hook uses the piece you own in that slot. Ordinary fish retain their sale values when selected as bait. The Emporium stocks starter gear separately from the restricted starter recovery action. The Driftwater hosts tackle setup, explicit unequip, and starter recovery. See [The Driftwater](activities.md#the-driftwater) for setup and recovery.

The Emporium **Fish** filter stocks Murkfin, Glassscale, Bog Shrimp, and Frost Goby. These fish share inventory stacks across purchases, catches, sales, and bait use. The **Fishing bait** filter lists dedicated bait. Purchases grant only items. [Catalog, prices, and bait roles](../planning/fishing-v2-content-catalog.md#ordinary-creatures)
