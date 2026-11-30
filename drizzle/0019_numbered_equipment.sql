-- Stage every destination so overlapping tier names cannot collide.
WITH renames(old_name, new_name) AS (
  VALUES
    ('Rusted Sword', 'Sword +1'),
    ('Worn Leather Armor', 'Armor +1'),
    ('Wooden Axe', 'Sword +2'),
    ('Wooden Shield', 'Armor +2'),
    ('Reinforced Sword', 'Sword +3'),
    ('Reinforced Bracers', 'Armor +3'),
    ('Ancient Blade', 'Sword +4'),
    ('Ancient Plate', 'Armor +4'),
    ('Arcane Mace', 'Sword +5'),
    ('Arcane Bulwark', 'Armor +5'),
    ('Corrupt Staff', 'Sword +6'),
    ('Corrupt Armor', 'Armor +6'),
    ('Sword +1', 'Sword +7'),
    ('Armor +1', 'Armor +7'),
    ('Sword +2', 'Sword +8'),
    ('Armor +2', 'Armor +8'),
    ('Sword +3', 'Sword +9'),
    ('Armor +3', 'Armor +9'),
    ('Sword +4', 'Sword +10'),
    ('Armor +4', 'Armor +10'),
    ('Sword +5', 'Sword +11'),
    ('Armor +5', 'Armor +11'),
    ('Sword +6', 'Sword +12'),
    ('Armor +6', 'Armor +12'),
    ('Sword +7', 'Sword +13'),
    ('Armor +7', 'Armor +13'),
    ('Sword +8', 'Sword +14'),
    ('Armor +8', 'Armor +14'),
    ('Sword +9', 'Sword +15'),
    ('Armor +9', 'Armor +15')
)
UPDATE items
SET name = '__drevan_numbered_equipment__:' || renames.new_name
FROM renames
WHERE items.name = renames.old_name;
--> statement-breakpoint
UPDATE items
SET name = substr(name, length('__drevan_numbered_equipment__:') + 1)
WHERE name GLOB '__drevan_numbered_equipment__:*';
