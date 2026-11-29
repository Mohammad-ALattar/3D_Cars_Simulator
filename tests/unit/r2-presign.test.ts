import { describe, expect, it } from 'vitest';

import { createR2Driver } from '@/lib/storage/r2';

/** No network: checks the presigned URL R2 will verify (no R2 account in CI). */
describe('R2 presigned PUT', () => {
  const r2 = createR2Driver({
    accountId: 'acc123',
    accessKeyId: 'AKIDEXAMPLE',
    secretAccessKey: 'secret',
    bucket: 'uploads',
    publicUrl: 'https://uploads.example.com/',
  });
  const key = 'tmp/11111111-1111-4111-8111-111111111111/33333333-3333-4333-8333-333333333333';

  it('signs the exact size and type, with a short expiry', async () => {
    const put = await r2.presignPut(key, {
      contentType: 'image/jpeg',
      contentLength: 12345,
      expiresInSeconds: 300,
    });
    const url = new URL(put.url);
    expect(url.origin).toBe('https://acc123.r2.cloudflarestorage.com');
    expect(url.pathname).toBe(`/uploads/${key}`);
    expect(url.searchParams.get('X-Amz-Expires')).toBe('300');
    expect(url.searchParams.get('X-Amz-Algorithm')).toBe('AWS4-HMAC-SHA256');
    expect(url.searchParams.get('X-Amz-Credential')).toMatch(
      /^AKIDEXAMPLE\/\d{8}\/auto\/s3\/aws4_request$/,
    );
    expect(url.searchParams.get('X-Amz-SignedHeaders')).toBe('content-length;content-type;host');
    expect(url.searchParams.get('X-Amz-Signature')).toMatch(/^[0-9a-f]{64}$/);
    expect(put.headers).toEqual({ 'Content-Type': 'image/jpeg' });
  });

  it('builds public URLs from the configured base', () => {
    expect(r2.publicUrl('tenants/x/logo/y.webp')).toBe(
      'https://uploads.example.com/tenants/x/logo/y.webp',
    );
  });
});
