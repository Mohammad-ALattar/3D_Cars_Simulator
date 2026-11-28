import { describe, expect, it } from 'vitest';

import {
  generateInviteToken,
  hashInviteToken,
  invitationState,
  isWellFormedInviteToken,
} from '@/lib/invitations/token';

describe('invite tokens', () => {
  it('generates unique, well-formed tokens whose hash matches', () => {
    const a = generateInviteToken();
    const b = generateInviteToken();
    expect(a.token).not.toBe(b.token);
    expect(isWellFormedInviteToken(a.token)).toBe(true);
    expect(a.tokenHash).toBe(hashInviteToken(a.token));
    expect(a.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(a.tokenHash).not.toContain(a.token);
  });

  it('rejects malformed tokens', () => {
    expect(isWellFormedInviteToken('')).toBe(false);
    expect(isWellFormedInviteToken('short')).toBe(false);
    expect(isWellFormedInviteToken(`${'a'.repeat(42)}!`)).toBe(false);
  });
});

describe('invitationState', () => {
  const now = new Date('2026-01-10T00:00:00Z');
  const future = new Date('2026-01-11T00:00:00Z');
  const past = new Date('2026-01-09T00:00:00Z');

  it('is pending when open and not expired', () => {
    expect(invitationState({ acceptedAt: null, revokedAt: null, expiresAt: future }, now)).toBe(
      'pending',
    );
  });

  it('is expired at or after expiresAt', () => {
    expect(invitationState({ acceptedAt: null, revokedAt: null, expiresAt: past }, now)).toBe(
      'expired',
    );
    expect(invitationState({ acceptedAt: null, revokedAt: null, expiresAt: now }, now)).toBe(
      'expired',
    );
  });

  it('accepted and revoked take precedence over expiry', () => {
    expect(invitationState({ acceptedAt: past, revokedAt: null, expiresAt: past }, now)).toBe(
      'accepted',
    );
    expect(invitationState({ acceptedAt: null, revokedAt: past, expiresAt: future }, now)).toBe(
      'revoked',
    );
  });
});
