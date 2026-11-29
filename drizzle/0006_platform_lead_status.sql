CREATE TYPE "public"."platform_lead_status" AS ENUM('new', 'handled', 'converted');--> statement-breakpoint
ALTER TABLE "platform_leads" ADD COLUMN "status" "platform_lead_status" DEFAULT 'new' NOT NULL;--> statement-breakpoint
CREATE INDEX "platform_leads_status_created_idx" ON "platform_leads" USING btree ("status","created_at" DESC NULLS LAST);