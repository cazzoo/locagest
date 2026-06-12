CREATE TABLE `tax_proposals` (
	`id` text PRIMARY KEY NOT NULL,
	`year` integer NOT NULL,
	`owner_id` text,
	`type` text NOT NULL,
	`priority` text DEFAULT 'medium' NOT NULL,
	`title` text NOT NULL,
	`description` text NOT NULL,
	`potential_saving` integer DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`snoozed_until_year` integer,
	`action_type` text,
	`action_payload` text,
	`dismissed_at` integer,
	`dismissed_by` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
CREATE INDEX `idx_tax_proposals_year` ON `tax_proposals` (`year`);
CREATE INDEX `idx_tax_proposals_status` ON `tax_proposals` (`status`);
CREATE INDEX `idx_tax_proposals_owner` ON `tax_proposals` (`owner_id`);
