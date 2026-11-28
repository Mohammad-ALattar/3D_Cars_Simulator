import { describe, expect, it } from 'vitest';

import { createPerfRecorder, perfSnapshot } from '@/features/configurator/engine/PerfOverlay';

describe('perfSnapshot', () => {
  it('reports 1 s and 10 s fps and the p95 frame time', () => {
    const r = createPerfRecorder();
    // 10 s of frames: 16 ms each, except every 20th frame takes 50 ms (5%: the p95 boundary).
    let t = 0;
    for (let i = 0; t < 10_000; i++) {
      r.times.push(t);
      t += i % 20 === 19 ? 50 : 16;
    }
    const s = perfSnapshot(r, r.times[r.times.length - 1]!);
    expect(s.windowS).toBeCloseTo(10, 0);
    expect(s.fps10s).toBeGreaterThan(50);
    expect(s.fps10s).toBeLessThan(60);
    expect(s.fps1s).toBeGreaterThan(50);
    expect([16, 50]).toContain(s.p95ms);
  });

  it('is all zeros before the first frame', () => {
    const s = perfSnapshot(createPerfRecorder(), 0);
    expect(s).toMatchObject({ fps1s: 0, fps10s: 0, p95ms: 0, windowS: 0 });
  });
});
