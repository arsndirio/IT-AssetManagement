import { describe, expect, it, vi } from 'vitest';
import { Prisma } from '@prisma/client';

vi.mock('../../src/prisma/client', () => ({
  default: {},
}));

import { diffChanges, redactSensitive } from '../../src/services/audit.service';

describe('Domain / Service helpers: audit redaction & diffChanges', () => {
  it('recursively strips password/token/secret/hash keys from nested objects and arrays', () => {
    const payload = {
      id: 'user-1',
      email: 'admin@company.com',
      password: 'PlainPassword!',
      passwordHash: '$2b$10$abcdef',
      accessToken: 'jwt-abc',
      refreshToken: 'opaque-xyz',
      clientSecret: 'top-secret',
      tokenHash: 'sha256-hex',
      nested: {
        keep: true,
        secretCode: '9999',
        deep: {
          apiToken: 'bearer-123',
          roleName: 'ADMIN',
        },
      },
      items: [
        { name: 'ok', hashedPassword: 'secret' },
        { token: 'drop-me', count: 2 },
      ],
      optionalField: undefined,
    };

    const sanitized = redactSensitive(payload) as Record<string, any>;
    expect(sanitized).toEqual({
      id: 'user-1',
      email: 'admin@company.com',
      nested: {
        keep: true,
        deep: {
          roleName: 'ADMIN',
        },
      },
      items: [{ name: 'ok' }, { count: 2 }],
    });

    const serialized = JSON.stringify(sanitized);
    expect(serialized).not.toContain('PlainPassword');
    expect(serialized).not.toContain('jwt-abc');
    expect(serialized).not.toContain('opaque-xyz');
    expect(serialized).not.toContain('top-secret');
    expect(serialized).not.toContain('$2b$10');
  });

  it('normalizes Date, Prisma.Decimal, BigInt, and handles circular references cleanly', () => {
    const dt = new Date('2026-11-23T10:00:00.000Z');
    const dec = new Prisma.Decimal('15000000.50');
    const circular: Record<string, any> = {
      purchasedAt: dt,
      price: dec,
      big: BigInt('9007199254740993'),
    };
    circular.self = circular;

    const sanitized = redactSensitive(circular) as Record<string, any>;
    expect(sanitized).toEqual({
      purchasedAt: '2026-11-23T10:00:00.000Z',
      price: 15000000.5,
      big: '9007199254740993',
      self: '[Circular]',
    });
  });

  it('diffChanges returns only changed fields, ignores createdAt/updatedAt, and normalizes Decimal/Date', () => {
    const before = {
      model: 'ThinkPad X1',
      purchasePrice: new Prisma.Decimal('15000000.00'),
      warrantyExpiry: new Date('2027-01-01T00:00:00.000Z'),
      specifications: { cpu: 'i7', ram: '16GB' },
      passwordHash: 'old-hash',
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    };

    const after = {
      model: 'ThinkPad X1 Carbon Gen 12',
      purchasePrice: 15000000, // secara nilai sama dengan Decimal('15000000.00')
      warrantyExpiry: new Date('2027-01-01T00:00:00.000Z'),
      specifications: { ram: '16GB', cpu: 'i7' }, // urutan key berbeda tapi nilai sama
      passwordHash: 'new-hash', // harus ter-redact
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-06-01T00:00:00.000Z'), // ignored default
    };

    const diff = diffChanges(before, after);
    expect(diff.oldValues).toEqual({ model: 'ThinkPad X1' });
    expect(diff.newValues).toEqual({ model: 'ThinkPad X1 Carbon Gen 12' });
  });

  it('diffChanges captures Decimal and Date changes accurately when values differ', () => {
    const diff = diffChanges(
      {
        purchasePrice: new Prisma.Decimal('10000000'),
        warrantyExpiry: new Date('2027-01-01T00:00:00.000Z'),
        notes: 'Initial note',
      },
      {
        purchasePrice: new Prisma.Decimal('12500000'),
        warrantyExpiry: new Date('2028-01-01T00:00:00.000Z'),
        notes: null,
      }
    );

    expect(diff.oldValues).toEqual({
      purchasePrice: 10000000,
      warrantyExpiry: '2027-01-01T00:00:00.000Z',
      notes: 'Initial note',
    });
    expect(diff.newValues).toEqual({
      purchasePrice: 12500000,
      warrantyExpiry: '2028-01-01T00:00:00.000Z',
      notes: null,
    });
  });
});
