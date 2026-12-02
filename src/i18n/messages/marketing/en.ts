/** Platform marketing site (B2B). */
export const en = {
  nav: {
    features: 'Features',
    howItWorks: 'How it works',
    demo: 'Demo',
    signIn: 'Sign in',
    requestAccess: 'Request access',
  },
  hero: {
    headline: 'Sell film on a car they can turn',
    skip: 'Skip intro',
    demoCta: 'See the live demo',
    frames: {
      rotate: {
        title: 'Every angle',
        body: 'A real-time 3D model in a night studio. Scroll turns the car.',
      },
      paint: {
        title: 'Their colour',
        body: 'Customers match their own paint before choosing film.',
      },
      ppf: {
        title: 'Protection, visible',
        body: 'Paint protection film shown on the exact panels it covers.',
      },
      tint: {
        title: 'Shade by shade',
        body: 'Window tint darkens step by step, with legal limits flagged.',
      },
      cta: { title: 'Ready to quote', body: 'The finished build, one tap from a quote request.' },
    },
  },
  home: {
    title: 'A 3D film configurator for tint and PPF shops',
    description:
      'Give your customers a live 3D car to choose paint protection film and window tint on, and receive quote requests with the exact build.',
    whyEyebrow: 'Why shops use it',
    whyTitle: 'From scrolling to a signed quote',
    brandEyebrow: 'See it with your brand',
    brandTitle: 'Your colours, your name, in seconds',
    brandIntro: 'Type your shop name and pick your colour. This is how your customers will see it.',
    tryEyebrow: 'Try it',
    tryTitle: 'Pick a colour. Darken the glass.',
    tryIntro:
      'The same engine your customers use. Continue where you left off in the full configurator.',
    howEyebrow: 'How it works',
    howTitle: 'Live in three steps',
  },
  valueProps: [
    {
      title: 'A 3D configurator in your colours',
      body: 'Customers pick their car, paint, PPF kit and tint shades on a live model.',
    },
    {
      title: 'Leads with the exact build',
      body: 'Every request lists vehicle, colour, film, shades and services. No back-and-forth.',
    },
    {
      title: 'Your site, ready in a day',
      body: 'Branded pages for services, gallery and contact. Your catalog, your prices.',
    },
  ],
  leadPreview: {
    title: 'New quote request',
    badge: 'New',
    rows: [
      ['Vehicle', 'Coupe'],
      ['Paint', 'Racing red'],
      ['PPF', 'Full front · gloss'],
      ['Tint', 'Ceramic · 20%'],
    ] as [string, string][],
    siteName: 'Your shop',
    siteLinks: ['Services', 'Gallery', 'Contact'],
  },
  steps: [
    {
      title: 'Request access',
      body: 'Tell us about your shop. We set up your site and send an invite.',
      detail:
        'Access is by invitation. Send the form and we create your shop: subdomain, branded site and an empty catalog based on our defaults.',
    },
    {
      title: 'Set your catalog',
      body: 'Choose vehicles, films, shades and services; add your logo and colour.',
      detail:
        'Turn vehicles, PPF kits, tint films and paint colours on or off, edit the film specs your customers see, and upload your logo and work photos.',
    },
    {
      title: 'Share your link',
      body: 'Put it on your site and socials. Quote requests land in your inbox.',
      detail:
        'Every request arrives by email and in your dashboard with the full build, so you can reply with a quote straight away.',
    },
  ],
  brand: {
    shopName: 'Shop name',
    colour: 'Brand colour',
    tryPreset: (name: string) => `Try ${name}`,
    note: 'Your colour becomes the accent: buttons, selections, focus rings. The studio stays neutral, so every brand looks premium and the car stays the hero.',
    fallbackName: 'Your shop',
    previewCta: 'Design yours',
    previewTitle: 'Window tint',
    previewQuote: 'Get a quote',
    previewShade: 'Front side windows',
    presets: [
      { name: 'Sample Tint Shop', accent: '#e11d48' },
      { name: 'Example Auto Film', accent: '#f59e0b' },
      { name: 'Placeholder Detailing', accent: '#14b8a6' },
    ],
  },
  requestAccess: {
    eyebrow: 'Request access',
    title: 'Bring the showroom to your shop',
    intro: 'Invite only. Tell us about your shop and we will set you up.',
    bullets: [
      'Your branded site and configurator',
      'Your catalog, shades and services',
      'Quote requests with the exact build',
    ],
    company: 'Shop name',
    name: 'Your name',
    email: 'Email',
    message: 'Anything we should know? (optional)',
    submit: 'Request access',
    submitting: 'Sending…',
    verifying: 'Checking your browser…',
    interactive: 'Please complete the check above.',
    verifyFailed: 'The browser check did not complete.',
    retryCheck: 'Try the check again',
    successTitle: 'Thanks, we got your request',
    successBody: 'We will email you within two working days to set up your shop.',
    validation: {
      company_required: 'Enter your shop name.',
      name_required: 'Enter your name.',
      email_invalid: 'Enter a valid email address.',
    } as Record<string, string>,
    errors: {
      invalid: 'Check the highlighted fields and try again.',
      bot: 'The browser check failed. Try again.',
      rate_limited: 'Too many requests from this connection. Please try again in an hour.',
      server: 'Something went wrong on our side. Please try again in a moment.',
    },
  },
  features: {
    title: 'Features',
    description:
      'A real-time 3D configurator, a branded site, a lead inbox and email notifications for tint and PPF shops.',
    eyebrow: 'Features',
    heading: 'Everything a film shop needs to sell online',
    items: [
      {
        title: '3D configurator',
        body: 'Three vehicle types, the paint colours you offer, PPF kits shown on the exact panels and window tint per zone with legal limits flagged.',
      },
      {
        title: 'Your branded site',
        body: 'Home, services, gallery and contact pages on your own subdomain, in your colour, with your logo and film specs.',
      },
      {
        title: 'Lead inbox',
        body: 'Every quote request with the full build. Track it from new to booked, add notes, filter by status, date and vehicle.',
      },
      {
        title: 'Email notifications',
        body: 'You get the request the moment it is sent; your customer gets a confirmation with their build.',
      },
    ],
  },
  howItWorksPage: {
    title: 'How it works',
    description: 'From request to your first quote: how shops get set up on the platform.',
    eyebrow: 'How it works',
    heading: 'From invite to your first quote',
  },
  requestAccessPage: {
    title: 'Request access',
    description: 'Tell us about your shop and we will set up your branded 3D configurator.',
  },
  cta: {
    title: 'Ready when you are',
    body: 'Request access and we will set up your shop.',
  },
  miniConfigurator: {
    paint: 'Paint',
    tint: 'Window tint',
    noTint: 'None',
    continue: 'Continue in the configurator',
    loading: 'Loading the 3D view',
  },
};
export type MarketingMessages = typeof en;
