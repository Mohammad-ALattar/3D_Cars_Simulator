export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export type SendResult = { ok: true; id: string } | { ok: false; error: string };

export interface MailTransport {
  readonly name: 'resend' | 'dev-file';
  send(message: EmailMessage & { from: string }): Promise<SendResult>;
}
