import { notFound } from 'next/navigation';

/**
 * Every URL the app doesn't route renders the localized 404 (./not-found.tsx) inside the root
 * layout, per request (so it gets the CSP nonce). The proxy also sends unknown hosts here.
 */
export default function CatchAll(): never {
  notFound();
}
