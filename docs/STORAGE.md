# Uploads storage (Cloudflare R2)

Tenant uploads (gallery photos, logos) live in one R2 bucket, accessed through its S3 API
(`src/lib/storage/r2.ts`, signed with `aws4fetch`). Without the `R2_*` settings, development uses
a local stand-in (`.uploads/` + the dev-only route `/api/dev-uploads`); a production build refuses
to start without R2 (`src/env.ts`).

## Flow

1. **Ticket** (server action): checks type/size/limit, returns a presigned `PUT` URL for
   `tmp/{tenantId}/{uuid}`, valid 5 minutes, with `Content-Type` and `Content-Length` in the
   signature (the browser can upload exactly the announced file and nothing else).
2. **Upload**: the browser `PUT`s the file straight to R2. Files never pass through a server action
   (Next's 1 MB body limit, Vercel's ~4.5 MB request cap; photos may be 8 MB).
3. **Finalize** (server action): reads the tmp object, decodes it with sharp (real format must be
   JPEG, PNG, WebP or AVIF; SVG and everything else rejected; ≤ 40 MP; EXIF orientation baked in,
   all metadata incl. GPS stripped), writes WebP (gallery 1600 + 400 px, logo ≤ 512 × 256), inserts
   the row (30-photo limit enforced in a transaction), deletes the tmp object.

Deletes remove the database row first (the site stops showing the image), then the objects,
best-effort (failures are logged, never shown to the user).

## Keys

```
tmp/{tenantId}/{uuid}                              browser upload, before validation
tenants/{tenantId}/gallery/{uuid}-1600.webp        gallery photo
tenants/{tenantId}/gallery/{uuid}-400.webp         gallery thumbnail
tenants/{tenantId}/logo/{uuid}.webp                logo
```

Uploads start under a top-level `tmp/` prefix (not under `tenants/{id}/`) because R2 lifecycle
rules match by prefix only: one rule cleans every tenant's abandoned uploads. The tenant id is
still in the key, and finalize accepts only the caller's own `tmp/{tenantId}/` keys.

Processed objects are written with `Cache-Control: public, max-age=31536000, immutable` (every
file has a new UUID name).

## One-time setup (per environment)

1. **Bucket**: create one bucket (e.g. `tenant-uploads`).
2. **Public access** for processed images: connect a custom domain to the bucket (recommended,
   CDN-cached) or enable the `r2.dev` URL. Set `R2_PUBLIC_URL` to that origin (no trailing slash).
   `tmp/` objects are never linked anywhere; for stricter isolation, block the `/tmp/` path on the
   public domain with a WAF rule.
3. **API token**: R2 → Manage API tokens → "Object Read & Write" for this bucket only. Set
   `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`.
4. **CORS** (bucket → Settings → CORS policy), for the browser's presigned `PUT` from the
   dashboard (the platform origin; add the preview origin if previews upload too):

   ```json
   [
     {
       "AllowedOrigins": ["https://<platform domain>"],
       "AllowedMethods": ["PUT"],
       "AllowedHeaders": ["content-type"],
       "MaxAgeSeconds": 3600
     }
   ]
   ```

5. **Lifecycle rule** (bucket → Settings → Object lifecycle rules): prefix **`tmp/`**, "Delete
   uploaded objects" after **1 day**. It removes uploads whose finalize never ran (tab closed,
   network error). Finalize deletes its tmp object right away, so normally nothing is left.
