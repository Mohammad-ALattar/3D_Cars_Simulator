import { tierYears } from '@/config/domain';
import { formatPercent, plural } from '@/i18n/format';

/** Configurator UI strings. */
export const en = {
  loading: (progress: number) => `Loading vehicle… ${Math.round(progress)}%`,
  loadFailed: "We couldn't load the 3D model. Check your connection and try again.",
  retry: 'Try again',
  notConfigured: "This shop hasn't set up its configurator yet.",
  canvasLabel: (vehicle: string) => `3D preview of the ${vehicle}`,

  steps: {
    vehicle: { title: 'Vehicle', heading: 'Choose your vehicle' },
    paint: { title: 'Paint', heading: 'What colour is your car?' },
    ppf: { title: 'PPF', heading: 'Paint protection film' },
    tint: { title: 'Tint', heading: 'Window tint' },
    summary: { title: 'Summary', heading: 'Your build' },
    contact: { title: 'Contact', heading: 'Get your quote' },
    success: { title: 'Done', heading: 'Request sent' },
  },
  stepsNav: 'Configurator steps',
  stepOf: (n: number, total: number) => `Step ${n} of ${total}`,
  back: 'Back',
  next: 'Next',
  toSummary: 'See summary',
  toContact: 'Get a quote',

  /** Service tier label from its id ("3y"). */
  serviceTier: (id: string) => {
    const n = tierYears(id);
    return plural('en', n, { one: `${n} year`, other: `${n} years` });
  },
  vehicleNames: { coupe: 'Coupe', suv: 'SUV', pickup: 'Pickup' } as Record<string, string>,
  vehicles: {
    coupe: 'Two-door sports coupe',
    suv: 'Four-door off-road SUV',
    pickup: 'Full-size crew-cab pickup',
  } as Record<string, string>,
  paint: {
    finish: { solid: 'Solid', metallic: 'Metallic', pearl: 'Pearl', matte: 'Matte' },
    legend: 'Paint colour',
    custom: 'Match my car',
    customHint: 'Pick the closest colour to your car.',
    customColor: 'Custom colour',
    customFinish: 'Finish',
  },
  ppf: {
    packages: 'Coverage',
    finish: 'Finish',
    finishes: { gloss: 'Gloss', matte: 'Matte (satin)' },
    coverage: {
      none: 'No film.',
      'partial-front': 'Front bumper and the first ~0.5 m of hood and fenders.',
      'full-front': 'Full bumper, hood, front fenders and mirror caps.',
      track: 'Full front plus A-pillars, roof edge and rocker panels.',
      'full-body': 'Every painted panel.',
    },
    trackPreview: 'Preview shows full-front coverage; your quote lists the full Track Pack.',
    addons: 'Add-ons',
    addonsHint: 'Listed in your quote (not shown in the preview).',
  },
  tint: {
    film: 'Film',
    zones: 'Shade per window',
    windshield: 'Windshield',
    frontSide: 'Front side windows',
    rearSide: 'Rear side windows',
    rearWindshield: 'Rear windshield',
    sunroof: 'Sunroof',
    sunroofFollow: 'Same as rear windows',
    visorStrip: 'Windshield visor strip',
    noTint: 'None',
    shade: (vlt: number | null) => (vlt === null ? 'No tint' : formatPercent('en', vlt)),
    vltHelp: 'VLT = visible light let through. Lower is darker.',
    legalWarning: 'May not be street-legal in your area.',
  },
  /** Share a design (PLAN D15). */
  share: {
    cta: 'Share my design',
    creating: 'Creating your link…',
    ready: 'Your link is ready',
    copy: 'Copy link',
    copied: 'Copied',
    failed: 'We could not create a link. Please try again.',
    rateLimited: 'Too many links in a short time. Please try again later.',
    expiry: 'The link works for 90 days.',
  },
  /** WhatsApp handoff after a lead (PLAN D14). */
  whatsapp: {
    cta: 'Continue on WhatsApp',
    hint: 'Send the shop your build on WhatsApp for a faster reply.',
    greeting: (shop: string, name: string) => `Hi ${shop}, this is ${name}.`,
    request: (vehicle: string) => `I just sent a quote request (${vehicle}):`,
    design: 'My design:',
  },
  contact: {
    intro: 'Leave your details and the shop will send you a quote for this build.',
    fullName: 'Full name',
    email: 'Email',
    phone: 'Phone',
    city: 'City / area',
    zip: 'ZIP / postal code (optional)',
    vehicleInfo: 'Your vehicle (optional)',
    year: 'Year',
    make: 'Make',
    model: 'Model',
    honeypot: 'Leave this field empty',
    submit: 'Send request',
    submitting: 'Sending…',
    verifying: 'Verifying…',
    verifyInteractive: 'Please complete the quick check above to continue.',
    verifyFailed:
      "We couldn't confirm you're not a robot. Content blockers or strict privacy settings can cause this. Your details are kept; try again.",
    verifyRetry: 'Try again',
    validation: {
      name_required: 'Enter your name',
      email_invalid: 'Enter a valid email',
      phone_invalid: 'Enter a valid phone number',
      city_required: 'Enter your city or area',
      year_invalid: 'Enter a 4-digit year',
    } as Record<string, string>,
    errors: {
      invalid: 'Some details look wrong. Please check the form.',
      bot: 'We could not verify the request. Please try again.',
      unavailable: 'This shop is not accepting requests right now.',
      rate_limited:
        'Too many requests from this connection. Please wait a few minutes and try again.',
      server: 'Something went wrong. Please try again.',
    },
    successTitle: 'Thanks! Your request is on its way.',
    successBody: 'The shop will contact you shortly. A confirmation was sent to your email.',
  },
  sheet: {
    label: 'Configure your vehicle',
    expand: 'Expand options panel',
    collapse: 'Collapse options panel',
  },
  summary: {
    lines: {
      vehicle: 'Vehicle',
      paint: 'Paint',
      ppf: 'Paint protection film',
      ppfAddons: 'PPF add-ons',
      tintFilm: 'Window film',
      service: 'Service',
    },
    customPaint: (hex: string, finish: string) => `Custom ${hex} (${finish})`,
    noPpf: 'No PPF',
    shadeVlt: (vlt: number | null) =>
      vlt === null ? 'No tint' : `${formatPercent('en', vlt)} VLT`,
    sameAsRear: (shade: string) => `${shade} (same as rear)`,
    services: 'Add services',
    servicesHint: 'Optional. Listed in your quote.',
    tier: 'Duration',
    notRendered: 'Not shown in the preview',
    edit: 'Edit',
  },
};
export type ConfiguratorMessages = typeof en;
