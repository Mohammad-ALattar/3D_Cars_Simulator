/**
 * Content Security Policy and security headers (docs/ENGINEERING.md §3). Pure and unit-tested; the
 * proxy (src/proxy.ts) builds one policy per request with a fresh nonce. Next.js reads the nonce
 * from the request's CSP header and puts it on its own scripts (dynamic rendering only).
 *
 * - script-src: nonce + 'strict-dynamic' (scripts our nonce'd scripts load, e.g. Turnstile's, are
 *   allowed); the host is a CSP2 fallback. Development adds 'unsafe-eval' (React dev tooling).
 * - style-src: nonce for <style> elements. In development Next injects styles at runtime, so it
 *   needs 'unsafe-inline' (which a nonce would cancel, hence no nonce there).
 * - style-src-attr 'unsafe-inline': React `style={…}` attributes (brand CSS variables, the hero)
 *   can't carry a nonce. Attribute styles can't run script; this is a documented trade-off.
 * - 'wasm-unsafe-eval': the 3D loaders' WebAssembly decoders (meshopt). It allows compiling
 *   WebAssembly only, not JavaScript eval.
 * - style-src hashes: the stylesheet vaul (mobile sheet) injects at load, which can't carry a nonce.
 *   tests/unit/csp.test.ts recomputes it from the installed vaul, so an upgrade can't break it
 *   silently.
 * - img/connect: R2 public URL (images) and the R2 S3 endpoint (presigned browser uploads).
 * - worker-src blob: three.js loaders decode in blob workers.
 */
export const CSP_REPORT_PATH = '/api/csp-report';
/** vaul's injected <style>: its CSS, and the empty element it appends first. */
export const VAUL_STYLE_HASHES = [
  'sha256-YIjArHm2rkb5J7hX9lUM1bnQ3Kp61MTfluMGkuyKwDw=',
  'sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=',
];
const TURNSTILE = 'https://challenges.cloudflare.com';

export interface CspOptions {
  nonce: string;
  dev: boolean;
  /** Public base URL of uploaded images (R2_PUBLIC_URL), if any. */
  uploadsPublicUrl?: string | undefined;
  /** R2 account id: browser PUTs go to https://{account}.r2.cloudflarestorage.com. */
  r2AccountId?: string | undefined;
  /** Upgrade http subresources (only when the page itself is served over https). */
  https: boolean;
}

const origin = (url: string | undefined) => {
  if (!url) return null;
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
};

export function buildCsp(o: CspOptions): string {
  const uploads = origin(o.uploadsPublicUrl);
  const r2 = o.r2AccountId ? `https://${o.r2AccountId}.r2.cloudflarestorage.com` : null;
  const list = (...sources: (string | null | false)[]) => sources.filter(Boolean).join(' ');
  const directives: [string, string][] = [
    ['default-src', "'self'"],
    [
      'script-src',
      list(
        "'self'",
        `'nonce-${o.nonce}'`,
        "'strict-dynamic'",
        "'wasm-unsafe-eval'",
        TURNSTILE,
        o.dev && "'unsafe-eval'",
      ),
    ],
    [
      'style-src',
      o.dev
        ? "'self' 'unsafe-inline'"
        : list("'self'", `'nonce-${o.nonce}'`, ...VAUL_STYLE_HASHES.map((h) => `'${h}'`)),
    ],
    ['style-src-attr', "'unsafe-inline'"],
    ['img-src', list("'self'", 'data:', 'blob:', uploads)],
    ['font-src', "'self'"],
    // Presigned uploads: R2's S3 endpoint; without R2 (development) the local driver on the
    // platform origin, which tenant sites reach cross-origin.
    ['connect-src', list("'self'", 'blob:', 'data:', r2 ?? uploads, TURNSTILE, o.dev && 'ws:')],
    ['frame-src', TURNSTILE],
    ['worker-src', "'self' blob:"],
    ['media-src', "'self'"],
    ['manifest-src', "'self'"],
    ['object-src', "'none'"],
    ['base-uri', "'self'"],
    ['form-action', "'self'"],
    ['frame-ancestors', "'none'"],
  ];
  if (o.https) directives.push(['upgrade-insecure-requests', '']);
  directives.push(['report-uri', CSP_REPORT_PATH]);
  return directives.map(([name, value]) => (value ? `${name} ${value}` : name)).join('; ');
}

/** A fresh, unguessable nonce per request (128 bits, base64). */
export function createNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}

/**
 * Static security headers for every response (next.config.ts). HSTS only in production: browsers
 * ignore it over http anyway, and `preload` waits for the platform domain decision (PLAN D8, §13).
 */
export function securityHeaders(production: boolean): { key: string; value: string }[] {
  return [
    ...(production
      ? [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' }]
      : []),
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    {
      key: 'Permissions-Policy',
      value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
    },
    { key: 'X-Frame-Options', value: 'DENY' },
  ];
}
