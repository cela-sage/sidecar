CREATE TABLE `documents` (
	`kind` text NOT NULL,
	`key` text NOT NULL,
	`at` integer NOT NULL,
	`value` text NOT NULL,
	CONSTRAINT `documents_pk` PRIMARY KEY(`kind`, `key`)
);
--> statement-breakpoint
CREATE TABLE `entries` (
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`stream` text NOT NULL,
	`at` text NOT NULL,
	`body` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `entries_stream_id` ON `entries` (`stream`,`id`);