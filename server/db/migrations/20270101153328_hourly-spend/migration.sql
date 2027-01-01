CREATE TABLE `spend_files` (
	`file` text PRIMARY KEY,
	`offset` integer NOT NULL,
	`pace` text
);
--> statement-breakpoint
CREATE TABLE `spend_hours` (
	`hour` integer NOT NULL,
	`conversation` text NOT NULL,
	`model` text NOT NULL,
	`output` integer NOT NULL,
	`input` integer NOT NULL,
	`written_short` integer NOT NULL,
	`written_long` integer NOT NULL,
	`cache_reads` integer NOT NULL,
	`usd` real,
	`worked_ms` integer NOT NULL,
	`project` text,
	`team` text,
	`ticket` text,
	`replies` blob NOT NULL,
	CONSTRAINT `spend_hours_pk` PRIMARY KEY(`hour`, `conversation`, `model`)
);
