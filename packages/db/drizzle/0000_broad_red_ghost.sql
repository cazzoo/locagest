CREATE TABLE `ai_conversations` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`title` text,
	`context_type` text,
	`context_entity_type` text,
	`context_entity_id` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `ai_messages` (
	`id` text PRIMARY KEY NOT NULL,
	`conversation_id` text NOT NULL,
	`role` text NOT NULL,
	`content` text NOT NULL,
	`model` text,
	`tokens_used` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`conversation_id`) REFERENCES `ai_conversations`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `charges` (
	`id` text PRIMARY KEY NOT NULL,
	`property_id` text NOT NULL,
	`lease_id` text,
	`category` text NOT NULL,
	`description` text NOT NULL,
	`amount` integer NOT NULL,
	`date` integer NOT NULL,
	`is_deductible` integer DEFAULT false NOT NULL,
	`is_recurring` integer DEFAULT false NOT NULL,
	`recurrence_period` text,
	`document_path` text,
	`paid_by` text,
	`notes` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`property_id`) REFERENCES `properties`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`lease_id`) REFERENCES `leases`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_charges_property` ON `charges` (`property_id`);--> statement-breakpoint
CREATE TABLE `documents` (
	`id` text PRIMARY KEY NOT NULL,
	`entity_type` text NOT NULL,
	`entity_id` text NOT NULL,
	`category` text NOT NULL,
	`label` text NOT NULL,
	`file_path` text NOT NULL,
	`file_name` text NOT NULL,
	`file_size` integer NOT NULL,
	`mime_type` text NOT NULL,
	`expiry_date` integer,
	`status` text DEFAULT 'valid' NOT NULL,
	`requested_at` integer,
	`received_at` integer,
	`notes` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_documents_entity` ON `documents` (`entity_type`,`entity_id`);--> statement-breakpoint
CREATE INDEX `idx_documents_expiry` ON `documents` (`expiry_date`);--> statement-breakpoint
CREATE INDEX `idx_documents_status` ON `documents` (`status`);--> statement-breakpoint
CREATE TABLE `inventories` (
	`id` text PRIMARY KEY NOT NULL,
	`lease_id` text NOT NULL,
	`type` text NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`date` integer,
	`conducted_by` text,
	`property_condition` text,
	`general_notes` text,
	`landlord_signature` text,
	`tenant_signature` text,
	`signed_at` integer,
	`pdf_path` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`lease_id`) REFERENCES `leases`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `inventory_attachments` (
	`id` text PRIMARY KEY NOT NULL,
	`inventory_id` text NOT NULL,
	`room_id` text,
	`file_path` text NOT NULL,
	`file_name` text NOT NULL,
	`file_size` integer NOT NULL,
	`mime_type` text NOT NULL,
	`caption` text,
	`taken_at` integer,
	FOREIGN KEY (`inventory_id`) REFERENCES `inventories`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`room_id`) REFERENCES `inventory_rooms`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `inventory_items` (
	`id` text PRIMARY KEY NOT NULL,
	`room_id` text NOT NULL,
	`item_name` text NOT NULL,
	`item_type` text NOT NULL,
	`condition` text NOT NULL,
	`description` text,
	`photo_paths` text,
	`requires_repair` integer DEFAULT false NOT NULL,
	`repair_estimate` integer,
	`notes` text,
	`sort_order` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`room_id`) REFERENCES `inventory_rooms`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `inventory_rooms` (
	`id` text PRIMARY KEY NOT NULL,
	`inventory_id` text NOT NULL,
	`room_name` text NOT NULL,
	`room_type` text NOT NULL,
	`overall_condition` text,
	`notes` text,
	`sort_order` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`inventory_id`) REFERENCES `inventories`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `lease_documents` (
	`id` text PRIMARY KEY NOT NULL,
	`lease_id` text NOT NULL,
	`type` text NOT NULL,
	`file_path` text NOT NULL,
	`file_name` text NOT NULL,
	`file_size` integer NOT NULL,
	`mime_type` text NOT NULL,
	`uploaded_at` integer NOT NULL,
	FOREIGN KEY (`lease_id`) REFERENCES `leases`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `leases` (
	`id` text PRIMARY KEY NOT NULL,
	`property_id` text NOT NULL,
	`tenant_id` text NOT NULL,
	`type` text DEFAULT 'residential' NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`start_date` integer NOT NULL,
	`end_date` integer,
	`rent_amount` integer NOT NULL,
	`charges_amount` integer DEFAULT 0 NOT NULL,
	`deposit_amount` integer,
	`deposit_status` text DEFAULT 'pending' NOT NULL,
	`deposit_return_date` integer,
	`payment_day` integer DEFAULT 1 NOT NULL,
	`indexation_type` text,
	`last_indexation_date` integer,
	`last_indexation_rate` real,
	`termination_date` integer,
	`termination_reason` text,
	`managed_by_third_party` integer DEFAULT false NOT NULL,
	`third_party_manager_name` text,
	`third_party_manager_fees_pct` real,
	`notes` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`property_id`) REFERENCES `properties`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`tenant_id`) REFERENCES `tenants`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_lease_property` ON `leases` (`property_id`);--> statement-breakpoint
CREATE INDEX `idx_lease_tenant` ON `leases` (`tenant_id`);--> statement-breakpoint
CREATE INDEX `idx_lease_status` ON `leases` (`status`);--> statement-breakpoint
CREATE TABLE `legal_updates` (
	`id` text PRIMARY KEY NOT NULL,
	`source` text NOT NULL,
	`source_url` text,
	`title` text NOT NULL,
	`summary` text NOT NULL,
	`full_content` text,
	`category` text NOT NULL,
	`effective_date` integer,
	`impact_level` text NOT NULL,
	`affected_areas` text,
	`ai_analysis` text,
	`ai_recommendation` text,
	`status` text DEFAULT 'detected' NOT NULL,
	`reviewed_by` text,
	`reviewed_at` integer,
	`applied_changes` text,
	`detected_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_legal_status` ON `legal_updates` (`status`);--> statement-breakpoint
CREATE TABLE `notification_config` (
	`id` text PRIMARY KEY NOT NULL,
	`channel` text NOT NULL,
	`enabled` integer DEFAULT false NOT NULL,
	`config` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `notifications_log` (
	`id` text PRIMARY KEY NOT NULL,
	`channel` text NOT NULL,
	`type` text NOT NULL,
	`title` text NOT NULL,
	`message` text NOT NULL,
	`recipient` text NOT NULL,
	`entity_type` text,
	`entity_id` text,
	`status` text DEFAULT 'pending' NOT NULL,
	`sent_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_notifications_log_sent` ON `notifications_log` (`sent_at`);--> statement-breakpoint
CREATE TABLE `owners` (
	`id` text PRIMARY KEY NOT NULL,
	`type` text NOT NULL,
	`name` text NOT NULL,
	`email` text,
	`phone` text,
	`address` text,
	`siret` text,
	`capital_social` integer,
	`notes` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `properties` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`address` text NOT NULL,
	`address_complement` text,
	`city` text NOT NULL,
	`postal_code` text NOT NULL,
	`country` text DEFAULT 'FR' NOT NULL,
	`type` text DEFAULT 'apartment' NOT NULL,
	`surface_m2` real,
	`rooms` integer,
	`bedrooms` integer,
	`floor` integer,
	`building_year` integer,
	`dpe_class` text,
	`dpe_date` integer,
	`gas_emission_class` text,
	`cadastral_reference` text,
	`lot_copropriete` text,
	`managed_by_third_party` integer DEFAULT false NOT NULL,
	`third_party_manager_id` text,
	`notes` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `property_owners` (
	`property_id` text NOT NULL,
	`owner_id` text NOT NULL,
	`ownership_pct` integer NOT NULL,
	`acquisition_date` integer,
	`purchase_price` integer,
	`is_primary` integer DEFAULT false NOT NULL,
	FOREIGN KEY (`property_id`) REFERENCES `properties`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`owner_id`) REFERENCES `owners`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `rent_payments` (
	`id` text PRIMARY KEY NOT NULL,
	`lease_id` text NOT NULL,
	`period_year` integer NOT NULL,
	`period_month` integer NOT NULL,
	`rent_amount` integer NOT NULL,
	`charges_amount` integer DEFAULT 0 NOT NULL,
	`total_expected` integer NOT NULL,
	`amount_paid` integer DEFAULT 0 NOT NULL,
	`paid_date` integer,
	`payment_method` text,
	`status` text DEFAULT 'pending' NOT NULL,
	`late_fee` integer,
	`notes` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`lease_id`) REFERENCES `leases`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_rent_lease_period` ON `rent_payments` (`lease_id`,`period_year`,`period_month`);--> statement-breakpoint
CREATE TABLE `sci_members` (
	`id` text PRIMARY KEY NOT NULL,
	`sci_id` text NOT NULL,
	`member_name` text NOT NULL,
	`member_type` text NOT NULL,
	`parts_sociales` integer,
	`ownership_pct` integer,
	FOREIGN KEY (`sci_id`) REFERENCES `owners`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`expires_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `tasks` (
	`id` text PRIMARY KEY NOT NULL,
	`entity_type` text,
	`entity_id` text,
	`title` text NOT NULL,
	`description` text,
	`due_date` integer,
	`priority` text DEFAULT 'medium' NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`assigned_to` text,
	`category` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_tasks_status` ON `tasks` (`status`);--> statement-breakpoint
CREATE INDEX `idx_tasks_due_date` ON `tasks` (`due_date`);--> statement-breakpoint
CREATE TABLE `tenants` (
	`id` text PRIMARY KEY NOT NULL,
	`first_name` text NOT NULL,
	`last_name` text NOT NULL,
	`email` text NOT NULL,
	`phone` text,
	`birth_date` integer,
	`nationality` text,
	`address` text,
	`employer` text,
	`annual_income` integer,
	`guarantor_name` text,
	`guarantor_email` text,
	`guarantor_phone` text,
	`notes` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`password_hash` text NOT NULL,
	`name` text NOT NULL,
	`role` text DEFAULT 'admin' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);