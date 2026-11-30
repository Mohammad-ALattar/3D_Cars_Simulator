import { CheckCircle2 } from 'lucide-react';

import { configuratorMessages } from '@/i18n/messages/configurator';
import { useMessages } from '@/i18n/client';

export function SuccessStep() {
  const configuratorCopy = useMessages(configuratorMessages);
  return (
    <div className="flex flex-col items-center gap-3 py-6 text-center">
      <CheckCircle2 aria-hidden className="size-12 text-primary" />
      <p className="text-base font-medium text-neutral-900">
        {configuratorCopy.contact.successTitle}
      </p>
      <p className="text-sm text-neutral-600">{configuratorCopy.contact.successBody}</p>
    </div>
  );
}
