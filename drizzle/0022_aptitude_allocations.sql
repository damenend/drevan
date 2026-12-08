ALTER TABLE `users` ADD COLUMN `aptitude_luck` integer DEFAULT 0 NOT NULL
  CONSTRAINT `users_aptitude_luck_check` CHECK (typeof(`aptitude_luck`) = 'integer' AND `aptitude_luck` BETWEEN 0 AND 40);
--> statement-breakpoint
ALTER TABLE `users` ADD COLUMN `aptitude_dexterity` integer DEFAULT 0 NOT NULL
  CONSTRAINT `users_aptitude_dexterity_check` CHECK (typeof(`aptitude_dexterity`) = 'integer' AND `aptitude_dexterity` BETWEEN 0 AND 40);
--> statement-breakpoint
ALTER TABLE `users` ADD COLUMN `aptitude_endurance` integer DEFAULT 0 NOT NULL
  CONSTRAINT `users_aptitude_endurance_check` CHECK (typeof(`aptitude_endurance`) = 'integer' AND `aptitude_endurance` BETWEEN 0 AND 40);
--> statement-breakpoint
ALTER TABLE `users` ADD COLUMN `aptitude_revision` integer DEFAULT 0 NOT NULL
  CONSTRAINT `users_aptitude_revision_check` CHECK (typeof(`aptitude_revision`) = 'integer' AND `aptitude_revision` BETWEEN 0 AND 9007199254740991);
