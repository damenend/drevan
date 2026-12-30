CREATE TABLE `crafting_reviews` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` integer NOT NULL,
	`sign_in` text NOT NULL,
	`status` text NOT NULL,
	`reviewed_at` integer NOT NULL,
	`completed_at` integer,
	`expires_at` integer NOT NULL,
	`snapshot` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "crafting_reviews_identity" CHECK(length("crafting_reviews"."id") = 32 AND length("crafting_reviews"."sign_in") = 64),
	CONSTRAINT "crafting_reviews_state" CHECK("crafting_reviews"."status" IN ('pending','completed','cancelled','rejected') AND ("crafting_reviews"."status" = 'completed') = ("crafting_reviews"."completed_at" IS NOT NULL) AND "crafting_reviews"."expires_at" > "crafting_reviews"."reviewed_at"),
	CONSTRAINT "crafting_reviews_size" CHECK(length(cast("crafting_reviews"."snapshot" as blob)) BETWEEN 1 AND 65536)
);
--> statement-breakpoint
CREATE INDEX `crafting_reviews_expiry` ON `crafting_reviews` (`expires_at`);