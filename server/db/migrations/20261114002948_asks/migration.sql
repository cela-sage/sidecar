CREATE TABLE `asks` (
	`id` text PRIMARY KEY,
	`kind` text NOT NULL,
	`slug` text,
	`state` text NOT NULL,
	`at` text NOT NULL,
	`closed` text,
	`body` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `asks_state_kind` ON `asks` (`state`,`kind`);--> statement-breakpoint
CREATE INDEX `asks_closed` ON `asks` (`closed`);