import { appendFile } from 'node:fs/promises';
import { z } from 'zod';

import { env } from '@/env';
import { limitRequest, requestClientIp } from '@/lib/rate-limit';

/**
 * CSP violation reports (`report-uri`, src/lib/security/csp.ts). Validated, rate-limited per client
 * IP, then logged; in development they are also appended to CSP_REPORT_FILE so the e2e run can fail
 * on any violation. Always 204: a report never gets a useful answer.
 */
const MAX_BYTES = 16_384;
const reportSchema = z.object({
  'csp-report': z.looseObject({
    'document-uri': z.string().max(2048).optional(),
    'violated-directive': z.string().max(512).optional(),
    'effective-directive': z.string().max(512).optional(),
    'blocked-uri': z.string().max(2048).optional(),
    'source-file': z.string().max(2048).optional(),
    'line-number': z.number().optional(),
    disposition: z.string().max(32).optional(),
  }),
});

const noContent = () => new Response(null, { status: 204 });

/** Paths only: the query of a document or blocked URL may carry tokens. */
const stripQuery = (value: string | undefined) => value?.split(/[?#]/)[0];

export async function POST(request: Request): Promise<Response> {
  const ip = await requestClientIp();
  if (!(await limitRequest('cspReport', 'global', ip)).ok) return noContent();

  const text = await request.text();
  if (text.length > MAX_BYTES) return noContent();
  let parsed: z.infer<typeof reportSchema>;
  try {
    const result = reportSchema.safeParse(JSON.parse(text));
    if (!result.success) return noContent();
    parsed = result.data;
  } catch {
    return noContent();
  }

  const r = parsed['csp-report'];
  const entry = {
    directive: r['effective-directive'] ?? r['violated-directive'],
    blocked: stripQuery(r['blocked-uri']),
    document: stripQuery(r['document-uri']),
    source: stripQuery(r['source-file']),
    line: r['line-number'],
    disposition: r.disposition,
  };
  console.warn('[csp] violation', JSON.stringify(entry));
  if (env.NODE_ENV !== 'production' && env.CSP_REPORT_FILE) {
    await appendFile(env.CSP_REPORT_FILE, `${JSON.stringify(entry)}\n`);
  }
  return noContent();
}
