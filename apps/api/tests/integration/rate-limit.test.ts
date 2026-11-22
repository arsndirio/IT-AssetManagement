import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import express from 'express';
import request from 'supertest';
import { app, resetIntegrationDatabase } from '../helpers/integration';
import { createAuthRateLimiter } from '../../src/middlewares/rate-limit.middleware';

describe('Integration: Auth Rate Limiting', () => {
  const prevForceFlag = process.env.FORCE_RATE_LIMIT_TEST;

  beforeEach(async () => {
    await resetIntegrationDatabase();
  });

  afterEach(() => {
    if (prevForceFlag === undefined) {
      delete process.env.FORCE_RATE_LIMIT_TEST;
    } else {
      process.env.FORCE_RATE_LIMIT_TEST = prevForceFlag;
    }
  });

  it('returns 429 with canonical RATE_LIMITED envelope, standard headers, Retry-After, and no X-RateLimit-* legacy headers', async () => {
    const miniApp = express();
    miniApp.use(express.json());
    miniApp.post(
      '/limited',
      createAuthRateLimiter({ max: 2, windowMs: 60_000, bypassInTest: false }),
      (_req, res) => res.status(200).json({ success: true })
    );

    const r1 = await request(miniApp).post('/limited');
    const r2 = await request(miniApp).post('/limited');
    const r3 = await request(miniApp).post('/limited');

    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(r3.status).toBe(429);
    expect(r3.headers['retry-after']).toBeTruthy();
    expect(r3.headers['ratelimit-limit']).toBe('2');
    expect(r3.headers['x-ratelimit-limit']).toBeUndefined();
    expect(r3.body).toEqual({
      success: false,
      error: {
        code: 'RATE_LIMITED',
        message: 'Terlalu banyak percobaan. Silakan coba lagi beberapa saat lagi.',
      },
    });
  });

  it('enforces login limit on /api/auth/login when FORCE_RATE_LIMIT_TEST=1 while remaining bypassed in normal test runs', async () => {
    process.env.FORCE_RATE_LIMIT_TEST = '1';

    let blockedResponse: request.Response | null = null;
    for (let i = 0; i < 11; i++) {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'missing@test.local', password: 'WrongPassword1!' });

      if (res.status === 429) {
        blockedResponse = res;
        break;
      }
      expect(res.status).toBe(401);
    }

    expect(blockedResponse).not.toBeNull();
    expect(blockedResponse!.status).toBe(429);
    expect(blockedResponse!.headers['retry-after']).toBeTruthy();
    expect(blockedResponse!.headers['x-ratelimit-limit']).toBeUndefined();
    expect(blockedResponse!.body.success).toBe(false);
    expect(blockedResponse!.body.error.code).toBe('RATE_LIMITED');

    // Revert bypass -> normal test suite must immediately continue working without 429
    delete process.env.FORCE_RATE_LIMIT_TEST;
    const afterBypass = await request(app)
      .post('/api/auth/login')
      .send({ email: 'missing@test.local', password: 'WrongPassword1!' });
    expect(afterBypass.status).toBe(401);
  });
});
