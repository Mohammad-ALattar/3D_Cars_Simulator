import { notFound } from 'next/navigation';

import { siteCopy } from '@/content/copy';
import { getTenantBySlug } from '@/lib/tenancy/queries';

/** Placeholder tenant home. The branded 3D hero and "Design yours" CTA arrive in Phases 2–3. */
export default async function TenantHomePage({ params }: { params: Promise<{ tenant: string }> }) {
  const tenant = await getTenantBySlug((await params).tenant);
  if (!tenant) notFound();
  const { contact } = tenant;
  const contactLines = [contact.phone, contact.email, contact.address, contact.hours].filter(
    Boolean,
  );

  return (
    <main className="mx-auto grid max-w-6xl gap-10 px-4 py-16">
      <section className="grid gap-4">
        <h1 className="text-4xl font-semibold tracking-tight" data-testid="tenant-name">
          {siteCopy.heroTitle(tenant.name)}
        </h1>
        <p className="max-w-xl text-lg text-muted-foreground">{siteCopy.heroBody}</p>
        <span
          className="inline-flex w-fit rounded-[var(--radius)] bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
          data-testid="brand-swatch"
        >
          {tenant.name}
        </span>
      </section>
      {contactLines.length > 0 && (
        <section aria-labelledby="contact-heading" className="grid gap-2">
          <h2 id="contact-heading" className="text-lg font-semibold">
            {siteCopy.contact}
          </h2>
          <ul className="grid gap-1 text-muted-foreground">
            {contactLines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
