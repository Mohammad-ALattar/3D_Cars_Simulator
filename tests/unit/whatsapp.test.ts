import { describe, expect, it } from 'vitest';

import { contactSchema, EMPTY_CONTACT } from '@/config/tenant';
import {
  MAX_LINK_LENGTH,
  normalizeWhatsAppNumber,
  whatsAppLeadLink,
  whatsAppLeadText,
  type WhatsAppLeadMessage,
} from '@/lib/whatsapp';

const message: WhatsAppLeadMessage = {
  number: '+962790000000',
  locale: 'en',
  shopName: 'Demo Tint & Wrap',
  customerName: 'Sara Haddad',
  vehicle: 'SUV',
  lines: [
    { label: 'Paint', value: 'Racing Red (Solid)' },
    { label: 'Window tint', value: 'Ceramic · 20%' },
  ],
  designUrl: 'https://demo.example.com/en/configure?v=suv&paint=red-solid#x',
};

const textOf = (url: string) => new URL(url).searchParams.get('text') ?? '';

describe('WhatsApp number', () => {
  it('normalizes what owners type to E.164', () => {
    expect(
      ['+962 79 000 0000', '00962-79-000-0000', '(+971) 50 123 4567', '+966.5.1234.5678'].map(
        normalizeWhatsAppNumber,
      ),
    ).toEqual(['+962790000000', '+962790000000', '+971501234567', '+966512345678']);
  });

  it('rejects local or malformed numbers', () => {
    expect(
      ['0790000000', '+0 79 000', '+96279000000000000', 'wa.me/962', ''].map(
        normalizeWhatsAppNumber,
      ),
    ).toEqual([null, null, null, null, null]);
  });

  it('is optional on stored contacts (saved before Phase 4) and must be E.164 when set', () => {
    const legacy: Partial<typeof EMPTY_CONTACT> = { ...EMPTY_CONTACT };
    delete legacy.whatsapp;
    expect(contactSchema.safeParse(legacy).success).toBe(true);
    expect(contactSchema.safeParse({ ...EMPTY_CONTACT, whatsapp: '+962790000000' }).success).toBe(
      true,
    );
    expect(contactSchema.safeParse({ ...EMPTY_CONTACT, whatsapp: '0790000000' }).success).toBe(
      false,
    );
  });
});

describe('WhatsApp lead link', () => {
  it('opens a chat with the shop, the build prefilled in English', () => {
    const url = whatsAppLeadLink(message);
    expect(url.startsWith('https://wa.me/962790000000?text=')).toBe(true);
    expect(textOf(url)).toBe(
      [
        'Hi Demo Tint & Wrap, this is Sara.',
        'I just sent a quote request (SUV):',
        '• Paint: Racing Red (Solid)',
        '• Window tint: Ceramic · 20%',
        '',
        'My design: https://demo.example.com/en/configure?v=suv&paint=red-solid#x',
      ].join('\n'),
    );
    // "&", "#" and newlines are encoded: the whole message stays in the text parameter.
    expect(new URL(url).searchParams.size).toBe(1);
  });

  it('writes the message in Arabic for an Arabic lead', () => {
    const text = textOf(
      whatsAppLeadLink({
        ...message,
        locale: 'ar',
        shopName: 'مركز التظليل',
        customerName: 'سارة حداد',
        vehicle: 'دفع رباعي',
        lines: [{ label: 'اللون', value: 'أحمر سباق (سادة)' }],
        designUrl: 'https://demo.example.com/ar/configure?v=suv',
      }),
    );
    expect(text).toBe(
      [
        'مرحبًا مركز التظليل، معك سارة.',
        'أرسلت للتو طلب عرض سعر (دفع رباعي):',
        '• اللون: أحمر سباق (سادة)',
        '',
        'تصميمي: https://demo.example.com/ar/configure?v=suv',
      ].join('\n'),
    );
  });

  it('drops summary lines from the end to stay under the link limit, never the design link', () => {
    const long = {
      ...message,
      locale: 'ar' as const,
      lines: Array.from({ length: 40 }, (_, i) => ({
        label: `بند ${i}`,
        value: 'قيمة طويلة '.repeat(10),
      })),
    };
    const url = whatsAppLeadLink(long);
    expect(url.length).toBeLessThanOrEqual(MAX_LINK_LENGTH);
    const text = textOf(url);
    expect(text).toContain('بند 0:');
    expect(text).not.toContain('بند 39:');
    expect(text.endsWith(message.designUrl)).toBe(true);
    // Long values are clipped.
    expect(whatsAppLeadText(long, 1).split('\n')[2]?.length).toBeLessThanOrEqual(90);
  });
});
