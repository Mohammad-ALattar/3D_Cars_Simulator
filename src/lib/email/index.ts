import 'server-only';

import { env } from '@/env';

import { createDevFileTransport } from './dev-transport';
import { createResendTransport } from './resend-transport';
import { type EmailMessage, type MailTransport, type SendResult } from './types';

let transport: MailTransport | undefined;

/**
 * Production always uses Resend (env.ts refuses to boot without RESEND_API_KEY/EMAIL_FROM).
 * Outside production, Resend is used when a key is configured, otherwise the .mail/ file transport.
 */
function getTransport(): MailTransport {
  if (transport) return transport;
  if (env.NODE_ENV === 'production' || env.RESEND_API_KEY) {
    if (!env.RESEND_API_KEY) throw new Error('RESEND_API_KEY is required');
    transport = createResendTransport(env.RESEND_API_KEY);
  } else {
    transport = createDevFileTransport(env.NODE_ENV);
  }
  return transport;
}

export async function sendEmail(message: EmailMessage): Promise<SendResult> {
  const from = env.EMAIL_FROM ?? `${env.PLATFORM_NAME} <noreply@localhost>`;
  try {
    return await getTransport().send({ ...message, from });
  } catch (error) {
    console.error('[mail] send failed', error);
    return { ok: false, error: error instanceof Error ? error.message : 'Email send failed' };
  }
}
