import { CheckCircle2, MessageCircle } from 'lucide-react';

import { configuratorMessages } from '@/i18n/messages/configurator';
import { useMessages } from '@/i18n/client';

import { useConfigurator } from '../../state/context';

export function SuccessStep() {
  const configuratorCopy = useMessages(configuratorMessages);
  const whatsAppUrl = useConfigurator((s) => s.whatsAppUrl);
  return (
    <div className="flex flex-col items-center gap-3 py-6 text-center">
      <CheckCircle2 aria-hidden className="size-12 text-primary" />
      <p className="text-base font-medium text-neutral-900">
        {configuratorCopy.contact.successTitle}
      </p>
      <p className="text-sm text-neutral-600">{configuratorCopy.contact.successBody}</p>
      {whatsAppUrl && (
        <div className="mt-3 grid justify-items-center gap-2">
          <a
            href={whatsAppUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-full bg-[#25d366] px-5 py-2.5 text-sm font-medium text-neutral-950 focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2 focus-visible:outline-none"
            data-testid="whatsapp-handoff"
          >
            <MessageCircle aria-hidden className="size-4" />
            {configuratorCopy.whatsapp.cta}
          </a>
          <p className="max-w-xs text-xs text-neutral-600">{configuratorCopy.whatsapp.hint}</p>
        </div>
      )}
    </div>
  );
}
