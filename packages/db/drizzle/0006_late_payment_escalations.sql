CREATE TABLE IF NOT EXISTS "late_payment_escalations" (
  "id" text PRIMARY KEY NOT NULL,
  "payment_id" text NOT NULL,
  "lease_id" text NOT NULL,
  "current_step" text DEFAULT 'reminder' NOT NULL,
  "days_overdue" integer DEFAULT 0 NOT NULL,
  "amount_owed" integer DEFAULT 0 NOT NULL,
  "late_fee_accrued" integer DEFAULT 0 NOT NULL,
  "reminder_sent_at" integer,
  "formal_notice_sent_at" integer,
  "huissier_referred_at" integer,
  "resolved_at" integer,
  "notes" text,
  "created_at" integer NOT NULL,
  "updated_at" integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_late_esc_payment" ON "late_payment_escalations" ("payment_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_late_esc_lease" ON "late_payment_escalations" ("lease_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_late_esc_step" ON "late_payment_escalations" ("current_step");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_late_esc_resolved" ON "late_payment_escalations" ("resolved_at");
