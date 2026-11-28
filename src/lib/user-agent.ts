/**
 * Coarse phone/tablet detection for the first server render only (layout guess). Never used for
 * features or security; the client media query corrects a wrong guess after hydration.
 * iPadOS reports a desktop Safari UA, so iPads get the desktop layout, which suits them.
 */
export function isMobileUserAgent(userAgent: string | null): boolean {
  return userAgent !== null && /Mobi|Android|iPhone|iPod/i.test(userAgent);
}
