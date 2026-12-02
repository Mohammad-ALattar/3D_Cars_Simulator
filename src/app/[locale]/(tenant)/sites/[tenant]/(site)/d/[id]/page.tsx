import { type Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { isolateRanges } from '@/components/bidi';
import { Section } from '@/components/site/Section';
import { configurationToParams, Poster } from '@/features/configurator';
import { getSite } from '@/features/site/data';
import { VEHICLES } from '@/features/vehicles';
import { formatDate } from '@/i18n/format';
import { localeHref } from '@/i18n/locales';
import { configuratorMessages } from '@/i18n/messages/configurator';
import { siteMessages } from '@/i18n/messages/site';
import { getLocale, getMessages } from '@/i18n/server';
import { tenantPageMetadata } from '@/lib/seo/tenant';
import { getShare } from '@/lib/shares/service';
import { SNAPSHOT_HEIGHT, SNAPSHOT_WIDTH } from '@/lib/shares/rules';
import { getStorage } from '@/lib/storage';

type Props = { params: Promise<{ tenant: string; id: string }> };

/**
 * A shared design (PLAN D15). The proxy has already answered 410/404 for expired, unknown and other
 * shops' ids, and sets `X-Robots-Tag: noindex` and `Referrer-Policy: no-referrer` here; this page
 * re-checks (tenant-scoped read) and is noindex in its metadata too.
 */
async function load(params: Props['params']) {
  const { tenant, id } = await params;
  const site = await getSite(tenant);
  if (!site) return null;
  const { share } = await getShare(id, tenant);
  return share ? { site, share } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await load(params);
  if (!data) return { robots: { index: false, follow: false } };
  const { site, share } = data;
  const copy = (await getMessages(siteMessages)).sharePage;
  const base = await tenantPageMetadata(site.tenant, {
    title: copy.title(site.tenant.name),
    description: copy.description(site.tenant.name),
    path: `/d/${share.id}`,
  });
  const image = share.snapshotKey ? getStorage().publicUrl(share.snapshotKey) : null;
  return {
    ...base,
    robots: { index: false, follow: false },
    ...(image
      ? {
          openGraph: {
            ...base.openGraph,
            images: [{ url: image, width: SNAPSHOT_WIDTH, height: SNAPSHOT_HEIGHT }],
          },
          twitter: { card: 'summary_large_image', images: [image] },
        }
      : {}),
  };
}

export default async function SharedDesignPage({ params }: Props) {
  const data = await load(params);
  if (!data) notFound();
  const { site, share } = data;
  const locale = await getLocale();
  const copy = (await getMessages(siteMessages)).sharePage;
  // The viewer's language when the shop offered it at the time, else the design's own.
  const lines = share.summaryByLocale[locale] ?? share.summaryByLocale[share.locale] ?? [];
  const vehicleId = share.configuration.vehicle;
  const vehicle = configuratorMessages[locale].vehicleNames[vehicleId] ?? VEHICLES[vehicleId].label;
  const configureHref = `${localeHref(locale, '/configure')}?${configurationToParams(share.configuration)}`;

  return (
    <main id="main">
      <Section
        id="design"
        as="h1"
        eyebrow={copy.eyebrow}
        title={copy.title(site.tenant.name)}
        tone="darker"
      >
        <div className="grid gap-8 lg:grid-cols-[3fr_2fr] lg:items-start">
          <div className="relative aspect-[1200/630] overflow-hidden rounded-[var(--radius)] border border-white/10 bg-studio">
            {share.snapshotKey ? (
              // eslint-disable-next-line @next/next/no-img-element -- R2-hosted WebP at its final size (1200x630)
              <img
                src={getStorage().publicUrl(share.snapshotKey)}
                alt={copy.imageAlt(vehicle)}
                width={SNAPSHOT_WIDTH}
                height={SNAPSHOT_HEIGHT}
                className="size-full object-cover"
                data-testid="share-snapshot"
              />
            ) : (
              // Browsers that can't encode WebP share without a snapshot: the vehicle's poster.
              <Poster vehicle={vehicleId} hidden={false} />
            )}
          </div>
          <div className="grid gap-6">
            <dl
              className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm"
              data-testid="share-summary"
            >
              {lines.map((line) => (
                <div key={line.key} className="contents">
                  <dt className="text-studio-muted">{line.label}</dt>
                  <dd>{isolateRanges(line.value)}</dd>
                </div>
              ))}
            </dl>
            <p className="text-xs text-studio-muted">
              {copy.created(formatDate(locale, share.createdAt))}
            </p>
            <Link
              href={configureHref}
              className="w-fit rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground"
            >
              {copy.open}
            </Link>
          </div>
        </div>
      </Section>
    </main>
  );
}
