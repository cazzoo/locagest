CREATE TABLE IF NOT EXISTS `tenant_emails` (
  `id` text PRIMARY KEY NOT NULL,
  `tenant_id` text NOT NULL REFERENCES `tenants`(`id`) ON DELETE CASCADE,
  `lease_id` text REFERENCES `leases`(`id`) ON DELETE SET NULL,
  `subject` text NOT NULL,
  `body` text NOT NULL,
  `template_id` text,
  `status` text NOT NULL DEFAULT 'sent',
  `from_email` text NOT NULL,
  `to_email` text NOT NULL,
  `sent_at` integer NOT NULL,
  `replied_at` integer,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL
);
CREATE INDEX IF NOT EXISTS `idx_tenant_emails_tenant` ON `tenant_emails` (`tenant_id`);
CREATE INDEX IF NOT EXISTS `idx_tenant_emails_status` ON `tenant_emails` (`status`);
CREATE INDEX IF NOT EXISTS `idx_tenant_emails_sent` ON `tenant_emails` (`sent_at`);
