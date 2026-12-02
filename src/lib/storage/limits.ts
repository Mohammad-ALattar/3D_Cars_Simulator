/** Upload limits and accepted types (client-safe: no sharp, no server code). */
export const UPLOAD_LIMITS = {
  gallery: { maxBytes: 8 * 1024 * 1024 },
  logo: { maxBytes: 2 * 1024 * 1024 },
  /** Shared-design snapshot: one 1200x630 WebP (PLAN D15). */
  design: { maxBytes: 600 * 1024 },
} as const;
export type UploadKind = keyof typeof UPLOAD_LIMITS;

/** Client-side hint only (the server decodes and checks the real format). */
export const ACCEPTED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'] as const;

/** Decompression-bomb guard: at most ~40 megapixels before decoding. */
export const MAX_INPUT_PIXELS = 40_000_000;
