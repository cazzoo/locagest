CREATE TABLE `irl_history` (
	`quarter` text PRIMARY KEY NOT NULL,
	`value` real NOT NULL,
	`source` text DEFAULT 'insee' NOT NULL,
	`fetched_at` integer NOT NULL
);
