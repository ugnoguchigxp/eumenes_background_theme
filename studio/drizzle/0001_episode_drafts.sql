ALTER TABLE `works` ADD `episode` text;--> statement-breakpoint
ALTER TABLE `works` ADD `draft` integer DEFAULT false NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `works_episode_unique` ON `works` (`episode`);