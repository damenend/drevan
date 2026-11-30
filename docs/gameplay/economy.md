# Inventory and economy

Prepare in The Quarters, trade at Curious Emporium, and restore missing HP at Sanctum. The [seed catalog](../../src/db/seed.ts) supplies current item effects and prices. Gameplay can grant items that the shop does not sell.

## Items and equipment

Inventory keeps one stack per player and item. Actions require positive owned quantity. Equipping reserves one copy in the matching weapon or armor slot. The Quarters shows that copy under Equipment and counts spares in Inventory. Effective stats include the bonuses of owned gear in the correct slots. Equipment changes preserve base stats. Rusted Sword grants +1 Attack Power and Worn Leather Armor grants +3 Defense.

The Quarters filters available items by Equipment, Weapons, Armor, Consumables, Fish, Materials, or Other. Missing or unknown `category` values show all. Use, Equip, and Unequip retain the selected category on redirect.

### Ruins equipment

[Floor 1 victories](ruins.md#victory-loot) can award Wooden, Reinforced, and Ancient equipment. Shields and bracers use the armor slot. The shared prefixes indicate intended progression. Each item defines its own fixed modifier and buyback price in the [Ruins catalog](../../src/db/ruins-loot-catalog.ts).

| Tier       | Weapon           | Attack Power | Armor              | Defense | Buyback (gold) | Required level |
| ---------- | ---------------- | -----------: | ------------------ | ------: | -------------: | -------------: |
| Wooden     | Wooden Axe       |           +2 | Wooden Shield      |      +4 |             15 |              2 |
| Reinforced | Reinforced Sword |           +3 | Reinforced Bracers |      +5 |             25 |              4 |
| Ancient    | Ancient Blade    |           +4 | Ancient Plate      |      +6 |             40 |              6 |
| Arcane     | Arcane Mace      |           +5 | Arcane Bulwark     |      +7 |             60 |              8 |
| Corrupt    | Corrupt Staff    |           +6 | Corrupt Armor      |      +8 |             90 |             10 |

Armor starts one point above Worn Leather Armor and increases by one point per tier. A player can own or sell equipment above their level, but must reach its required level before equipping it. New weapons use the Rusted Sword image and new armor uses the Worn Leather Armor image until individual art is ready. Curious Emporium stocks all ten items at provisional purchase prices of 30, 50, 80, 120, and 180 gold per piece, from Wooden through Corrupt. Arcane and Corrupt gear are currently shop purchases. Modifiers, payouts, and drop rates are provisional pending dedicated balance playtesting.

Catalog seeding clears an equipped slot when a newly applied requirement exceeds the player's current level. The item remains in inventory.

### Emporium equipment above level 10

Curious Emporium stocks one weapon and armor pair at each ten-level milestone from level 20 through level 100. Players of any class and Unaligned characters can buy them at any level and equip them once they meet the level requirement. These tiers are acquired at the Emporium and reuse the existing weapon and armor images.

| Required level | Tier (Sword and Armor) | Attack Power | Defense | Purchase per item | Buyback per item |
| -------------: | ---------------------: | -----------: | ------: | ----------------: | ---------------: |
|             20 |                     +1 |           +9 |     +10 |               300 |              150 |
|             30 |                     +2 |          +12 |     +12 |               420 |              210 |
|             40 |                     +3 |          +15 |     +14 |               540 |              270 |
|             50 |                     +4 |          +18 |     +16 |               660 |              330 |
|             60 |                     +5 |          +21 |     +18 |               780 |              390 |
|             70 |                     +6 |          +24 |     +20 |               900 |              450 |
|             80 |                     +7 |          +27 |     +22 |             1,020 |              510 |
|             90 |                     +8 |          +30 |     +24 |             1,140 |              570 |
|            100 |                     +9 |          +33 |     +26 |             1,260 |              630 |

Each ten-level step from the Corrupt pair adds 3 Attack Power to the weapon, 2 Defense to the armor, and 120 gold to each purchase price. Buyback stays at half the purchase price. These fixed increments give the solo alpha a predictable upgrade path. Their combat impact and affordability are provisional.

## Buy and sell

Use the purchase category links to browse all items, equipment, weapons, armor, or consumables. Purchase lists show items without a level requirement first, then items in ascending required-level order. Lower prices come first within each group. Changing categories opens a fresh purchase form. Checkout returns to the selected category. Use **All items** to buy from several categories in one checkout.

The Emporium uses server-side catalog prices. A null purchase price keeps the item off the purchase list. A blank quantity counts as zero. Purchases read current prices, balance, and owned counts, then deduct gold and add inventory in one transaction. Reject totals or stacks outside JavaScript's safe integer range and show the result after redirect.

With JavaScript enabled, the Purchase button shows the cost and the manual sale form shows the payout. Each form requires valid quantities and at least one positive quantity to enable its button. The purchase cost must fit the available balance, and a sale must keep the resulting balance within the gold limit. Both forms can be submitted without JavaScript. The server checks current prices, quantities, and gold at checkout.

Buyback has its own catalog sell price. The Emporium accepts owned weapons, armor, fish, and materials with positive sell prices. An equipped copy stays reserved. Selling checks current quantities, equipped slots, and available gold balance capacity before reducing stacks and crediting the payout together.

Use **Sell all for {amount} gold** to sell every eligible spare copy in one action, regardless of the quantities entered for a manual sale. The total shown on the button uses the available quantities and buyback prices on the page. The Emporium checks the current inventory and prices again at submission and credits one payout. The button is disabled when the payout would exceed the gold limit. If the balance changes before submission and the payout no longer fits, the entire sale is declined.

## Ruins materials

[Floor 1 victories](ruins.md#victory-loot) can award stackable materials. In The Quarters, use the **Materials** filter to see each stack, its description, and its sale price. Materials have no equipment or use actions. The Emporium buys them at the listed price per unit and keeps them out of purchase stock. For example, three Metal Scraps sell for six gold.

Rarities are provisional design labels. The game uses the same inventory rules and shared placeholder icon for all ten materials. Individual icons can be assigned in the [material catalog](../../src/db/ruins-loot-catalog.ts). Fractured Energy Core currently serves as a sellable material. Relic identification and economic balancing remain future work.

| Material              | Design rarity | Buyback (gold) | Description                                                                                                                                             |
| --------------------- | ------------- | -------------: | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Metal Scraps          | Common        |              2 | Twisted remnants of machinery from an age long forgotten. Still worth something to the right merchant.                                                  |
| Frayed Circuitry      | Common        |              3 | A tangled collection of conductive filaments. Whatever they once powered is unlikely to power anything again.                                           |
| Shattered Alloy       | Common        |              4 | Fragments of an exceptionally durable alloy. Apparently, not durable enough.                                                                            |
| Dormant Microchip     | Common        |              5 | A small component bearing microscopic inscriptions. Its original function remains a subject of considerable debate.                                     |
| Enchantment Powder    | Uncommon      |              8 | Fine particles that retain traces of arcane energy. Handle with care and refrain from inhaling.                                                         |
| Power Cell            | Uncommon      |             10 | A compact energy vessel recovered from old-world machinery. A faint hum suggests it has not entirely exhausted its charge.                              |
| Arcane Residue        | Uncommon      |             12 | A viscous substance left behind by unstable magical reactions. It occasionally moves against gravity.                                                   |
| Crystallized Aether   | Rare          |             25 | Arcane energy condensed into a remarkably stable crystalline form. Its light persists even in absolute darkness.                                        |
| Fractured Energy Core | Rare          |             35 | The damaged heart of an ancient machine. Despite its fractured casing, something within continues to pulse.                                             |
| Voidstone Fragment    | Rare          |             50 | A fragment of matter whose origin defies conventional explanation. Prolonged observation produces the unsettling sensation of being observed in return. |

## Heal

| Potion          | Maximum HP restored | Purchase (gold) |
| --------------- | ------------------: | --------------: |
| Lesser Potion   |                  10 |               5 |
| Potion          |                  50 |              25 |
| Greater Potion  |                 100 |              50 |
| Superior Potion |                 180 |              90 |
| Supreme Potion  |                 300 |             150 |

With starting Fortitude 5, maximum HP is 25. At level 100 the 99 earned points give an ordinary range of 25 to 322 maximum HP, depending on Fortitude investment. The two larger potions cover deeper injuries at the existing rate of one gold per two points of healing capacity. All ordinary potions are usable at any level.

Healing potions require positive HP and restore at most the missing amount, including while exploring The Ruins. Healing and consumption save together. At full HP the potion stays in inventory.

Revival Potion is a provisional 25-gold Emporium consumable, and each new character starts with one. A defeated character can consume one at zero HP to revive with exactly 1 HP without visiting Sanctum. Living characters cannot use it. The HP change and consumption save together, so a repeated request after revival cannot consume another potion. Revival does not restore an expedition or reverse other defeat consequences.

Sanctum healing is available only while alive. It restores all missing HP for one gold per HP. The update requires enough gold and current matching HP and max HP, so the charge and heal are applied together.

At zero HP, a character must revive through Sanctum or a Revival Potion before healing or using a healing potion. Sanctum revival restores exactly 1 HP and has a provisional flat fee of 10 gold. If the character has fewer than 10 gold, Sanctum takes their remaining gold; with no gold, revival is free. The balance deduction and revival are saved together, and a repeated request cannot charge an already-revived character. Afterward, the character can buy normal Sanctum healing or use a healing potion.

[Equipment rules](../../src/services/equipment.ts) · [Inventory service](../../src/services/inventory.ts) · [Category and effect display](../../src/presentation/items.ts) · [Emporium transactions](../../src/services/emporium.ts) · [Sanctum revival](../../src/services/sanctum.ts) · [Sanctum route](../../src/routes/game/hospital.tsx) · [Transaction tests](../../tests/game-routes.test.ts)
