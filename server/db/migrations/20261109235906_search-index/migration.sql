CREATE TABLE `search_docs` (
	`row` integer PRIMARY KEY AUTOINCREMENT,
	`id` text NOT NULL UNIQUE,
	`kind` text NOT NULL,
	`slug` text,
	`root` text,
	`by` text,
	`who` text,
	`to` text,
	`whom` text,
	`at` text,
	`digest` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `search_docs_kind_slug` ON `search_docs` (`kind`,`slug`);--> statement-breakpoint
CREATE INDEX `search_docs_root` ON `search_docs` (`root`);--> statement-breakpoint
CREATE VIRTUAL TABLE `search_fts` USING fts5(title, names, body, tokenize = 'porter unicode61');