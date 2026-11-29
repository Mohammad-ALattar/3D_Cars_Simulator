import { expect, test } from '@playwright/test';

import { ROOT } from './fixtures';

test.describe('SEO (platform)', () => {
  test('title, description, canonical and share image', async ({ page }) => {
    await page.goto('/features');
    await expect(page).toHaveTitle(/^Features · /);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /3D/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `http://${ROOT}/features`,
    );
    const og = await page.locator('meta[property="og:image"]').getAttribute('content');
    expect(og).toBeTruthy();
    const res = await page.goto(og!);
    expect(res?.status()).toBe(200);
    expect(res?.headers()['content-type']).toContain('image/png');
  });

  test('robots.txt and sitemap.xml on the platform host', async ({ page }) => {
    const robots = await (await page.goto('/robots.txt'))!.text();
    expect(robots).toContain('Disallow: /dashboard');
    expect(robots).toContain(`Sitemap: http://${ROOT}/sitemap.xml`);
    const sitemap = await (await page.goto('/sitemap.xml'))!.text();
    expect(sitemap).toContain(`<loc>http://${ROOT}/features</loc>`);
    expect(sitemap).not.toContain('/dashboard');
  });
});
