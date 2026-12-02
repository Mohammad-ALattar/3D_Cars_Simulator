import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { isolateRanges } from '@/components/bidi';

const html = (text: string) => renderToStaticMarkup(<>{isolateRanges(text)}</>);

describe('isolateRanges', () => {
  it('wraps numeric ranges in an LTR isolate and keeps the text', () => {
    expect(html('190–215 ميكرون')).toBe('<span dir="ltr">190–215</span> ميكرون');
    expect(html('~30–40%')).toBe('<span dir="ltr">~30–40%</span>');
    expect(html('7.5–8.5 mil, then 5-70%')).toBe(
      '<span dir="ltr">7.5–8.5</span> mil, then <span dir="ltr">5-70%</span>',
    );
  });

  it('leaves text without a range alone', () => {
    expect(isolateRanges('Ceramic · 20%')).toBe('Ceramic · 20%');
    expect(isolateRanges('منخفض')).toBe('منخفض');
  });
});
