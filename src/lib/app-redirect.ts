import 'server-only';

import { redirect } from 'next/navigation';

import { platformUrl } from './urls';

/**
 * Redirect to an app page (/dashboard, /admin, /login, /invite) by absolute URL. The app pages have
 * no locale in the URL; the proxy rewrites them to /[locale]/… (src/lib/tenancy/routing.ts). A
 * relative redirect from a form action is rendered by Next inside the same request, without the
 * proxy, where `/dashboard` doesn't exist (404). An absolute URL makes the browser follow it.
 */
export function appRedirect(path: string): never {
  redirect(platformUrl(path));
}
