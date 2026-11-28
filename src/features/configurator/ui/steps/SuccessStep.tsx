import { CheckCircle2 } from 'lucide-react';

import { configuratorCopy } from '../../copy';

export function SuccessStep() {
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
