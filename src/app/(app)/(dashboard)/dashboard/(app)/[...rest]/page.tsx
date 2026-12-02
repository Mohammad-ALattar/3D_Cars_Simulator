import { notFound } from 'next/navigation';

/** Unknown URLs under this tree render the app's 404 per request (CSP nonce), not a static page. */
export default function CatchAll(): never {
  notFound();
}
