import { type ReactNode } from 'react';

/** A numeric range: "7.5–8.5", "~30–40%", "190–215", "5 - 70%". */
const RANGE = /~?\d+(?:[.,]\d+)?\s?[–-]\s?\d+(?:[.,]\d+)?(?:\s?%)?/g;

/**
 * Isolates every numeric range as LTR, so "7.5–8.5" never renders as "8.5–7.5" in RTL text
 * (the bidi algorithm reorders digit runs around a dash). The text itself is unchanged.
 * A `dir` attribute isolates in HTML (unicode-bidi: isolate); a span also works in email clients.
 */
export function isolateRanges(text: string): ReactNode {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(RANGE)) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    parts.push(
      <span key={match.index} dir="ltr">
        {match[0]}
      </span>,
    );
    last = match.index + match[0].length;
  }
  if (parts.length === 0) return text;
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
}
