import { inferAdditionalFields } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';

import type { auth } from './auth';

/** Browser auth client. Same-origin (platform host), so no baseURL is needed. */
export const authClient = createAuthClient({
  plugins: [inferAdditionalFields<typeof auth>()],
});
