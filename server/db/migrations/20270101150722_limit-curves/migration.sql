CREATE TABLE `limit_curves` (
	`started_at` integer NOT NULL,
	`kind` text NOT NULL,
	`model` text NOT NULL,
	`ends_at` integer NOT NULL,
	`account` text,
	`percent_used` real NOT NULL,
	`marks` text NOT NULL,
	CONSTRAINT `limit_curves_pk` PRIMARY KEY(`started_at`, `kind`, `model`)
);
