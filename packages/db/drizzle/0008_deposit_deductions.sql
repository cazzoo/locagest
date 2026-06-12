CREATE TABLE IF NOT EXISTS `deposit_deductions` (
  `id` text PRIMARY KEY NOT NULL,
  `lease_id` text NOT NULL REFERENCES `leases`(`id`) ON DELETE cascade,
  `category` text NOT NULL,
  `description` text NOT NULL,
  `amount` integer NOT NULL,
  `inventory_item_id` text REFERENCES `inventory_items`(`id`) ON DELETE set null,
  `created_at` integer NOT NULL
);
CREATE INDEX IF NOT EXISTS `idx_deposit_deductions_lease` ON `deposit_deductions` (`lease_id`);
