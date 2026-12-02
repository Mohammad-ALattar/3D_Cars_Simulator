-- Service tiers get stable ids ("3y"), so their labels can be translated. Stored labels from before
-- Phase 4 ("1 year", "3 years") become ids. Idempotent: an id no longer matches the label pattern.
-- Lead summaries keep their text (frozen at submit). Other tier values are left alone: the app
-- ignores an unknown tier (configuration: rejected on new input; overrides: dropped on read).
UPDATE "leads" SET "configuration" = jsonb_set(
  "configuration",
  '{services}',
  (
    SELECT jsonb_agg(
      CASE WHEN s->>'tier' ~* '^\s*[1-9][0-9]?\s*years?\s*$'
        THEN jsonb_set(s, '{tier}', to_jsonb(substring(s->>'tier' from '[0-9]+') || 'y'))
        ELSE s
      END ORDER BY ord
    )
    FROM jsonb_array_elements("configuration"->'services') WITH ORDINALITY AS e(s, ord)
  )
)
WHERE jsonb_typeof("configuration"->'services') = 'array'
  AND EXISTS (
    SELECT 1 FROM jsonb_array_elements("configuration"->'services') AS x(s)
    WHERE s->>'tier' ~* '^\s*[1-9][0-9]?\s*years?\s*$'
  );
--> statement-breakpoint
UPDATE "catalog" SET "overrides" = jsonb_set(
  "overrides",
  '{services}',
  (
    SELECT jsonb_agg(
      CASE WHEN jsonb_typeof(s->'tiers') = 'array'
        THEN jsonb_set(s, '{tiers}', (
          SELECT coalesce(jsonb_agg(
            CASE WHEN t #>> '{}' ~* '^\s*[1-9][0-9]?\s*years?\s*$'
              THEN to_jsonb(substring(t #>> '{}' from '[0-9]+') || 'y')
              ELSE t
            END ORDER BY o
          ), '[]'::jsonb)
          FROM jsonb_array_elements(s->'tiers') WITH ORDINALITY AS u(t, o)
        ))
        ELSE s
      END ORDER BY ord
    )
    FROM jsonb_array_elements("overrides"->'services') WITH ORDINALITY AS e(s, ord)
  )
)
WHERE jsonb_typeof("overrides"->'services') = 'array'
  AND jsonb_array_length("overrides"->'services') > 0;
