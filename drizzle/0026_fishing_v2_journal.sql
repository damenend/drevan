CREATE TABLE `fishing_catch_observations` (
	`user_id` integer NOT NULL,
	`creature_id` text NOT NULL,
	`habitat_id` text NOT NULL,
	`rod_id` text NOT NULL,
	`hook_id` text NOT NULL,
	`bait_key` text NOT NULL,
	`catch_count` integer NOT NULL,
	`first_caught_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `creature_id`, `habitat_id`, `rod_id`, `hook_id`, `bait_key`),
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "fishing_catch_observation_count_check" CHECK(typeof("fishing_catch_observations"."catch_count") = 'integer' and "fishing_catch_observations"."catch_count" between 1 and 9007199254740991)
);
