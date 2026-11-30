ALTER TABLE "leads" ADD COLUMN "summary_by_locale" jsonb;--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "locale" text DEFAULT 'en' NOT NULL;--> statement-breakpoint
-- Leads before Phase 4 were all English.
UPDATE "leads" SET "summary_by_locale" = jsonb_build_object('en', "summary") WHERE "summary" IS NOT NULL AND "summary_by_locale" IS NULL;
