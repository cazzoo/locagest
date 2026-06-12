CREATE TABLE IF NOT EXISTS "letters" (
  "id" text PRIMARY KEY NOT NULL,
  "letter_type" text NOT NULL,
  "subject" text NOT NULL,
  "content" text NOT NULL,
  "status" text DEFAULT 'draft' NOT NULL,
  "tenant_id" text,
  "lease_id" text,
  "property_id" text,
  "owner_id" text,
  "sent_at" integer,
  "sent_to" text,
  "acknowledged_at" integer,
  "created_by" text,
  "created_at" integer NOT NULL,
  "updated_at" integer NOT NULL,
  FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE set null,
  FOREIGN KEY ("lease_id") REFERENCES "leases"("id") ON DELETE set null,
  FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE set null,
  FOREIGN KEY ("owner_id") REFERENCES "owners"("id") ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_letters_type" ON "letters" ("letter_type");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_letters_status" ON "letters" ("status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_letters_tenant" ON "letters" ("tenant_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_letters_lease" ON "letters" ("lease_id");
