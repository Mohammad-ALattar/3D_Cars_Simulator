import { Send, Share2, SlidersHorizontal } from 'lucide-react';
import Link from 'next/link';
import { type CSSProperties, type ReactNode } from 'react';

import { type PpfPackage } from '@/config/domain';
import { DEFAULT_CATALOG } from '@/features/catalog/defaults';
import { enabledPackages, enabledProducts } from '@/features/catalog/selectors';
import { posterUrl } from '@/features/configurator/ui/Poster';
import { readableForeground } from '@/lib/tenancy/brand';
import { cn } from '@/lib/utils';

import { SAMPLE_CONTACT } from './tokens';

/** Inline CSS vars that make shadcn's `primary` the given accent (platform-side theming). */
export const accentVars = (accent: string) =>
  ({
    '--primary': accent,
    '--primary-foreground': readableForeground(accent),
    '--ring': accent,
  }) as CSSProperties;

export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="text-xs font-semibold tracking-[0.18em] text-primary uppercase">{children}</p>
  );
}

/** Night Studio end to end: sections alternate between the two dark surfaces. */
export function Section({
  id,
  eyebrow,
  title,
  intro,
  children,
  tone = 'dark',
}: {
  id?: string;
  eyebrow?: string;
  title: string;
  intro?: string;
  children: ReactNode;
  tone?: 'dark' | 'darker';
}) {
  return (
    <section
      id={id}
      className={cn(
        'px-6 py-20 text-white sm:px-12 sm:py-28',
        tone === 'dark' ? 'bg-[#14161a]' : 'bg-[#0b0c0e]',
      )}
    >
      <div className="mx-auto max-w-6xl">
        {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
        <h2 className="mt-3 max-w-3xl font-display text-3xl leading-tight sm:text-5xl">{title}</h2>
        {intro && <p className="mt-4 max-w-2xl text-lg leading-relaxed text-white/70">{intro}</p>}
        <div className="mt-12">{children}</div>
      </div>
    </section>
  );
}

export function SiteNav({
  brand,
  links,
  cta,
  overlay = false,
}: {
  brand: string;
  links: string[];
  cta: string;
  overlay?: boolean;
}) {
  return (
    <header
      className={cn(
        'z-20 flex items-center justify-between px-6 py-4 text-white sm:px-12',
        overlay ? 'absolute inset-x-0 top-0' : 'bg-[#0b0c0e]',
      )}
    >
      <span className="font-display text-lg tracking-wide">{brand}</span>
      <nav aria-label="Main" className="hidden gap-8 text-sm text-white/75 md:flex">
        {links.map((l) => (
          <span key={l}>{l}</span>
        ))}
      </nav>
      <span className="rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
        {cta}
      </span>
    </header>
  );
}

// ─── Platform home ───────────────────────────────────────────────────────────────

/** Value prop 01: the real poster, cropped to the car. */
function PosterVisual() {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- static build-time poster
    <img
      src={posterUrl('coupe', 'desktop')}
      alt=""
      className="size-full scale-[1.3] object-cover object-[56%_54%]"
    />
  );
}

/** Value prop 02: the lead as it lands in the shop's inbox. */
function LeadVisual() {
  const rows = [
    ['Vehicle', 'Coupe'],
    ['Paint', 'Racing red'],
    ['PPF', 'Full front · gloss'],
    ['Tint', 'Ceramic · 20%'],
  ];
  return (
    <div className="grid size-full place-items-center p-5">
      <div className="w-full max-w-64 rounded-xl border border-white/10 bg-[#0b0c0e] p-4 text-xs shadow-xl">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-white">New quote request</span>
          <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-medium text-primary-foreground">
            New
          </span>
        </div>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5">
          {rows.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-white/50">{k}</dt>
              <dd className="text-white/90">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

/** Value prop 03: the shop's own branded site. */
function SiteVisual() {
  return (
    <div className="grid size-full place-items-center p-5">
      <div className="w-full max-w-64 overflow-hidden rounded-xl border border-white/10 bg-[#0b0c0e] shadow-xl">
        <div className="flex items-center gap-1 border-b border-white/10 px-3 py-2">
          {[0, 1, 2].map((i) => (
            <span key={i} className="size-1.5 rounded-full bg-white/25" />
          ))}
          <span className="ml-2 text-[10px] font-semibold text-white">Your shop</span>
        </div>
        <div className="relative h-24 overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element -- static build-time poster */}
          <img
            src={posterUrl('suv', 'desktop')}
            alt=""
            className="size-full scale-150 object-cover object-[55%_55%]"
          />
          <span className="absolute bottom-2 left-3 rounded-full bg-primary px-2 py-0.5 text-[10px] font-medium text-primary-foreground">
            Design yours
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1.5 p-3">
          {['Services', 'Gallery', 'Contact'].map((l) => (
            <span key={l} className="rounded bg-white/5 py-1 text-center text-[9px] text-white/60">
              {l}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ValueProps() {
  const items = [
    {
      n: '01',
      title: 'A 3D configurator in your colours',
      body: 'Customers pick their car, paint, PPF kit and tint shades on a live model.',
      visual: <PosterVisual />,
    },
    {
      n: '02',
      title: 'Leads with the exact build',
      body: 'Every request lists vehicle, colour, film, shades and services. No back-and-forth.',
      visual: <LeadVisual />,
    },
    {
      n: '03',
      title: 'Your site, ready in a day',
      body: 'Branded pages for services, gallery and contact. Your catalog, your prices.',
      visual: <SiteVisual />,
    },
  ];
  return (
    <ol className="grid gap-6 md:grid-cols-3">
      {items.map((i) => (
        <li key={i.n} className="overflow-hidden rounded-2xl border border-white/10 bg-[#1d2026]">
          <div aria-hidden className="aspect-[16/10] overflow-hidden bg-[#111317]">
            {i.visual}
          </div>
          <div className="p-6">
            <p className="font-display text-2xl text-primary">{i.n}</p>
            <p className="mt-3 text-xl font-semibold">{i.title}</p>
            <p className="mt-2 text-white/70">{i.body}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function HowItWorks() {
  const steps = [
    {
      icon: Send,
      title: 'Request access',
      body: 'Tell us about your shop. We set up your site and send an invite.',
    },
    {
      icon: SlidersHorizontal,
      title: 'Set your catalog',
      body: 'Choose vehicles, films, shades and services; add your logo and colour.',
    },
    {
      icon: Share2,
      title: 'Share your link',
      body: 'Put it on your site and socials. Quote requests land in your inbox.',
    },
  ];
  return (
    <ol className="grid gap-8 md:grid-cols-3">
      {steps.map(({ icon: Icon, title, body }, i) => (
        <li key={title} className="border-t border-white/15 pt-6">
          <div className="flex items-center gap-4">
            <span className="grid size-12 place-items-center rounded-xl border border-primary/40 bg-primary/10 text-primary">
              <Icon aria-hidden className="size-6" />
            </span>
            <span className="font-display text-3xl text-white/25">{i + 1}</span>
          </div>
          <p className="mt-5 text-xl font-semibold">{title}</p>
          <p className="mt-2 text-white/70">{body}</p>
        </li>
      ))}
    </ol>
  );
}

/** Pitch left, form right (stacked on mobile). */
export function RequestAccessSection() {
  return (
    <section className="bg-[#14161a] px-6 py-20 text-white sm:px-12 sm:py-28">
      <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2">
        <div>
          <Eyebrow>Request access</Eyebrow>
          <h2 className="mt-3 font-display text-3xl leading-tight sm:text-5xl">
            Bring the showroom to your shop
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-white/70">
            Invite only. Tell us about your shop and we will set you up.
          </p>
          <ul className="mt-8 grid gap-3 text-white/80">
            {[
              'Your branded site and configurator',
              'Your catalog, shades and services',
              'Quote requests with the exact build',
            ].map((t) => (
              <li key={t} className="flex items-center gap-3">
                <span aria-hidden className="size-1.5 rounded-full bg-primary" />
                {t}
              </li>
            ))}
          </ul>
        </div>
        <form
          className="grid gap-4 rounded-2xl border border-white/10 bg-[#1d2026] p-6 sm:grid-cols-2 sm:p-8"
          aria-label="Request access (mockup)"
        >
          {['Shop name', 'Your name', 'Email', 'City'].map((label) => (
            <label key={label} className="grid gap-2 text-sm font-medium">
              {label}
              <input
                disabled
                className="h-11 rounded-lg border border-white/15 bg-[#0b0c0e] px-3"
                placeholder={label}
              />
            </label>
          ))}
          <span className="rounded-full bg-primary px-6 py-3 text-center text-sm font-medium text-primary-foreground sm:col-span-2">
            Request access
          </span>
        </form>
      </div>
    </section>
  );
}

export function Footer({ brand, lines }: { brand: string; lines: string[] }) {
  return (
    <footer className="border-t border-white/10 bg-[#0b0c0e] px-6 py-12 text-sm text-white/60 sm:px-12">
      <div className="mx-auto flex max-w-6xl flex-col justify-between gap-4 md:flex-row">
        <span className="font-display text-white">{brand}</span>
        <span>{lines.join(' · ')}</span>
      </div>
    </footer>
  );
}

// ─── Tenant home ─────────────────────────────────────────────────────────────────

/**
 * Tenant hero: text and car in separate areas at every breakpoint (stacked on mobile, side by
 * side from lg), so the headline can never sit on the car.
 */
export function TenantHero({ shop, href }: { shop: string; href: string }) {
  return (
    <section className="relative grid overflow-hidden bg-[#0b0c0e] pt-16 lg:min-h-[85dvh] lg:grid-cols-[5fr_7fr] lg:pt-0">
      <div className="relative aspect-[16/9] lg:order-2 lg:aspect-auto">
        <picture>
          <source media="(min-width: 1024px)" srcSet={posterUrl('coupe', 'desktop')} />
          <img
            src={posterUrl('coupe', 'mobile')}
            alt=""
            className="absolute inset-0 size-full object-cover"
          />
        </picture>
        {/* Blends the poster's edges into the page background. */}
        <div className="absolute inset-0 shadow-[inset_0_0_48px_24px_#0b0c0e]" />
      </div>
      <div className="relative z-10 flex flex-col justify-center px-6 pb-14 sm:px-12 lg:py-24 lg:pr-0">
        <p className="text-xs font-semibold tracking-[0.18em] text-white/70 uppercase">{shop}</p>
        <h1 className="mt-3 font-display text-4xl leading-[1.05] text-balance text-white sm:text-5xl xl:text-6xl">
          Paint protection and window tint, designed by you
        </h1>
        <a
          href={href}
          className="mt-8 inline-flex w-fit rounded-[var(--radius)] bg-primary px-7 py-3 text-sm font-medium text-primary-foreground"
        >
          Design yours
        </a>
      </div>
    </section>
  );
}

/** Where each package's film goes (a fixed product fact; the specs below stay tenant-editable). */
const COVERAGE: Record<Exclude<PpfPackage, 'none'>, string> = {
  'partial-front': 'Bumper, leading edge of hood and fenders, mirrors',
  'full-front': 'Whole hood, fenders, bumper and mirrors',
  track: 'Full front plus A-pillars, roof edge and rockers',
  'full-body': 'Every painted panel',
};

/** Side profile, nose to the right; the film areas are clipped to the body. */
function CoverageDiagram({ pkg }: { pkg: Exclude<PpfPackage, 'none'> }) {
  const id = `cov-${pkg}`;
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
          <path d="M8 56 L8 44 C10 38 18 36 30 34 C50 30 62 18 88 16 L112 16 C124 17 132 26 140 32 C160 34 182 38 192 44 L194 54 C194 58 190 60 186 60 L14 60 C10 60 8 58 8 56 Z" />
        </clipPath>
      </defs>
      <path
        d="M8 56 L8 44 C10 38 18 36 30 34 C50 30 62 18 88 16 L112 16 C124 17 132 26 140 32 C160 34 182 38 192 44 L194 54 C194 58 190 60 186 60 L14 60 C10 60 8 58 8 56 Z"
        fill="#2a2e36"
      />
      <g clipPath={`url(#${id})`} fill="var(--primary)" opacity="0.85">
        {film}
      </g>
      {/* Glass, then wheels, on top of the film. */}
      <path d="M64 31 C72 23 82 20 92 20 L112 20 C120 21 126 26 131 31 Z" fill="#0b0c0e" />
      {[48, 160].map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy="60" r="12" fill="#14161a" />
          <circle cx={cx} cy="60" r="9" fill="#0b0c0e" stroke="#4b5160" strokeWidth="2" />
        </g>
      ))}
    </svg>
  );
}

export function ServicesTeaser() {
  const packages = enabledPackages(DEFAULT_CATALOG).filter(
    (p): p is typeof p & { id: Exclude<PpfPackage, 'none'> } => p.id !== 'none',
  );
  const films = enabledProducts(DEFAULT_CATALOG);
  return (
    <div className="grid gap-14">
      <div>
        <p className="text-xl font-semibold">Paint protection film</p>
        <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {packages.map((p) => (
            <li
              key={p.id}
              className="rounded-[var(--radius)] border border-white/10 bg-[#1d2026] p-5"
            >
              <CoverageDiagram pkg={p.id} />
              <p className="mt-3 font-medium">{p.name}</p>
              <p className="mt-1 text-sm text-white/80">{COVERAGE[p.id]}</p>
              <p className="mt-3 text-xs text-white/50">
                {p.specs
                  .slice(0, 2)
                  .map((x) => `${x.label}: ${x.value}`)
                  .join(' · ')}
              </p>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <p className="text-xl font-semibold">Window film</p>
        <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {films.map((f) => (
            <li
              key={f.id}
              className="rounded-[var(--radius)] border border-white/10 bg-[#1d2026] p-5"
            >
              <p className="font-medium">{f.name}</p>
              <p className="mt-1 text-sm text-white/60">
                {f.specs
                  .slice(0, 2)
                  .map((x) => `${x.label}: ${x.value}`)
                  .join(' · ')}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function GalleryTeaser() {
  return (
    <div>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <li
            key={i}
            className="flex aspect-[4/3] items-end rounded-[var(--radius)] border border-white/10 bg-gradient-to-br from-[#1d2026] to-[#14161a] p-3 text-xs text-white/50"
          >
            Shop photo {i + 1}
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm text-white/50">
        The shop&apos;s own work photos (grid + lightbox). The section is hidden when there are
        none.
      </p>
    </div>
  );
}

export function ContactBlock() {
  return (
    <dl className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
      {(
        [
          ['Address', SAMPLE_CONTACT.address],
          ['Phone', SAMPLE_CONTACT.phone],
          ['Email', SAMPLE_CONTACT.email],
          ['Hours', SAMPLE_CONTACT.hours],
        ] as const
      ).map(([k, v]) => (
        <div key={k}>
          <dt className="text-xs font-semibold tracking-[0.18em] text-white/50 uppercase">{k}</dt>
          <dd className="mt-2 text-white">{v}</dd>
        </div>
      ))}
      <Link
        href="#"
        className="text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        Open in maps
      </Link>
    </dl>
  );
}
