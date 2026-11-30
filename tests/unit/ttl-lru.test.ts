import { describe, expect, it } from 'vitest';

import { TtlLru, WindowBudget } from '@/lib/ttl-lru';

describe('TtlLru', () => {
  it('expires entries after their TTL', () => {
    let t = 0;
    const c = new TtlLru<string, number>(10, () => t);
    c.set('a', 1, 100);
    expect(c.get('a')).toBe(1);
    t = 100;
    expect(c.get('a')).toBeUndefined();
    expect(c.size).toBe(0);
  });

  it('caches negative results too (null is a value)', () => {
    const c = new TtlLru<string, string | null>(10);
    c.set('unknown', null, 1000);
    expect(c.get('unknown')).toBeNull();
  });

  it('evicts the least recently used beyond max', () => {
    const c = new TtlLru<string, number>(2);
    c.set('a', 1, 1000);
    c.set('b', 2, 1000);
    c.get('a'); // a is now the most recent
    c.set('c', 3, 1000);
    expect(c.get('b')).toBeUndefined();
    expect(c.get('a')).toBe(1);
    expect(c.get('c')).toBe(3);
    expect(c.size).toBe(2);
  });
});

describe('WindowBudget', () => {
  it('allows `limit` per window, then refuses until the next window', () => {
    let t = 0;
    const b = new WindowBudget(2, 1000, () => t);
    expect([b.take(), b.take(), b.take()]).toEqual([true, true, false]);
    t = 1000;
    expect(b.take()).toBe(true);
  });
});
