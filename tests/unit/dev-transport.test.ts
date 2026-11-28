import { describe, expect, it } from 'vitest';

import { createDevFileTransport } from '@/lib/email/dev-transport';

describe('dev mail transport', () => {
  it('cannot be created in production', () => {
    expect(() => createDevFileTransport('production')).toThrow(/cannot be used in production/);
  });

  it('can be created in development and test', () => {
    expect(createDevFileTransport('development').name).toBe('dev-file');
    expect(createDevFileTransport('test').name).toBe('dev-file');
  });
});
