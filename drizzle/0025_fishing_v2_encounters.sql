CREATE TABLE `fishing_observations` (
	`user_id` integer NOT NULL,
	`revision` integer NOT NULL,
	`creature_id` text NOT NULL,
	`habitat_id` text NOT NULL,
	`status` text NOT NULL,
	`created_at` text,
	`resolved_at` text,
	`setup` text NOT NULL,
	`encounter` text,
	`reward` text,
	PRIMARY KEY(`user_id`, `revision`),
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "fishing_observation_revision_check" CHECK(typeof("fishing_observations"."revision") = 'integer' and "fishing_observations"."revision" between 1 and 9007199254740991),
	CONSTRAINT "fishing_observation_status_check" CHECK(("fishing_observations"."status" = 'pending' and "fishing_observations"."encounter" is not null and "fishing_observations"."resolved_at" is null and "fishing_observations"."reward" is null)
        or ("fishing_observations"."status" in ('released','win','loss','draw') and "fishing_observations"."encounter" is not null and "fishing_observations"."resolved_at" is not null and "fishing_observations"."reward" is not null)
        or ("fishing_observations"."status" = 'sighted' and "fishing_observations"."encounter" is null and "fishing_observations"."resolved_at" is not null and "fishing_observations"."reward" is not null))
);
--> statement-breakpoint
CREATE INDEX `fishing_observation_species_status` ON `fishing_observations` (`user_id`,`creature_id`,`status`);--> statement-breakpoint
CREATE UNIQUE INDEX `fishing_observation_pending_user` ON `fishing_observations` (`user_id`) WHERE "fishing_observations"."status" = 'pending';