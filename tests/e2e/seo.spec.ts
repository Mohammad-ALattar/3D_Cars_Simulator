import { expect, test } from '@playwright/test';

import { ROOT, tenantUrl } from './fixtures';

test.describe('SEO (platform)', () => {
  test('title, description, canonical and share image', async ({ page }) => {
    await page.goto('/features');
    await expect(page).toHaveTitle(/^Features · /);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /3D/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `http://${ROOT}/en/features`,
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
    expect(sitemap).toContain(`<loc>http://${ROOT}/en/features</loc>`);
    expect(sitemap).toContain(`<loc>http://${ROOT}/ar/features</loc>`);
    expect(sitemap).not.toContain('/dashboard');
  });
});

test.describe('SEO (tenant)', () => {
  test('title, canonical on the subdomain, the tenant share image', async ({ page }) => {
    await page.goto(tenantUrl('demo', '/services'));
    await expect(page).toHaveTitle('Services · Demo Tint Studio');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      tenantUrl('demo', '/en/services'),
    );
    const og = await page.locator('meta[property="og:image"]').getAttribute('content');
    expect(og).toBe(tenantUrl('demo', '/en/og-image'));
    const res = await page.goto(og!);
    expect(res?.status()).toBe(200);
    expect(res?.headers()['content-type']).toContain('image/png');
    expect(res?.headers()['cache-control']).toContain('s-maxage=86400');
  });

  test('robots.txt and sitemap.xml per tenant, only pages with content', async ({ page }) => {
    const robots = await (await page.goto(tenantUrl('demo', '/robots.txt')))!.text();
    expect(robots).toContain(`Sitemap: ${tenantUrl('demo', '/sitemap.xml')}`);
    expect(robots).not.toContain('Disallow: /dashboard');
    const demo = await (await page.goto(tenantUrl('demo', '/sitemap.xml')))!.text();
    expect(demo).toContain(`<loc>${tenantUrl('demo', '/en/services')}</loc>`);
    expect(demo).toContain(`<loc>${tenantUrl('demo', '/ar/services')}</loc>`);
    expect(demo).not.toContain('/gallery');
    const gallery = await (await page.goto(tenantUrl('e2e-gallery', '/sitemap.xml')))!.text();
    expect(gallery).toContain(`<loc>${tenantUrl('e2e-gallery', '/en/gallery')}</loc>`);
  });

  test('unknown hosts are not indexed', async ({ page }) => {
    const robots = await (await page.goto(tenantUrl('no-such-shop', '/robots.txt')))!.text();
    expect(robots).toContain('Disallow: /');
  });
});
