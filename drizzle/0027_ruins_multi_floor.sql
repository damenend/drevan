CREATE TABLE `ruins_floor_unlocks` (
	`user_id` integer NOT NULL,
	`floor_id` text NOT NULL,
	PRIMARY KEY(`user_id`, `floor_id`),
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
-- Keep this check and the backfill in Drizzle's migration transaction.
CREATE TEMP TABLE ruins_upgrade_guard (
  valid INTEGER NOT NULL CONSTRAINT ruins_upgrade_requires_valid_floor_one_save CHECK (valid = 1)
);
--> statement-breakpoint
INSERT INTO ruins_upgrade_guard
SELECT 0 FROM users
WHERE ruins_tile IS NOT NULL AND (
  typeof(ruins_tile) <> 'integer' OR ruins_tile NOT BETWEEN 0 AND 48
  OR typeof(ruins_revision) <> 'integer' OR ruins_revision NOT BETWEEN 0 AND 9007199254740990
  OR CASE WHEN ruins_explored_tiles IS NULL THEN 0 WHEN NOT json_valid(ruins_explored_tiles) THEN 1
    ELSE json_type(ruins_explored_tiles) NOT IN ('null', 'array') END
  OR CASE WHEN ruins_enemies IS NULL THEN 0 WHEN NOT json_valid(ruins_enemies) THEN 1
    ELSE json_type(ruins_enemies) NOT IN ('null', 'array') END
  OR CASE WHEN ruins_discoveries IS NULL THEN 0 WHEN NOT json_valid(ruins_discoveries) THEN 1
    ELSE json_type(ruins_discoveries) NOT IN ('null', 'array') END
  OR CASE WHEN ruins_stats IS NULL THEN 0 WHEN NOT json_valid(ruins_stats) THEN 1
    ELSE json_type(ruins_stats) NOT IN ('null', 'object') END
);
--> statement-breakpoint
INSERT INTO ruins_upgrade_guard
SELECT 0 FROM users AS u WHERE u.ruins_tile IS NOT NULL AND (
  EXISTS (
    SELECT 1 FROM json_each(u.ruins_explored_tiles)
    WHERE (type <> 'null' OR key IS NOT NULL)
      AND (type <> 'integer' OR value NOT BETWEEN 0 AND 48)
  )
  OR EXISTS (
    SELECT 1 FROM json_each(u.ruins_enemies) AS enemy
    WHERE CASE WHEN enemy.type = 'null' AND enemy.key IS NULL THEN 0
      WHEN enemy.type <> 'object' THEN 1 ELSE
        json_type(enemy.value, '$.tile') IS NOT 'integer'
        OR json_extract(enemy.value, '$.tile') NOT BETWEEN 0 AND 48
        OR json_extract(enemy.value, '$.tile') IN (0, 2)
        OR COALESCE(json_extract(enemy.value, '$.enemyId'), '') NOT IN
          ('vault-scavenger', 'fractured-sentinel', 'alloy-warden')
      END
  )
  OR EXISTS (
    SELECT 1 FROM json_each(u.ruins_discoveries) AS discovery
    WHERE CASE WHEN discovery.type = 'null' AND discovery.key IS NULL THEN 0
      WHEN discovery.type <> 'object' THEN 1 ELSE
        json_type(discovery.value, '$.tile') IS NOT 'integer'
        OR json_extract(discovery.value, '$.tile') NOT BETWEEN 0 AND 48
        OR json_extract(discovery.value, '$.tile') IN (0, 2)
        OR COALESCE(json_extract(discovery.value, '$.id'), '') NOT IN ('gold-cache', 'potion-cache')
        OR COALESCE(json_type(discovery.value, '$.claimed'), '') NOT IN ('true', 'false')
      END
  )
);
--> statement-breakpoint
INSERT INTO ruins_upgrade_guard
SELECT 0 FROM users AS u WHERE u.ruins_tile IS NOT NULL AND (
  EXISTS (
    SELECT json_extract(value, '$.tile')
    FROM (
      SELECT value FROM json_each(u.ruins_enemies) WHERE type = 'object'
      UNION ALL
      SELECT value FROM json_each(u.ruins_discoveries) WHERE type = 'object'
    )
    GROUP BY 1 HAVING count(*) > 1
  )
  OR EXISTS (
    SELECT json_extract(value, '$.id') FROM json_each(u.ruins_discoveries)
    WHERE type = 'object' GROUP BY 1 HAVING count(*) > 1
  )
  OR (json_type(u.ruins_stats) = 'object' AND (
    EXISTS (
      SELECT 1 FROM json_each(json_array(
        'goldAcquired', 'xpGained', 'levelsGained', 'enemiesEncountered',
        'enemiesDefeated', 'discoveriesMade', 'hpLost'
      )) AS counter
      WHERE json_type(u.ruins_stats, '$.' || counter.value) IS NOT 'integer'
        OR json_extract(u.ruins_stats, '$.' || counter.value) NOT BETWEEN 0 AND 9007199254740991
    )
    OR json_type(u.ruins_stats, '$.itemsAcquired') IS NOT 'array'
    OR json_type(u.ruins_stats, '$.consumablesUsed') IS NOT 'array'
    OR COALESCE(json_type(u.ruins_stats, '$.clearBonus'), 'null') NOT IN ('null', 'object')
  ))
);
--> statement-breakpoint
-- Validate each saved item snapshot against the legacy RuinsSummaryItem shape.
INSERT INTO ruins_upgrade_guard
SELECT 0 FROM users AS u WHERE u.ruins_tile IS NOT NULL AND (
  (json_type(u.ruins_stats, '$.clearBonus') = 'object' AND (
    json_type(u.ruins_stats, '$.clearBonus.gold') IS NOT 'integer'
    OR json_extract(u.ruins_stats, '$.clearBonus.gold') NOT BETWEEN 0 AND 9007199254740991
    OR json_type(u.ruins_stats, '$.clearBonus.xp') IS NOT 'integer'
    OR json_extract(u.ruins_stats, '$.clearBonus.xp') NOT BETWEEN 0 AND 9007199254740991
  ))
  OR EXISTS (
    SELECT 1 FROM (
      SELECT type, value FROM json_each(u.ruins_stats, '$.itemsAcquired')
      UNION ALL
      SELECT type, value FROM json_each(u.ruins_stats, '$.consumablesUsed')
      UNION ALL
      SELECT type, value FROM json_each(u.ruins_stats, '$.clearBonus') WHERE key = 'potion'
    ) AS item
    WHERE CASE WHEN item.type <> 'object' THEN 1 ELSE
      json_type(item.value, '$.id') IS NOT 'integer'
      OR json_extract(item.value, '$.id') NOT BETWEEN 1 AND 9007199254740991
      OR json_type(item.value, '$.name') IS NOT 'text'
      OR COALESCE(json_type(item.value, '$.image'), '') NOT IN ('text', 'null')
      OR json_type(item.value, '$.quantity') IS NOT 'integer'
      OR json_extract(item.value, '$.quantity') NOT BETWEEN 1 AND 9007199254740991
      OR (json_type(item.value, '$.rarity') IS NOT NULL AND
        COALESCE(json_extract(item.value, '$.rarity'), '') NOT IN
          ('common', 'uncommon', 'rare', 'epic', 'legendary'))
    END
  )
);
--> statement-breakpoint
DROP TABLE ruins_upgrade_guard;
--> statement-breakpoint
ALTER TABLE users ADD COLUMN ruins_state text;
--> statement-breakpoint
INSERT INTO ruins_floor_unlocks (user_id, floor_id)
SELECT u.id, 'floor-2' FROM users AS u
WHERE u.ruins_tile IS NOT NULL AND (
  u.ruins_tile = 2 OR EXISTS (
    SELECT 1 FROM json_each(u.ruins_explored_tiles) WHERE type = 'integer' AND value = 2
  )
);
--> statement-breakpoint
UPDATE users
SET ruins_state = json_object(
  'version', 1,
  'currentFloor', 'floor-1',
  'floors', json_array(json_object(
    'floorId', 'floor-1',
    'definitionVersion', 1,
    'explored', json(CASE
      WHEN json_type(ruins_explored_tiles) IS NOT 'array'
        THEN CASE WHEN ruins_tile = 0 THEN '[0]' ELSE json_array(ruins_tile, 0) END
      WHEN EXISTS (SELECT 1 FROM json_each(ruins_explored_tiles) WHERE value = 0)
        THEN ruins_explored_tiles
      ELSE json_insert(ruins_explored_tiles, '$[#]', 0) END),
    'enemies', json(CASE WHEN json_type(ruins_enemies) = 'array'
      THEN ruins_enemies ELSE '[]' END),
    'discoveries', json(CASE WHEN json_type(ruins_discoveries) = 'array'
      THEN ruins_discoveries ELSE '[]' END),
    'completed', json(CASE WHEN json_type(ruins_stats, '$.clearBonus') = 'object'
      THEN 'true' ELSE 'false' END)
  ))
)
WHERE ruins_tile IS NOT NULL;
--> statement-breakpoint
-- A saved bonus can contain explicit nulls, such as a potion without an image.
UPDATE users
SET ruins_state = CASE WHEN json_type(ruins_stats, '$.clearBonus') = 'object'
  THEN json_set(ruins_state, '$.floors[0].clearBonus', json_extract(ruins_stats, '$.clearBonus'))
  ELSE ruins_state END,
ruins_stats = CASE WHEN json_type(ruins_stats) = 'object'
  THEN json_remove(ruins_stats, '$.clearBonus') ELSE NULL END
WHERE ruins_tile IS NOT NULL;
--> statement-breakpoint
ALTER TABLE users DROP COLUMN ruins_enemy_pending;
--> statement-breakpoint
ALTER TABLE users DROP COLUMN ruins_discoveries;
--> statement-breakpoint
ALTER TABLE users DROP COLUMN ruins_enemies;
--> statement-breakpoint
ALTER TABLE users DROP COLUMN ruins_explored_tiles;
