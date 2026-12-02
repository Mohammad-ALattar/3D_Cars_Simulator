-- Phase 4 (PLAN D6): tenant text per locale. Existing values were written in the tenant's
-- default locale. (ALTER ... USING can't read another table, hence add / fill / swap.)
ALTER TABLE "gallery_images" ADD COLUMN "caption_localized" jsonb;--> statement-breakpoint
UPDATE "gallery_images" AS g SET "caption_localized" = jsonb_build_object(t."default_locale", g."caption")
  FROM "tenants" AS t
  WHERE t."id" = g."tenant_id" AND g."caption" IS NOT NULL AND btrim(g."caption") <> '';--> statement-breakpoint
ALTER TABLE "gallery_images" DROP COLUMN "caption";--> statement-breakpoint
ALTER TABLE "gallery_images" RENAME COLUMN "caption_localized" TO "caption";--> statement-breakpoint
UPDATE "tenants" SET "contact" = "contact"
  || jsonb_build_object(
    'address',
    CASE WHEN jsonb_typeof("contact" -> 'address') = 'string'
      THEN jsonb_build_object("default_locale", "contact" ->> 'address')
      ELSE "contact" -> 'address' END,
    'hours',
    CASE WHEN jsonb_typeof("contact" -> 'hours') = 'string'
      THEN jsonb_build_object("default_locale", "contact" ->> 'hours')
      ELSE "contact" -> 'hours' END
  );
