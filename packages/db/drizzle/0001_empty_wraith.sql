CREATE TABLE `document_import_jobs` (
	`id` text PRIMARY KEY NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`file_path` text NOT NULL,
	`file_name` text NOT NULL,
	`file_size` integer NOT NULL,
	`mime_type` text NOT NULL,
	`detected_type` text,
	`detected_category` text,
	`ai_analysis` text,
	`extracted_data` text,
	`suggested_entity_type` text,
	`suggested_entity_id` text,
	`suggested_label` text,
	`suggested_expiry_date` integer,
	`confirmed_entity_type` text,
	`confirmed_entity_id` text,
	`confirmed_category` text,
	`confirmed_label` text,
	`confirmed_expiry_date` integer,
	`resulting_document_id` text,
	`error_message` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_import_jobs_status` ON `document_import_jobs` (`status`);--> statement-breakpoint
ALTER TABLE `leases` ADD `lease_ref` text;--> statement-breakpoint
CREATE UNIQUE INDEX `leases_lease_ref_unique` ON `leases` (`lease_ref`);