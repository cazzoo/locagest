CREATE TABLE IF NOT EXISTS `audit_log` (
  `id` text PRIMARY KEY NOT NULL,
  `action` text NOT NULL,
  `entity_type` text NOT NULL,
  `entity_id` text,
  `actor_id` text,
  `actor_name` text,
  `details` text,
  `created_at` integer NOT NULL
);
CREATE INDEX IF NOT EXISTS `idx_audit_log_action` ON `audit_log` (`action`);
CREATE INDEX IF NOT EXISTS `idx_audit_log_entity` ON `audit_log` (`entity_type`, `entity_id`);
CREATE INDEX IF NOT EXISTS `idx_audit_log_actor` ON `audit_log` (`actor_id`);
CREATE INDEX IF NOT EXISTS `idx_audit_log_created` ON `audit_log` (`created_at`);
