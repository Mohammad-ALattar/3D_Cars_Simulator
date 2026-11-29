import { describe, expect, it } from 'vitest';

import { heroStateAt, STORY, storyIndexAt } from '@/features/marketing/hero/story';

const ps = Array.from({ length: 101 }, (_, i) => i / 100);

describe('hero story (scroll progress → state)', () => {
  it('starts with the full headline, no effects and the first frame', () => {
    const s = heroStateAt(0);
    expect(s.headline).toBe(1);
    expect(s.fx.wipe).toBeNull();
    expect(s.fx.sheen).toBeNull();
    expect(s.ctaOpacity).toBe(0);
    expect(s.index).toBe(0);
  });

  it('ends on the last frame with the CTA fully visible and no effects running', () => {
    const s = heroStateAt(1);
    expect(s.ctaOpacity).toBe(1);
    expect(s.index).toBe(STORY.length - 1);
    expect(s.fx.wipe).toBeNull();
    expect(s.fx.sheen).toBeNull();
  });

  it('frame index and headline fade are monotonic', () => {
    for (let i = 1; i < ps.length; i++) {
      const [a, b] = [heroStateAt(ps[i - 1]!), heroStateAt(ps[i]!)];
      expect(b.index).toBeGreaterThanOrEqual(a.index);
      expect(b.headline).toBeLessThanOrEqual(a.headline);
    }
  });

  it('runs the paint wipe and the PPF sheen only inside their own frames', () => {
    for (const p of ps) {
      const s = heroStateAt(p);
      if (s.fx.wipe) expect(STORY[storyIndexAt(p)]!.id).toBe('paint');
      if (s.fx.sheen) expect(STORY[storyIndexAt(p)]!.id).toBe('ppf');
    }
  });

  it('darkens the glass to 5% in the tint frame and keeps the build afterwards', () => {
    expect(heroStateAt(0.79).config.tint.frontSide).toBe(5);
    expect(heroStateAt(1).config.tint.frontSide).toBe(5);
    expect(heroStateAt(1).config.ppf.package).toBe('full-front');
  });
});
