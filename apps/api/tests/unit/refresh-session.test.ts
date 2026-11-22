import crypto from 'crypto';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../../src/prisma/client', () => ({
  default: {},
}));

import {
  generateOpaqueToken,
  getRefreshTtlMs,
  hashRefreshToken,
} from '../../src/services/refresh-session.service';

describe('Domain / Service helpers: refresh-session', () => {
  it('hashes tokens deterministically with SHA-256 hex and never equals raw token', () => {
    const raw = 'sample-opaque-refresh-token-value-123456';
    const hash1 = hashRefreshToken(raw);
    const hash2 = hashRefreshToken(raw);
    const expected = crypto.createHash('sha256').update(raw).digest('hex');

    expect(hash1).toBe(hash2);
    expect(hash1).toBe(expected);
    expect(hash1).toHaveLength(64);
    expect(hash1).not.toBe(raw);
    expect(hashRefreshToken(`${raw}-mutated`)).not.toBe(hash1);
  });

  it('generates distinct base64url opaque tokens of sufficient entropy', () => {
    const tokenA = generateOpaqueToken();
    const tokenB = generateOpaqueToken();

    expect(tokenA).not.toBe(tokenB);
    expect(tokenA.length).toBeGreaterThanOrEqual(64);
    expect(tokenA).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it('computes TTL in milliseconds from REFRESH_TTL_DAYS', () => {
    const ttlDays = Number(process.env.REFRESH_TTL_DAYS || 7);
    expect(getRefreshTtlMs()).toBe(ttlDays * 24 * 60 * 60 * 1000);
  });
});
