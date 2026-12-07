-- Reject invalid legacy values before writing the archive or changing HP.
CREATE TEMP TABLE v2_progression_preflight (
  invalid_rows integer NOT NULL CONSTRAINT v2_progression_requires_safe_integers CHECK (invalid_rows = 0)
);
--> statement-breakpoint
INSERT INTO v2_progression_preflight
SELECT
  (SELECT count(*) FROM users
   WHERE EXISTS (
     SELECT 1 FROM json_each(json_array(
       exp, hp, gold, strength, agility, intellect, fortitude, speed, defense,
       strength_points, agility_points, intellect_points, fortitude_points, speed_points
     )) WHERE type <> 'integer' OR value < 0 OR value > 9007199254740991
   )) +
  (SELECT count(*) FROM items
   WHERE effect IN ('attack_power', 'defense')
     AND (typeof(effect_value) <> 'integer' OR effect_value < 0 OR effect_value > 9007199254740991));
--> statement-breakpoint
DROP TABLE v2_progression_preflight;
--> statement-breakpoint
ALTER TABLE users ADD legacy_unspent_points integer;
--> statement-breakpoint
-- Freeze the old point balance at upgrade and cap current HP without healing.
-- Thresholds match the lifetime XP curve through level 100.
WITH RECURSIVE level_thresholds(level, xp) AS (
  VALUES (1, 0)
  UNION ALL
  SELECT level + 1, xp + 15 * level * (level + 3)
  FROM level_thresholds WHERE level < 100
), player_levels AS MATERIALIZED (
  SELECT id, (SELECT max(level) FROM level_thresholds WHERE xp <= users.exp) AS level
  FROM users
)
UPDATE users
SET legacy_unspent_points = max(0, level - 1
      - strength_points - agility_points - intellect_points - fortitude_points - speed_points),
    hp = min(hp, 25 + 3 * (level - 1))
FROM player_levels
WHERE users.id = player_levels.id;
