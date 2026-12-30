CREATE TABLE `crafting_goals` (
	`user_id` integer PRIMARY KEY NOT NULL,
	`recipe_key` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
