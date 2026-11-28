/**
 * Vehicle model prefetch (PLAN §6.4). Network only: a low-priority fetch fills the HTTP cache (models
 * are served immutable), so choosing a vehicle later skips the download. Nothing is parsed here,
 * and this module imports no three.js, so it stays out of the initial bundle.
 *
 * Never on data saver or slow connections (2g/3g): the visitor may never switch vehicles.
 */

interface NetworkInformationLike {
  saveData?: boolean;
  effectiveType?: string;
}

const SLOW = new Set(['slow-2g', '2g', '3g']);

export function canPrefetch(connection: NetworkInformationLike | undefined): boolean {
  if (!connection) return true; // Safari/Firefox expose no Network Information API
  if (connection.saveData) return false;
  return !SLOW.has(connection.effectiveType ?? '');
}

const requested = new Set<string>();

export function prefetchModel(url: string): void {
  const connection = (navigator as Navigator & { connection?: NetworkInformationLike }).connection;
  if (requested.has(url) || !canPrefetch(connection)) return;
  requested.add(url);
  // The body must be read for the response to finish downloading into the HTTP cache; it is
  // drained into a discarding sink, not buffered in memory.
  void fetch(url, { priority: 'low' })
    .then((response) => response.body?.pipeTo(new WritableStream()))
    .catch(() => {
      requested.delete(url); // a later intent may try again
    });
}

/**
 * Runs `fn` when the browser is idle, at the latest after `timeout` ms (Safari has no
 * requestIdleCallback: a timer stands in). Returns a cancel.
 */
export function whenIdle(fn: () => void, timeout = 4000): () => void {
  if ('requestIdleCallback' in window) {
    const id = window.requestIdleCallback(fn, { timeout });
    return () => window.cancelIdleCallback(id);
  }
  const id = setTimeout(fn, Math.min(timeout, 1500));
  return () => clearTimeout(id);
}
