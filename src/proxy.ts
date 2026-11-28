import { NextResponse, type NextRequest } from 'next/server';

import { decideRoute, routingConfigFromEnv } from '@/lib/tenancy/routing';

/**
 * Host-based tenancy (PLAN §4). Decisions live in src/lib/tenancy/routing.ts (pure, unit-tested):
 * - www.<root>            → 308 to the apex, path + query preserved
 * - platform host         → as-is; /sites/* 404s in production (allowed in dev + Vercel previews)
 * - {slug}.<root>         → rewrite to /sites/{slug}/...
 * - anything else         → 404
 */
export function proxy(request: NextRequest) {
  const { pathname, search, protocol } = request.nextUrl;
  const decision = decideRoute(
    { host: request.headers.get('host'), pathname, search, protocol },
    routingConfigFromEnv(process.env),
  );

  switch (decision.type) {
    case 'next':
      return NextResponse.next();
    case 'redirect':
      return NextResponse.redirect(decision.url, decision.status);
    case 'rewrite': {
      const url = request.nextUrl.clone();
      url.pathname = decision.pathname;
      return NextResponse.rewrite(url);
    }
  }
}

export const config = {
  // Skip Next internals and files with an extension (static assets in /public).
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.[a-zA-Z0-9]+$).*)'],
};
