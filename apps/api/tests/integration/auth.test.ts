import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import {
  app,
  extractCookieValue,
  extractSetCookies,
  loginViaApi,
  prisma,
  resetIntegrationDatabase,
} from '../helpers/integration';
import { createUser } from '../helpers/factories';
import { hashRefreshToken } from '../../src/services/refresh-session.service';

describe('Integration: Auth & Refresh Token Rotation', () => {
  beforeEach(async () => {
    await resetIntegrationDatabase();
  });

  it('logs in with HttpOnly strict cookie and stores only SHA-256 hash in refresh_sessions', async () => {
    const { user, plainPassword } = await createUser({
      email: 'auth-admin@test.local',
      roleName: 'ADMIN',
    });

    const { res, accessToken, refreshCookie, setCookies } = await loginViaApi(
      user.email,
      plainPassword
    );

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(accessToken).toBeTruthy();
    expect(res.body.data.user.password).toBeUndefined();
    expect(refreshCookie).toBeTruthy();

    const rawCookieHeader = setCookies.find((c) => c.startsWith('refresh_token=')) || '';
    expect(rawCookieHeader).toContain('HttpOnly');
    expect(rawCookieHeader).toContain('SameSite=Strict');
    expect(rawCookieHeader).toContain('Path=/api/auth');

    const stored = await prisma.refreshSession.findMany({ where: { userId: user.id } });
    expect(stored).toHaveLength(1);
    expect(stored[0].tokenHash).toBe(hashRefreshToken(refreshCookie!));
    expect(stored[0].tokenHash).not.toBe(refreshCookie);
    expect(stored[0].revokedAt).toBeNull();
  });

  it('rotates refresh token atomically (revokes old, keeps same familyId, issues new cookie)', async () => {
    const { user, plainPassword } = await createUser({
      email: 'rotate@test.local',
      roleName: 'IT_STAFF',
    });

    const loginResult = await loginViaApi(user.email, plainPassword);
    const token1 = loginResult.refreshCookie!;

    const refreshRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', `refresh_token=${token1}`);

    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.accessToken).toBeTruthy();
    const token2 = extractCookieValue(refreshRes, 'refresh_token');
    expect(token2).toBeTruthy();
    expect(token2).not.toBe(token1);

    const sessions = await prisma.refreshSession.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'asc' },
    });
    expect(sessions).toHaveLength(2);
    expect(sessions[0].tokenHash).toBe(hashRefreshToken(token1));
    expect(sessions[0].revokedAt).not.toBeNull();
    expect(sessions[1].tokenHash).toBe(hashRefreshToken(token2!));
    expect(sessions[1].revokedAt).toBeNull();
    expect(sessions[1].familyId).toBe(sessions[0].familyId);
  });

  it('detects reuse of revoked refresh token, returns 401, and revokes entire session family', async () => {
    const { user, plainPassword } = await createUser({
      email: 'reuse@test.local',
      roleName: 'ADMIN',
    });

    const loginResult = await loginViaApi(user.email, plainPassword);
    const token1 = loginResult.refreshCookie!;

    const rotateRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', `refresh_token=${token1}`);
    expect(rotateRes.status).toBe(200);
    const token2 = extractCookieValue(rotateRes, 'refresh_token')!;

    // Replay token1 -> must trigger reuse detection and revoke token2 as well
    const reuseRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', `refresh_token=${token1}`);
    expect(reuseRes.status).toBe(401);
    expect(reuseRes.body.success).toBe(false);

    const familySessions = await prisma.refreshSession.findMany({ where: { userId: user.id } });
    expect(familySessions).toHaveLength(2);
    expect(familySessions.every((s) => s.revokedAt !== null)).toBe(true);

    // Legitimate rotated token2 must now also be rejected
    const blockedRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', `refresh_token=${token2}`);
    expect(blockedRes.status).toBe(401);
  });

  it('supports idempotent logout and rejects subsequent refresh with 401', async () => {
    const { user, plainPassword } = await createUser({
      email: 'logout@test.local',
      roleName: 'ADMIN',
    });

    const { refreshCookie } = await loginViaApi(user.email, plainPassword);

    const logout1 = await request(app)
      .post('/api/auth/logout')
      .set('Cookie', `refresh_token=${refreshCookie}`);
    expect(logout1.status).toBe(200);

    const setCookies = extractSetCookies(logout1);
    const clearedHeader = setCookies.find((c) => c.startsWith('refresh_token=')) || '';
    expect(clearedHeader).toContain('Expires=Thu, 01 Jan 1970');

    // Idempotent second logout without valid session
    const logout2 = await request(app)
      .post('/api/auth/logout')
      .set('Cookie', `refresh_token=${refreshCookie}`);
    expect(logout2.status).toBe(200);

    // Refresh after logout must fail 401
    const afterLogout = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', `refresh_token=${refreshCookie}`);
    expect(afterLogout.status).toBe(401);
  });

  it('rejects expired refresh sessions and deactivated users with 401', async () => {
    const { user, plainPassword } = await createUser({
      email: 'expired@test.local',
      roleName: 'ADMIN',
    });

    const { refreshCookie: expiredCookie } = await loginViaApi(user.email, plainPassword);
    await prisma.refreshSession.updateMany({
      where: { tokenHash: hashRefreshToken(expiredCookie!) },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });

    const expiredRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', `refresh_token=${expiredCookie}`);
    expect(expiredRes.status).toBe(401);

    // New login, then deactivate user -> refresh must return 401 & revoke session; re-login 401
    const { refreshCookie: activeCookie } = await loginViaApi(user.email, plainPassword);
    await prisma.user.update({
      where: { id: user.id },
      data: { isActive: false },
    });

    const inactiveRefresh = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', `refresh_token=${activeCookie}`);
    expect(inactiveRefresh.status).toBe(401);

    const inactiveLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: plainPassword });
    expect(inactiveLogin.status).toBe(401);
  });
});
