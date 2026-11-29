-- Backfill for 0004 (domains.is_primary, default false): a tenant that already has verified
-- custom domains but no primary gets its earliest verified domain as primary, so its canonical URL
-- does not silently fall back to the subdomain. Idempotent: tenants with a primary are skipped.
UPDATE "domains" AS d
SET "is_primary" = true
FROM (
  SELECT DISTINCT ON ("tenant_id") "id"
  FROM "domains"
  WHERE "verified_at" IS NOT NULL
    AND "tenant_id" NOT IN (SELECT "tenant_id" FROM "domains" WHERE "is_primary")
  ORDER BY "tenant_id", "verified_at" ASC, "id" ASC
) AS first_verified
WHERE d."id" = first_verified."id";
