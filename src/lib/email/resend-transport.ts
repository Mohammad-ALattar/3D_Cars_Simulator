import { Resend } from 'resend';

import { type MailTransport } from './types';

export function createResendTransport(apiKey: string): MailTransport {
  const client = new Resend(apiKey);
  return {
    name: 'resend',
    async send({ from, to, subject, html, text }) {
      const { data, error } = await client.emails.send({ from, to, subject, html, text });
      if (error || !data) return { ok: false, error: error?.message ?? 'Unknown Resend error' };
      return { ok: true, id: data.id };
    },
  };
}
