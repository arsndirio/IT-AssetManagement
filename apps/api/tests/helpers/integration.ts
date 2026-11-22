import request from 'supertest';
import app from '../../src/app';
import prisma from '../../src/prisma/client';
import { ensureTestDatabaseAndMigrate, truncateAllTestTables } from './test-db';
import { ensureBaseRoles, resetFactorySequence } from './factories';

export { app, prisma };

export async function resetIntegrationDatabase(seedRoles = true) {
  await ensureTestDatabaseAndMigrate();
  await truncateAllTestTables(prisma);
  resetFactorySequence();
  if (seedRoles) {
    return ensureBaseRoles();
  }
  return null;
}

export function extractSetCookies(res: { headers: Record<string, any> }): string[] {
  const raw = res.headers['set-cookie'];
  if (!raw) return [];
  return Array.isArray(raw) ? raw : [String(raw)];
}

export function extractCookieValue(res: { headers: Record<string, any> }, name: string): string | null {
  const cookies = extractSetCookies(res);
  for (const cookie of cookies) {
    const [pair] = cookie.split(';');
    const eqIndex = pair.indexOf('=');
    if (eqIndex > 0) {
      const k = pair.slice(0, eqIndex).trim();
      const v = pair.slice(eqIndex + 1).trim();
      if (k === name) return v;
    }
  }
  return null;
}

export async function loginViaApi(email: string, password: string) {
  const res = await request(app)
    .post('/api/auth/login')
    .send({ email, password });

  return {
    res,
    accessToken: res.body?.data?.accessToken as string | undefined,
    refreshCookie: extractCookieValue(res, 'refresh_token'),
    setCookies: extractSetCookies(res),
  };
}
