CREATE TABLE `__new_fishing_state` (
	`user_id` integer PRIMARY KEY NOT NULL,
	`habitat_id` text,
	`rod_id` text,
	`hook_id` text,
	`bait_id` text,
	`revision` integer DEFAULT 0 NOT NULL,
	`latest_receipt` text,
	`pending_hostile_revision` integer,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "fishing_state_revision_check" CHECK(typeof("__new_fishing_state"."revision") = 'integer' and "__new_fishing_state"."revision" between 0 and 9007199254740991),
	CONSTRAINT "fishing_state_receipt_check" CHECK("__new_fishing_state"."latest_receipt" is null or (length("__new_fishing_state"."latest_receipt") <= 2048 and json_valid("__new_fishing_state"."latest_receipt"))),
	CONSTRAINT "fishing_state_pending_hostile_check" CHECK("__new_fishing_state"."pending_hostile_revision" is null or ("__new_fishing_state"."pending_hostile_revision" = "__new_fishing_state"."revision" and json_extract("__new_fishing_state"."latest_receipt", '$.outcome.kind') is 'hostile'))
);
--> statement-breakpoint
INSERT INTO `__new_fishing_state`("user_id", "habitat_id", "rod_id", "hook_id", "bait_id", "revision", "latest_receipt", "pending_hostile_revision") SELECT "user_id", "habitat_id", "rod_id", "hook_id", "bait_id", "revision", "latest_receipt", "pending_hostile_revision" FROM `fishing_state`;--> statement-breakpoint
DROP TABLE `fishing_state`;--> statement-breakpoint
ALTER TABLE `__new_fishing_state` RENAME TO `fishing_state`;--> statement-breakpoint
ALTER TABLE `items` ADD `fishing_key` text;--> statement-breakpoint
CREATE UNIQUE INDEX `items_fishing_key_unique` ON `items` (`fishing_key`);