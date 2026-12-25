CREATE TABLE `versions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`work_id` text NOT NULL,
	`parent_id` integer,
	`work` text NOT NULL,
	`by` text NOT NULL,
	`says` text NOT NULL,
	`key` text,
	`made_at` text NOT NULL,
	FOREIGN KEY (`work_id`) REFERENCES `works`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `versions_work_id` ON `versions` (`work_id`);--> statement-breakpoint
CREATE INDEX `versions_parent_id` ON `versions` (`parent_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `versions_key` ON `versions` (`work_id`,`key`);--> statement-breakpoint
CREATE TABLE `works` (
	`id` text PRIMARY KEY NOT NULL,
	`head` integer NOT NULL,
	`revision` integer NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
