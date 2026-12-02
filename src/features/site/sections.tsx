import Link from 'next/link';
import { localizeHref } from '@/i18n/locales';
import { getLocale, getMessages } from '@/i18n/server';

import { type PpfPackage } from '@/config/domain';
import { siteMessages } from '@/i18n/messages/site';
import {
  enabledAddons,
  enabledPackages,
  enabledProducts,
  enabledServices,
} from '@/features/catalog/selectors';
import { type Spec, type TenantCatalog } from '@/features/catalog/types';
import { posterUrl } from '@/features/configurator';
import { isolateRanges } from '@/components/bidi';

import { mapsUrl, type Site } from './data';

type CoveredPackage = Exclude<PpfPackage, 'none'>;

/**
 * Tenant hero: text and car in separate areas at every breakpoint (stacked on phones, side by
 * side from lg), so the headline never sits on the car. The poster is the LCP image.
 */
export async function TenantHero({ site }: { site: Site }) {
  const locale = await getLocale();
  const siteCopy = await getMessages(siteMessages);
  return (
    <section
      aria-labelledby="hero-title"
      className="relative grid overflow-hidden bg-studio lg:min-h-[80dvh] lg:grid-cols-[5fr_7fr]"
    >
      <div className="relative aspect-[16/9] lg:order-2 lg:aspect-auto">
        <picture>
          <source media="(min-width: 1024px)" srcSet={posterUrl('coupe', 'desktop')} />
          <img
            src={posterUrl('coupe', 'mobile')}
            alt=""
            fetchPriority="high"
            className="absolute inset-0 size-full object-cover"
          />
        </picture>
        {/* Blends the poster's edges into the page background. */}
        <div className="absolute inset-0 shadow-[inset_0_0_48px_24px_var(--studio-bg)]" />
      </div>
      <div className="relative z-10 flex flex-col justify-center px-6 pb-14 sm:px-12 lg:py-24 lg:pe-0">
        <p
          className="text-xs font-semibold tracking-[0.18em] text-studio-muted uppercase"
          data-testid="tenant-name"
        >
          {site.tenant.name}
        </p>
        <h1
          id="hero-title"
          className="mt-3 font-display text-4xl leading-[1.05] text-balance sm:text-5xl xl:text-6xl"
        >
          {siteCopy.heroHeadline}
        </h1>
        <Link
          href={localizeHref(locale, '/configure')}
          data-testid="brand-swatch"
          className="mt-8 inline-flex w-fit rounded-[var(--radius)] bg-primary px-7 py-3 text-sm font-medium text-primary-foreground"
        >
          {siteCopy.designYours}
        </Link>
      </div>
    </section>
  );
}

const BODY =
  'M8 56 L8 44 C10 38 18 36 30 34 C50 30 62 18 88 16 L112 16 C124 17 132 26 140 32 C160 34 182 38 192 44 L194 54 C194 58 190 60 186 60 L14 60 C10 60 8 58 8 56 Z';

/** Side profile, nose to the right; the film areas are clipped to the body. */
export function CoverageDiagram({ pkg }: { pkg: CoveredPackage }) {
  const id = `coverage-${pkg}`;
  const film = {
    'partial-front': [<rect key="a" x="158" y="0" width="42" height="80" />],
    'full-front': [<rect key="a" x="132" y="0" width="68" height="80" />],
    track: [
      <rect key="a" x="132" y="0" width="68" height="80" />,
      <rect key="b" x="10" y="53" width="180" height="8" />,
      <rect key="c" x="104" y="12" width="30" height="10" />,
    ],
    'full-body': [<rect key="a" x="0" y="0" width="200" height="80" />],
  }[pkg];
  return (
    <svg viewBox="0 0 200 76" aria-hidden className="w-full">
      <defs>
        <clipPath id={id}>
          <path d={BODY} />
        </clipPath>
      </defs>
      <path d={BODY} fill="var(--studio-line)" />
      <g clipPath={`url(#${id})`} fill="var(--primary)" opacity="0.85">
        {film}
      </g>
      {/* Glass, then wheels, on top of the film. */}
      <path d="M64 31 C72 23 82 20 92 20 L112 20 C120 21 126 26 131 31 Z" fill="var(--studio-bg)" />
      {[48, 160].map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy="60" r="12" fill="var(--studio-surface)" />
          <circle cx={cx} cy="60" r="9" fill="var(--studio-bg)" stroke="#4b5160" strokeWidth="2" />
        </g>
      ))}
    </svg>
  );
}

function SpecList({ specs, limit }: { specs: Spec[]; limit?: number }) {
  const shown = limit ? specs.slice(0, limit) : specs;
  if (shown.length === 0) return null;
  return (
    <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
      {shown.map((s) => (
        <div key={s.label} className="contents">
          <dt className="text-studio-muted">{s.label}</dt>
          <dd>{isolateRanges(s.value)}</dd>
        </div>
      ))}
    </dl>
  );
}

const card = 'rounded-[var(--radius)] border border-white/10 bg-studio-surface-2 p-5';

/** PPF kits: a coverage diagram per package (the difference between kits), then the specs. */
export async function PpfPackages({
  catalog,
  specLimit,
}: {
  catalog: TenantCatalog;
  specLimit?: number;
}) {
  const siteCopy = await getMessages(siteMessages);
  const packages = enabledPackages(catalog).filter(
    (p): p is typeof p & { id: CoveredPackage } => p.id !== 'none',
  );
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" data-testid="ppf-packages">
      {packages.map((p) => (
        <li key={p.id} className={card}>
          <CoverageDiagram pkg={p.id} />
          <h3 className="mt-3 font-medium">{p.name}</h3>
          <p className="mt-1 text-sm text-studio-text/80">{siteCopy.coverage[p.id]}</p>
          <SpecList specs={p.specs} limit={specLimit} />
        </li>
      ))}
    </ul>
  );
}

export function TintFilms({ catalog, specLimit }: { catalog: TenantCatalog; specLimit?: number }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {enabledProducts(catalog).map((f) => (
        <li key={f.id} className={card}>
          <h3 className="font-medium">{f.name}</h3>
          <SpecList specs={f.specs} limit={specLimit} />
        </li>
      ))}
    </ul>
  );
}

/** Add-ons and other services that are enabled (services page). */
export async function extraGroups(catalog: TenantCatalog) {
  const siteCopy = await getMessages(siteMessages);
  return [
    { title: siteCopy.ppfAddonsTitle, items: enabledAddons(catalog).map((a) => a.name) },
    { title: siteCopy.otherServicesTitle, items: enabledServices(catalog).map((s) => s.name) },
  ].filter((g) => g.items.length > 0);
}

export function Extras({ groups }: { groups: Awaited<ReturnType<typeof extraGroups>> }) {
  return (
    <div className="grid gap-10 md:grid-cols-2">
      {groups.map((g) => (
        <div key={g.title}>
          <h3 className="text-xl font-semibold">{g.title}</h3>
          <ul className="mt-4 flex flex-wrap gap-2">
            {g.items.map((name) => (
              <li key={name} className="rounded-full border border-white/15 px-3 py-1 text-sm">
                {name}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/** Filled-in contact fields only, plus a maps link when there is an address. */
export async function ContactDetails({ site }: { site: Site }) {
  const siteCopy = await getMessages(siteMessages);
  const address = site.contact.find((c) => c.key === 'address')?.value;
  return (
    <div className="grid gap-6">
      <dl className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4" data-testid="contact-details">
        {site.contact.map(({ key, value }) => (
          <div key={key}>
            <dt className="text-xs font-semibold tracking-[0.18em] text-studio-muted uppercase">
              {siteCopy.contactFields[key]}
            </dt>
            <dd className="mt-2 whitespace-pre-line">
              {key === 'phone' ? (
                <a
                  href={`tel:${value.replace(/[^+\d]/g, '')}`}
                  dir="ltr"
                  className="hover:underline"
                >
                  {value}
                </a>
              ) : key === 'email' ? (
                <a href={`mailto:${value}`} dir="ltr" className="hover:underline">
                  {value}
                </a>
              ) : (
                value
              )}
            </dd>
          </div>
        ))}
      </dl>
      {address && (
        <a
          href={mapsUrl(address)}
          target="_blank"
          rel="noreferrer"
          className="w-fit text-sm font-medium text-primary-text underline-offset-4 hover:underline"
        >
          {siteCopy.openInMaps}
        </a>
      )}
    </div>
  );
}
