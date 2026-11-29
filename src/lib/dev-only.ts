import { notFound } from 'next/navigation';

/** Dev/test-only pages: always a 404 in production builds, no override. */
export function devOnlyPage(): void {
  if (process.env.NODE_ENV === 'production') notFound();
}
