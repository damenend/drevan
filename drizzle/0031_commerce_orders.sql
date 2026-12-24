CREATE TABLE `commerce_orders` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` integer NOT NULL,
	`operation` text NOT NULL,
	`sign_in` text NOT NULL,
	`status` text NOT NULL,
	`reviewed_at` integer NOT NULL,
	`completed_at` integer,
	`expires_at` integer NOT NULL,
	`snapshot` text NOT NULL,
	`isolated` integer DEFAULT false NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "commerce_identity" CHECK(length("commerce_orders"."id") = 32 AND length("commerce_orders"."sign_in") = 64 AND length("commerce_orders"."operation") > 0),
	CONSTRAINT "commerce_state" CHECK("commerce_orders"."status" IN ('pending','completed','cancelled','rejected') AND ("commerce_orders"."status" = 'completed') = ("commerce_orders"."completed_at" IS NOT NULL) AND "commerce_orders"."expires_at" > "commerce_orders"."reviewed_at" AND "commerce_orders"."isolated" IN (0,1)),
	CONSTRAINT "commerce_size" CHECK(length(cast("commerce_orders"."snapshot" as blob)) BETWEEN 1 AND 65536)
);
--> statement-breakpoint
CREATE INDEX `commerce_history` ON `commerce_orders` (`user_id`,`operation`,`status`,`completed_at`,`id`);--> statement-breakpoint
CREATE INDEX `commerce_expiry` ON `commerce_orders` (`isolated`,`expires_at`);