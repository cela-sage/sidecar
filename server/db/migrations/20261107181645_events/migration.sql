CREATE TABLE `events` (
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`topic` text NOT NULL,
	`key` text,
	`at` text NOT NULL,
	`data` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `events_topic_key` ON `events` (`topic`,`key`);