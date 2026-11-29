import 'server-only';

import { AwsClient } from 'aws4fetch';

import { type StorageDriver } from './types';

export interface R2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  publicUrl: string;
}

/**
 * Cloudflare R2 through its S3 API, signed with aws4fetch (SigV4). Presigned PUTs sign the
 * Content-Type and Content-Length headers, so the browser can upload exactly the announced file
 * and nothing else. The bucket needs a CORS rule for PUT from the platform origin (README).
 */
export function createR2Driver(config: R2Config): StorageDriver {
  const client = new AwsClient({
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
    service: 's3',
    region: 'auto',
  });
  const endpoint = `https://${config.accountId}.r2.cloudflarestorage.com/${config.bucket}`;
  const objectUrl = (key: string) =>
    `${endpoint}/${key.split('/').map(encodeURIComponent).join('/')}`;

  return {
    name: 'r2',
    async presignPut(key, { contentType, contentLength, expiresInSeconds }) {
      const url = new URL(objectUrl(key));
      url.searchParams.set('X-Amz-Expires', String(expiresInSeconds));
      const headers = { 'Content-Type': contentType, 'Content-Length': String(contentLength) };
      const signed = await client.sign(new Request(url, { method: 'PUT', headers }), {
        aws: { signQuery: true, allHeaders: true },
      });
      return {
        url: signed.url,
        // Content-Length is set by the browser itself (it cannot be set by script); the
        // signature still pins it, so a different size is rejected by R2.
        headers: { 'Content-Type': contentType },
        expiresAt: new Date(Date.now() + expiresInSeconds * 1000),
      };
    },
    async get(key) {
      const res = await client.fetch(objectUrl(key));
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`R2 GET ${res.status}`);
      return Buffer.from(await res.arrayBuffer());
    },
    async put(key, body, contentType) {
      const res = await client.fetch(objectUrl(key), {
        method: 'PUT',
        body: new Uint8Array(body),
        headers: {
          'Content-Type': contentType,
          // Processed images are content-addressed by a fresh UUID: cache them forever.
          'Cache-Control': 'public, max-age=31536000, immutable',
        },
      });
      if (!res.ok) throw new Error(`R2 PUT ${res.status}`);
    },
    async delete(key) {
      const res = await client.fetch(objectUrl(key), { method: 'DELETE' });
      if (!res.ok && res.status !== 404) throw new Error(`R2 DELETE ${res.status}`);
    },
    publicUrl: (key) => `${config.publicUrl.replace(/\/$/, '')}/${key}`,
  };
}
