CREATE TABLE `ruins_boss_victories` (
	`user_id` integer NOT NULL,
	`boss_id` text NOT NULL,
	PRIMARY KEY(`user_id`, `boss_id`),
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
