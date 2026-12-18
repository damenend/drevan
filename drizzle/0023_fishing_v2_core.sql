CREATE TABLE `fishing_abundance` (
	`user_id` integer NOT NULL,
	`habitat_id` text NOT NULL,
	`day` text NOT NULL,
	`ordinary_catches` integer NOT NULL,
	PRIMARY KEY(`user_id`, `habitat_id`),
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "fishing_abundance_count_check" CHECK(typeof("fishing_abundance"."ordinary_catches") = 'integer' and "fishing_abundance"."ordinary_catches" between 0 and 9007199254740991)
);
--> statement-breakpoint
CREATE TABLE `fishing_state` (
	`user_id` integer PRIMARY KEY NOT NULL,
	`habitat_id` text NOT NULL,
	`rod_id` text NOT NULL,
	`hook_id` text NOT NULL,
	`bait_id` text,
	`revision` integer DEFAULT 0 NOT NULL,
	`latest_receipt` text,
	`pending_hostile_revision` integer,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "fishing_state_revision_check" CHECK(typeof("fishing_state"."revision") = 'integer' and "fishing_state"."revision" between 0 and 9007199254740991),
	CONSTRAINT "fishing_state_receipt_check" CHECK("fishing_state"."latest_receipt" is null or (length("fishing_state"."latest_receipt") <= 2048 and json_valid("fishing_state"."latest_receipt"))),
	CONSTRAINT "fishing_state_pending_hostile_check" CHECK("fishing_state"."pending_hostile_revision" is null or ("fishing_state"."pending_hostile_revision" = "fishing_state"."revision" and json_extract("fishing_state"."latest_receipt", '$.outcome.kind') is 'hostile'))
);
