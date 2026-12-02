import { tenantUrl } from './fixtures';
import { expect, test } from './i18n-fixture';

/**
 * Keyboard paths on the public sites (PLAN §7: full keyboard support, visible focus). Runs in
 * both locales (playwright.config.ts projects).
 */
test.describe('keyboard', () => {
  test('the skip link is the first stop and moves focus past the header', async ({ page, m }) => {
    for (const url of ['/', tenantUrl('demo')]) {
      await page.goto(url);
      await page.keyboard.press('Tab');
      const skip = page.getByRole('link', { name: m.common.skipToContent });
      await expect(skip).toBeFocused();
      await expect(skip).toBeVisible();
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(/#main$/);
    }
  });

  test('"Skip intro" is the first stop inside the hero', async ({ page }) => {
    await page.goto('/');
    const skip = page.getByTestId('hero-skip');
    for (let i = 0; i < 12 && !(await skip.evaluate((el) => el === document.activeElement)); i++)
      await page.keyboard.press('Tab');
    await expect(skip).toBeFocused();
    // Everything focused before it is outside the hero (skip link, header).
    await page.keyboard.press('Shift+Tab');
    await expect(page.locator('[data-testid="hero-live"] :focus')).toHaveCount(0);
  });

  test('mini configurator: paint and tint are radio groups driven by arrow keys', async ({
    page,
    m,
    nextKey,
  }) => {
    await page.goto(tenantUrl('demo'));
    const paints = page
      .getByRole('group', { name: m.marketing.miniConfigurator.paint })
      .getByRole('radio');
    await paints.first().focus();
    await expect(paints.first()).toBeChecked();
    await page.keyboard.press(nextKey);
    await expect(paints.nth(1)).toBeChecked();
    await expect(paints.nth(1)).toBeFocused();
    const tint = page
      .getByRole('group', { name: m.marketing.miniConfigurator.tint })
      .getByRole('radio');
    await tint.first().focus();
    await page.keyboard.press(nextKey);
    await expect(tint.nth(1)).toBeChecked();
    await expect(page.getByTestId('mini-continue')).toHaveAttribute('href', /paint=/);
  });

  test('mobile menu opens and closes from the keyboard', async ({ browser, m, lang }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      locale: lang === 'ar' ? 'ar-SA' : 'en-US',
    });
    const page = await context.newPage();
    await page.goto(tenantUrl('demo'));
    const menu = page.getByRole('banner').locator('summary');
    await menu.focus();
    await page.keyboard.press('Enter');
    await expect(
      page.getByRole('banner').getByRole('link', { name: m.site.nav.services }),
    ).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(
      page.getByRole('banner').getByRole('link', { name: m.site.nav.services }),
    ).toBeHidden();
    await context.close();
  });
});
