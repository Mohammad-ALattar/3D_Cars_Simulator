import { expect, test } from '@playwright/test';

import {
  createTenantAsAdmin,
  E2E_ADMIN,
  expectNotFound,
  extractInviteLink,
  inviteOwnerAsAdmin,
  login,
  tenantUrl,
  uniqueSuffix,
  waitForEmail,
} from './fixtures';

test.describe('access control', () => {
  test('dashboard and admin redirect anonymous users to login', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login$/);
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('a super admin is sent from /dashboard to /admin', async ({ page }) => {
    await login(page, E2E_ADMIN.email, E2E_ADMIN.password);
    await expect(page).toHaveURL(/\/admin$/);
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/admin$/);
  });

  test('wrong credentials show an error', async ({ page }) => {
    await login(page, E2E_ADMIN.email, 'definitely-wrong');
    await expect(
      page.getByRole('alert').filter({ hasText: 'Invalid email or password.' }),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });
});

test('admin creates a tenant, invites the owner, owner accepts and logs in', async ({
  browser,
}) => {
  const suffix = uniqueSuffix();
  const slug = `e2e-${suffix}`;
  const ownerEmail = `owner-${suffix}@example.com`;
  const ownerPassword = 'owner-password-123';

  // ── Super admin: create tenant + invite owner ──
  const adminContext = await browser.newContext();
  const admin = await adminContext.newPage();
  await login(admin, E2E_ADMIN.email, E2E_ADMIN.password);
  await expect(admin).toHaveURL(/\/admin$/);

  await admin.goto('/admin/tenants/new');
  await admin.getByLabel('Shop name').fill(`E2E Shop ${suffix}`);
  await expect(admin.getByLabel('Subdomain')).toHaveValue(`e2e-shop-${suffix}`); // auto-slug
  await admin.getByLabel('Subdomain').fill(slug);
  await admin.getByLabel('Notification email').fill(`leads-${suffix}@example.com`);
  await admin.getByRole('button', { name: 'Create tenant' }).click();
  await expect(admin.getByRole('heading', { level: 1, name: `E2E Shop ${suffix}` })).toBeVisible();

  const sentAfter = new Date(Date.now() - 1000);
  await admin.getByLabel('Owner email').fill(ownerEmail);
  await admin.getByRole('button', { name: 'Send invitation' }).click();
  await expect(admin.getByRole('status')).toHaveText(`Invitation sent to ${ownerEmail}.`);
  await expect(admin.getByTestId('invitation-state').first()).toHaveText('pending');

  // The new tenant's site is live immediately.
  await admin.goto(tenantUrl(slug));
  await expect(admin.getByTestId('tenant-name')).toHaveText(`E2E Shop ${suffix}`);

  // ── Owner: open the invite email link, set a password ──
  const mail = await waitForEmail(ownerEmail, sentAfter);
  const inviteLink = extractInviteLink(mail);

  const ownerContext = await browser.newContext();
  const owner = await ownerContext.newPage();
  await owner.goto(inviteLink);
  await expect(owner.getByRole('heading', { name: `Join E2E Shop ${suffix}` })).toBeVisible();
  await owner.getByLabel('Your name').fill('E2E Owner');
  await owner.getByLabel('Choose a password').fill(ownerPassword);
  await owner.getByLabel('Confirm password').fill(ownerPassword);
  await owner.getByRole('button', { name: 'Accept invitation' }).click();

  await expect(owner).toHaveURL(/\/dashboard$/);
  await expect(owner.getByRole('heading', { name: 'Welcome, E2E Owner' })).toBeVisible();
  await expect(owner.getByTestId('membership-role')).toHaveText('owner');

  // Owner is not a super admin.
  await expectNotFound(owner, '/admin');

  // ── Owner signs out and logs in again with the new credentials ──
  await owner.goto('/dashboard');
  await owner.getByRole('button', { name: 'Sign out' }).click();
  await expect(owner).toHaveURL(/\/login$/);
  await login(owner, ownerEmail, ownerPassword);
  await expect(owner).toHaveURL(/\/dashboard$/);
  await expect(owner.getByRole('link', { name: `E2E Shop ${suffix}` })).toBeVisible();

  // ── The invite link is single-use ──
  await owner.goto(inviteLink);
  await expect(owner.getByRole('heading', { name: 'Invitation already used' })).toBeVisible();

  // Admin sees it accepted and the owner listed as a member.
  await admin.goBack();
  await admin.reload();
  await expect(admin.getByTestId('invitation-state').first()).toHaveText('accepted');
  await expect(admin.getByText(ownerEmail).last()).toBeVisible();

  await adminContext.close();
  await ownerContext.close();
});

test('a member of several shops picks one; a forged active-tenant cookie is ignored', async ({
  browser,
}) => {
  const suffix = uniqueSuffix();
  const email = `multi-${suffix}@example.com`;
  const password = 'multi-password-123';
  const shopA = { name: `Alpha ${suffix}`, slug: `alpha-${suffix}` };
  const shopB = { name: `Bravo ${suffix}`, slug: `bravo-${suffix}` };

  const adminContext = await browser.newContext();
  const admin = await adminContext.newPage();
  await login(admin, E2E_ADMIN.email, E2E_ADMIN.password);
  await expect(admin).toHaveURL(/\/admin$/);
  await createTenantAsAdmin(admin, shopA.name, shopA.slug);
  const linkA = await inviteOwnerAsAdmin(admin, email);
  await createTenantAsAdmin(admin, shopB.name, shopB.slug);
  const linkB = await inviteOwnerAsAdmin(admin, email);
  await adminContext.close();

  const context = await browser.newContext();
  const user = await context.newPage();

  // New account through invite A.
  await user.goto(linkA);
  await user.getByLabel('Your name').fill('Multi Owner');
  await user.getByLabel('Choose a password').fill(password);
  await user.getByLabel('Confirm password').fill(password);
  await user.getByRole('button', { name: 'Accept invitation' }).click();
  await expect(user.getByRole('link', { name: shopA.name })).toBeVisible();

  // Existing account joins B with its current password; B becomes active.
  await user.goto(linkB);
  await expect(user.getByText('You already have an account.')).toBeVisible();
  await user.getByLabel('Your current password').fill(password);
  await user.getByRole('button', { name: 'Accept invitation' }).click();
  await expect(user).toHaveURL(/\/dashboard$/);
  await expect(user.getByRole('link', { name: shopB.name })).toBeVisible();

  // Switch to A through the picker.
  await user.getByRole('link', { name: 'Switch shop' }).click();
  await expect(user.getByRole('heading', { name: 'Choose a shop' })).toBeVisible();
  await user.getByRole('button', { name: `Open ${shopA.name}` }).click();
  await expect(user).toHaveURL(/\/dashboard$/);
  await expect(user.getByRole('link', { name: shopA.name })).toBeVisible();

  // A forged cookie (a tenant the user doesn't belong to) is never trusted.
  const { hostname } = new URL(user.url());
  await context.addCookies([
    {
      name: 'active_tenant',
      value: '00000000-0000-4000-8000-000000000000',
      domain: hostname,
      path: '/dashboard',
    },
  ]);
  await user.goto('/dashboard');
  await expect(user).toHaveURL(/\/dashboard\/select-tenant$/);

  await context.close();
});
