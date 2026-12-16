CREATE TABLE `file_parts` (
	`key` text NOT NULL,
	`part` integer NOT NULL,
	`size_bytes` integer NOT NULL,
	`data` blob NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	PRIMARY KEY(`key`, `part`)
);
