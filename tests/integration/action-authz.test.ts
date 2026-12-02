import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { type MembershipRole } from '@/config/domain';
import { DEFAULT_BRAND, EMPTY_CONTACT } from '@/config/tenant';
import { db, pool } from '@/db';
import { catalog, galleryImages, leadEvents, leads, platformLeads, tenants } from '@/db/schema';

/**
 * Authorization matrix (docs/ENGINEERING.md §3): every exported server action, with what an
 * anonymous caller, a member of another tenant and each role may do. The real actions run against
 * the real database; only the session layer is replaced, with the guards' real semantics:
 * anonymous → redirect to /login, non-admin on admin actions → 404, dashboard actions → the
 * session's tenant and role.
 *
 * The meta-test fails when a `'use server'` export is missing here, so a new action can't ship
 * without an authorization decision.
 */
class Redirect extends Error {}
class NotFound extends Error {}

interface Session {
  user: { id: string; name: string; email: string; platformRole: 'super_admin' | null };
}
const ctx = vi.hoisted(() => ({
  session: null as null | Session,
  tenantId: '',
  role: 'owner' as MembershipRole,
  tenantHeader: null as string | null,
}));

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/navigation', () => ({
  redirect: (to: string) => {
    throw new Redirect(to);
  },
  notFound: () => {
    throw new NotFound('not found');
  },
}));
vi.mock('next/headers', () => ({
  headers: async () => new Headers(ctx.tenantHeader ? { 'x-tenant-slug': ctx.tenantHeader } : {}),
  cookies: async () => ({ get: () => undefined, set: vi.fn(), delete: vi.fn() }),
}));
vi.mock('@/lib/guards', () => {
  const requireUser = async () => {
    if (!ctx.session) throw new Redirect('/login');
    return ctx.session;
  };
  const isSuperAdmin = (s: Session | null) => s?.user.platformRole === 'super_admin';
  return {
    getSession: async () => ctx.session,
    isSuperAdmin,
    requireUser,
    requireSuperAdmin: async () => {
      const s = await requireUser();
      if (!isSuperAdmin(s)) throw new NotFound('not found');
      return s;
    },
    requireTenant: async () => {
      const s = await requireUser();
      if (isSuperAdmin(s)) throw new Redirect('/admin');
      return {
        session: s,
        tenant: { tenantId: ctx.tenantId, role: ctx.role, slug: 'a', name: 'A', status: 'active' },
      };
    },
  };
});
// Outbound calls the public actions would make: not part of authorization.
vi.mock('@/lib/turnstile', () => ({
  verifyTurnstile: async () => true,
  turnstileSiteKey: () => 'x',
}));
vi.mock('@/lib/email', () => ({ sendEmail: async () => ({ ok: true }) }));

const admin = await import('@/app/(app)/(admin)/admin/tenants/actions');
const leadActions = await import('@/app/(app)/(dashboard)/dashboard/(app)/leads/actions');
const settings = await import('@/app/(app)/(dashboard)/dashboard/(app)/settings/actions');
const selectTenant = await import('@/app/(app)/(dashboard)/dashboard/select-tenant/actions');
const invite = await import('@/app/(app)/invite/[token]/actions');
const publicLeads = await import('@/lib/leads/actions');
const publicShares = await import('@/lib/shares/actions');
const access = await import('@/lib/platform-leads/actions');
const appLocale = await import('@/lib/app-locale/actions');

// ---------------------------------------------------------------------------------------------
// Fixtures: tenants A (the session's) and B (another shop), each with a lead and a gallery image.

const fx = { a: '', b: '', aSlug: '', bLead: '', bImage: '', platformLead: '' };
const createdTenants: string[] = [];

async function makeTenant() {
  const slug = `authz-${randomUUID().slice(0, 8)}`;
  const [t] = await db
    .insert(tenants)
    .values({
      slug,
      name: slug,
      brand: DEFAULT_BRAND,
      contact: EMPTY_CONTACT,
      notificationEmail: `${slug}@example.test`,
    })
    .returning({ id: tenants.id, slug: tenants.slug });
  if (!t) throw new Error('tenant insert failed');
  await db.insert(catalog).values({ tenantId: t.id, overrides: {} });
  createdTenants.push(t.id);
  return t;
}

async function makeLead(tenantId: string) {
  const [l] = await db
    .insert(leads)
    .values({
      tenantId,
      customer: {
        fullName: 'B Buyer',
        email: 'b@example.test',
        phone: '+1',
        city: 'Amman',
        zip: '',
      },
      configuration: { vehicle: 'coupe' } as never,
      source: 'configurator',
    })
    .returning({ id: leads.id });
  if (!l) throw new Error('lead insert failed');
  return l.id;
}

async function makeImage(tenantId: string) {
  const [g] = await db
    .insert(galleryImages)
    .values({
      tenantId,
      url: 'https://x/1.webp',
      thumbUrl: 'https://x/1t.webp',
      width: 1,
      height: 1,
    })
    .returning({ id: galleryImages.id });
  if (!g) throw new Error('image insert failed');
  return g.id;
}

const member = (role: MembershipRole = 'owner'): Session => (
  (ctx.role = role),
  { user: { id: randomUUID(), name: 'Member', email: 'm@example.test', platformRole: null } }
);
const superAdmin = (): Session => ({
  user: { id: randomUUID(), name: 'Admin', email: 'a@example.test', platformRole: 'super_admin' },
});

beforeAll(async () => {
  const a = await makeTenant();
  const b = await makeTenant();
  fx.a = a.id;
  fx.aSlug = a.slug;
  fx.b = b.id;
  fx.bLead = await makeLead(b.id);
  fx.bImage = await makeImage(b.id);
  const [p] = await db
    .insert(platformLeads)
    .values({ name: 'P', email: 'p@example.test', company: 'P Co' })
    .returning({ id: platformLeads.id });
  fx.platformLead = p?.id ?? '';
  ctx.tenantId = a.id;
});

afterAll(async () => {
  if (createdTenants.length) await db.delete(tenants).where(inArray(tenants.id, createdTenants));
  if (fx.platformLead) await db.delete(platformLeads).where(eq(platformLeads.id, fx.platformLead));
  await pool.end();
});

const snapshotB = async () => {
  const [lead] = await db.select().from(leads).where(eq(leads.id, fx.bLead));
  const events = await db.select().from(leadEvents).where(eq(leadEvents.leadId, fx.bLead));
  const images = await db.select().from(galleryImages).where(eq(galleryImages.tenantId, fx.b));
  const [t] = await db.select().from(tenants).where(eq(tenants.id, fx.b));
  const [c] = await db.select().from(catalog).where(eq(catalog.tenantId, fx.b));
  return { lead, events, images, brand: t?.brand, contact: t?.contact, overrides: c?.overrides };
};

const formData = (entries: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(entries)) f.set(k, v);
  return f;
};

// ---------------------------------------------------------------------------------------------
// The matrix. `call` invokes the action as an attacker would aim it: at tenant B's resources
// where the action takes an id. `access` is who may call it at all.

type Access =
  | { kind: 'superAdmin' }
  | { kind: 'member'; ownerOnly: boolean }
  | { kind: 'signedIn' }
  | { kind: 'public'; why: string };

interface Entry {
  access: Access;
  call: () => Promise<unknown>;
}

const branding = {
  accent: '#14b8a6',
  radius: 0.5,
  contact: { email: null, phone: '+1 555', address: null, hours: null },
  defaultLocale: 'en',
  enabledLocales: ['en', 'ar'],
};

const MATRIX: Record<string, Entry> = {
  // Super admin (/admin)
  'admin/tenants#createTenantAction': {
    access: { kind: 'superAdmin' },
    call: () =>
      admin.createTenantAction({ name: 'x', slug: 'x', notificationEmail: 'x@example.test' }),
  },
  'admin/tenants#inviteOwnerAction': {
    access: { kind: 'superAdmin' },
    call: () => admin.inviteOwnerAction(fx.b, { email: 'x@example.test' }),
  },
  'admin/tenants#resendInvitationAction': {
    access: { kind: 'superAdmin' },
    call: () => admin.resendInvitationAction(randomUUID()),
  },
  'admin/tenants#revokeInvitationAction': {
    access: { kind: 'superAdmin' },
    call: () => admin.revokeInvitationAction(randomUUID()),
  },
  'admin/tenants#setTenantStatusAction': {
    access: { kind: 'superAdmin' },
    call: () => admin.setTenantStatusAction({ tenantId: fx.b, status: 'suspended' }),
  },
  'admin/tenants#markPlatformLeadHandledAction': {
    access: { kind: 'superAdmin' },
    call: () => admin.markPlatformLeadHandledAction(fx.platformLead),
  },
  // Dashboard: leads (every role)
  'dashboard/leads#changeLeadStatusAction': {
    access: { kind: 'member', ownerOnly: false },
    call: () => leadActions.changeLeadStatusAction({ leadId: fx.bLead, to: 'contacted' }),
  },
  'dashboard/leads#addLeadNoteAction': {
    access: { kind: 'member', ownerOnly: false },
    call: () => leadActions.addLeadNoteAction({ leadId: fx.bLead, text: 'from another shop' }),
  },
  // Dashboard: settings (branding and catalog owner-only; gallery every role)
  'dashboard/settings#updateBrandingAction': {
    access: { kind: 'member', ownerOnly: true },
    call: () => settings.updateBrandingAction(branding),
  },
  'dashboard/settings#requestUploadAction': {
    access: { kind: 'member', ownerOnly: false },
    call: () =>
      settings.requestUploadAction({ kind: 'gallery', contentType: 'image/webp', size: 1000 }),
  },
  'dashboard/settings#finalizeLogoAction': {
    access: { kind: 'member', ownerOnly: true },
    call: () => settings.finalizeLogoAction(`tmp/${fx.b}/${randomUUID()}`),
  },
  'dashboard/settings#removeLogoAction': {
    access: { kind: 'member', ownerOnly: true },
    call: () => settings.removeLogoAction(),
  },
  'dashboard/settings#finalizeGalleryAction': {
    access: { kind: 'member', ownerOnly: false },
    call: () =>
      settings.finalizeGalleryAction({
        key: `tmp/${fx.b}/${randomUUID()}`,
        caption: null,
        vehicle: null,
      }),
  },
  'dashboard/settings#deleteGalleryImageAction': {
    access: { kind: 'member', ownerOnly: false },
    call: () => settings.deleteGalleryImageAction(fx.bImage),
  },
  'dashboard/settings#reorderGalleryAction': {
    access: { kind: 'member', ownerOnly: false },
    call: () => settings.reorderGalleryAction([fx.bImage]),
  },
  'dashboard/settings#updateGalleryImageAction': {
    access: { kind: 'member', ownerOnly: false },
    call: () =>
      settings.updateGalleryImageAction({ id: fx.bImage, caption: 'hijacked', vehicle: null }),
  },
  'dashboard/settings#updateCatalogItemAction': {
    access: { kind: 'member', ownerOnly: true },
    call: () =>
      settings.updateCatalogItemAction({
        section: 'ppfPackages',
        id: 'track',
        patch: { enabled: false },
      }),
  },
  // Dashboard: tenant switch (signed-in; the id must be one of the user's own memberships)
  'dashboard/select-tenant#selectTenantAction': {
    access: { kind: 'signedIn' },
    call: () => selectTenant.selectTenantAction(formData({ tenantId: fx.b })),
  },
  // Public
  'invite#acceptInviteAction': {
    access: { kind: 'public', why: 'the single-use token from the email is the credential' },
    call: () =>
      invite.acceptInviteAction('not-a-real-token-0000', 'new', { name: 'x', password: 'x' }),
  },
  'lib/leads#submitLead': {
    access: {
      kind: 'public',
      why: 'customer lead form; tenant from the proxy header, rate-limited',
    },
    call: () => publicLeads.submitLead({}),
  },
  'lib/shares#requestDesignUploadAction': {
    access: {
      kind: 'public',
      why: 'snapshot upload for a shared design; tenant from the proxy header, own rate limit, exact size',
    },
    call: () => publicShares.requestDesignUploadAction({}),
  },
  'lib/shares#createShareAction': {
    access: {
      kind: 'public',
      why: 'shared design link; tenant from the proxy header, rate-limited, catalog-checked',
    },
    call: () => publicShares.createShareAction({}),
  },
  // Dashboard language (any signed-in user; only their own row)
  'lib/app-locale#setAppLocaleAction': {
    access: { kind: 'signedIn' },
    call: () => appLocale.setAppLocaleAction('ar'),
  },
  'lib/app-locale#syncAppLocaleAction': {
    access: { kind: 'signedIn' },
    call: () => appLocale.syncAppLocaleAction(),
  },
  'lib/platform-leads#requestAccess': {
    access: { kind: 'public', why: 'request-access form; rate-limited' },
    call: () => access.requestAccess({}),
  },
};

// ---------------------------------------------------------------------------------------------

const ROOT = join(__dirname, '..', '..');
const ACTION_FILES: Record<string, string> = {
  'src/app/(app)/(admin)/admin/tenants/actions.ts': 'admin/tenants',
  'src/app/(app)/(dashboard)/dashboard/(app)/leads/actions.ts': 'dashboard/leads',
  'src/app/(app)/(dashboard)/dashboard/(app)/settings/actions.ts': 'dashboard/settings',
  'src/app/(app)/(dashboard)/dashboard/select-tenant/actions.ts': 'dashboard/select-tenant',
  'src/app/(app)/invite/[token]/actions.ts': 'invite',
  'src/lib/leads/actions.ts': 'lib/leads',
  'src/lib/shares/actions.ts': 'lib/shares',
  'src/lib/platform-leads/actions.ts': 'lib/platform-leads',
  'src/lib/app-locale/actions.ts': 'lib/app-locale',
};

function* files(dir: string): Generator<string> {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* files(path);
    else if (/\.tsx?$/.test(entry.name)) yield path;
  }
}

describe('authorization matrix', () => {
  it('lists every exported server action (meta-test)', () => {
    const found: string[] = [];
    for (const file of files(join(ROOT, 'src'))) {
      const source = readFileSync(file, 'utf8');
      if (!/^\s*['"]use server['"]/.test(source)) continue;
      const rel = relative(ROOT, file).split('\\').join('/');
      const prefix = ACTION_FILES[rel];
      expect(prefix, `${rel} is a 'use server' file missing from ACTION_FILES`).toBeDefined();
      for (const m of source.matchAll(/^export (?:async )?function (\w+)/gm)) {
        found.push(`${prefix}#${m[1]}`);
      }
    }
    expect(found.sort()).toEqual(Object.keys(MATRIX).sort());
  });

  const guarded = Object.entries(MATRIX).filter(([, e]) => e.access.kind !== 'public');

  it.each(guarded)('%s: rejects an anonymous caller (redirect to /login)', async (_, entry) => {
    ctx.session = null;
    await expect(entry.call()).rejects.toThrow(Redirect);
  });

  const adminOnly = Object.entries(MATRIX).filter(([, e]) => e.access.kind === 'superAdmin');
  it.each(adminOnly)('%s: a tenant owner gets a 404', async (_, entry) => {
    ctx.session = member('owner');
    const before = await snapshotB();
    await expect(entry.call()).rejects.toThrow(NotFound);
    expect(await snapshotB()).toEqual(before);
  });

  const memberActions = Object.entries(MATRIX).filter(([, e]) => e.access.kind === 'member');
  it.each(memberActions)("%s: an owner of shop A can't touch shop B", async (_, entry) => {
    ctx.session = member('owner');
    const before = await snapshotB();
    await entry.call().catch((error: unknown) => {
      // Redirects are not expected from these actions; anything else must not be a write.
      if (error instanceof Redirect) throw error;
    });
    expect(await snapshotB()).toEqual(before);
  });

  it.each(memberActions)('%s: staff vs owner follows permissions.ts', async (_, entry) => {
    if (entry.access.kind !== 'member') return;
    ctx.session = member('staff');
    const result = await entry.call().catch(() => null);
    const forbidden = { ok: false, code: 'forbidden' };
    if (entry.access.ownerOnly) expect(result).toEqual(forbidden);
    else expect(result).not.toEqual(forbidden);
  });

  it("dashboard actions redirect a super admin to /admin (admins aren't tenant members)", async () => {
    ctx.session = superAdmin();
    await expect(MATRIX['dashboard/leads#changeLeadStatusAction']?.call()).rejects.toThrow(
      Redirect,
    );
  });

  it("selectTenantAction never selects a shop the user doesn't belong to", async () => {
    ctx.session = member('owner');
    await expect(MATRIX['dashboard/select-tenant#selectTenantAction']?.call()).rejects.toThrow(
      '/dashboard/select-tenant',
    );
  });

  it('public actions need no session and reject bad input with a typed result', async () => {
    ctx.session = null;
    ctx.tenantHeader = null;
    expect(await MATRIX['lib/leads#submitLead']?.call()).toEqual({ ok: false, code: 'invalid' });
    expect(await MATRIX['lib/shares#requestDesignUploadAction']?.call()).toEqual({
      ok: false,
      code: 'invalid',
    });
    expect(await MATRIX['lib/shares#createShareAction']?.call()).toEqual({
      ok: false,
      code: 'invalid',
    });
    expect(await MATRIX['lib/platform-leads#requestAccess']?.call()).toEqual({
      ok: false,
      code: 'invalid',
    });
    expect(await MATRIX['invite#acceptInviteAction']?.call()).toEqual({
      error: expect.any(String),
    });
  });
});
