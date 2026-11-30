import { config } from 'zod';

/**
 * zod compiles fast validators with `new Function` when it can, after probing for it. Under our CSP
 * (no 'unsafe-eval') that probe is reported as a violation on every page. jitless skips the probe
 * and the compiler; validation is unchanged. Imported by the root client provider
 * (src/i18n/client.tsx), so it runs before anything parses.
 *
 * Only core's `config` (a few KB) is imported here, and app code keeps importing `z` from 'zod'
 * directly: going through a shared re-export of `z` defeats tree-shaking (+~270 KB per page).
 */
config({ jitless: true });
