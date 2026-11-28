import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { type MailTransport } from './types';

export const DEV_MAIL_DIR = path.join(process.cwd(), '.mail');

/**
 * Development/test only: writes each email to .mail/<timestamp>-<id>.json instead of sending it.
 * Playwright reads invite links from here. Refuses to exist in production.
 */
export function createDevFileTransport(nodeEnv: string): MailTransport {
  if (nodeEnv === 'production') {
    throw new Error('The dev mail transport cannot be used in production');
  }
  return {
    name: 'dev-file',
    async send(message) {
      const id = randomUUID();
      await mkdir(DEV_MAIL_DIR, { recursive: true });
      const file = path.join(DEV_MAIL_DIR, `${Date.now()}-${id}.json`);
      await writeFile(
        file,
        JSON.stringify({ id, sentAt: new Date().toISOString(), ...message }, null, 2),
      );
      console.info(
        `[mail:dev] "${message.subject}" → ${message.to} (${path.relative(process.cwd(), file)})`,
      );
      return { ok: true, id };
    },
  };
}
