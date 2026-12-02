CREATE TABLE "shared_designs" (
	"id" text PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"configuration" jsonb NOT NULL,
	"summary_by_locale" jsonb NOT NULL,
	"locale" text NOT NULL,
	"snapshot_key" text,
	"lead_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "shared_designs" ADD CONSTRAINT "shared_designs_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shared_designs" ADD CONSTRAINT "shared_designs_lead_id_leads_id_fk" FOREIGN KEY ("lead_id") REFERENCES "public"."leads"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "shared_designs_tenant_created_idx" ON "shared_designs" USING btree ("tenant_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "shared_designs_lead_idx" ON "shared_designs" USING btree ("lead_id");