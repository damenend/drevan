ALTER TABLE `items` ADD `required_class` text;--> statement-breakpoint
ALTER TABLE `items` ADD `rarity` text;--> statement-breakpoint
ALTER TABLE `users` ADD `equipped_accessory_id` integer;
--> statement-breakpoint
UPDATE items
SET rarity = CASE
  WHEN type IN ('weapon', 'armor') THEN 'common'
  WHEN type = 'material' AND name IN ('Metal Scraps', 'Frayed Circuitry', 'Shattered Alloy', 'Dormant Microchip') THEN 'common'
  WHEN type = 'material' AND name IN ('Enchantment Powder', 'Power Cell', 'Arcane Residue') THEN 'uncommon'
  WHEN type = 'material' AND name IN ('Crystallized Aether', 'Fractured Energy Core', 'Voidstone Fragment') THEN 'rare'
  ELSE NULL
END
WHERE type IN ('weapon', 'armor', 'material');
