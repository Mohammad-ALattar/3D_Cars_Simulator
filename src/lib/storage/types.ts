/** Object storage used for tenant uploads (R2 in production, a local folder in development). */
export interface PresignedPut {
  /** The browser PUTs the file body here. */
  url: string;
  /** Headers the browser must send unchanged (they are part of the signature). */
  headers: Record<string, string>;
  expiresAt: Date;
}

export interface StorageDriver {
  readonly name: 'r2' | 'local';
  /** Short-lived URL for one upload of exactly `contentLength` bytes. */
  presignPut(
    key: string,
    opts: { contentType: string; contentLength: number; expiresInSeconds: number },
  ): Promise<PresignedPut>;
  /** Object bytes, or null when it does not exist. */
  get(key: string): Promise<Buffer | null>;
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  /** Idempotent: deleting a missing object succeeds. */
  delete(key: string): Promise<void>;
  /** Public URL the sites load the object from. */
  publicUrl(key: string): string;
}
