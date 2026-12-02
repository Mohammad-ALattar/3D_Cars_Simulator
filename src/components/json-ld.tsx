import { getNonce } from '@/lib/security/nonce';

/** The JSON escape for a less-than sign (backslash built from its char code, so edits keep it). */
const LT_ESCAPE = `${String.fromCharCode(92)}u003c`;

/**
 * Structured data (schema.org JSON-LD) with this request's CSP nonce. `<` is escaped so data
 * (e.g. a shop name) can never close the script element.
 */
export async function JsonLd({ data }: { data: Record<string, unknown> }) {
  const nonce = await getNonce();
  return (
    <script
      type="application/ld+json"
      nonce={nonce}
      // Escaped JSON, not markup: the only way to emit a data block in React.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replaceAll('<', LT_ESCAPE) }}
    />
  );
}
