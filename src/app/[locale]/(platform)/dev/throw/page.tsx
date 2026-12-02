import { devOnlyPage } from '@/lib/dev-only';

/** Dev/test only: exercises this surface's error.tsx (e2e). 404 in production. */
export default function Throw() {
  devOnlyPage();
  throw new Error('Intentional test error');
}
