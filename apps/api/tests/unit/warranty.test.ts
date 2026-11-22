import { describe, expect, it } from 'vitest';
import {
  WARRANTY_EXPIRING_DAYS,
  buildWarrantyFilterWhere,
  computeWarrantyDaysLeft,
  deriveWarrantyInfo,
  deriveWarrantyStatus,
  getWarrantyDateBoundaries,
} from '../../src/domain/warranty';

describe('Domain: warranty', () => {
  const fixedNow = new Date(2026, 10, 23, 14, 30, 0, 0); // 2026-11-23 14:30:00 lokal

  it('exports WARRANTY_EXPIRING_DAYS as 30', () => {
    expect(WARRANTY_EXPIRING_DAYS).toBe(30);
  });

  it('returns NO_WARRANTY and daysLeft null for null, undefined, or invalid dates', () => {
    expect(deriveWarrantyInfo(null, fixedNow)).toEqual({
      warrantyStatus: 'NO_WARRANTY',
      daysLeft: null,
    });
    expect(deriveWarrantyInfo(undefined, fixedNow)).toEqual({
      warrantyStatus: 'NO_WARRANTY',
      daysLeft: null,
    });
    expect(deriveWarrantyInfo('not-a-date', fixedNow)).toEqual({
      warrantyStatus: 'NO_WARRANTY',
      daysLeft: null,
    });
    expect(deriveWarrantyStatus(null, fixedNow)).toBe('NO_WARRANTY');
    expect(computeWarrantyDaysLeft(null, fixedNow)).toBeNull();
  });

  it('uses date-only convention across time-of-day differences on boundary dates', () => {
    const nowEarlyMorning = new Date(2026, 10, 23, 0, 1, 0, 0);
    const nowLateNight = new Date(2026, 10, 23, 23, 59, 59, 999);

    // Kemarin hampir tengah malam tetap EXPIRED (-1) meski now baru 00:01 hari ini
    const yesterdayLate = new Date(2026, 10, 22, 23, 59, 59, 999);
    expect(deriveWarrantyInfo(yesterdayLate, nowEarlyMorning)).toEqual({
      warrantyStatus: 'EXPIRED',
      daysLeft: -1,
    });

    // Hari ini pukul 00:00:00 tetap EXPIRING_SOON (0) meski now sudah 23:59:59 hari ini
    const todayMidnight = new Date(2026, 10, 23, 0, 0, 0, 0);
    expect(deriveWarrantyInfo(todayMidnight, nowLateNight)).toEqual({
      warrantyStatus: 'EXPIRING_SOON',
      daysLeft: 0,
    });

    // Hari ke-30 pukul 23:59:59 tetap EXPIRING_SOON (30)
    const day30Late = new Date(2026, 11, 23, 23, 59, 59, 999);
    expect(deriveWarrantyInfo(day30Late, nowEarlyMorning)).toEqual({
      warrantyStatus: 'EXPIRING_SOON',
      daysLeft: 30,
    });

    // Hari ke-31 pukul 00:00:00 menjadi ACTIVE (31)
    const day31Midnight = new Date(2026, 11, 24, 0, 0, 0, 0);
    expect(deriveWarrantyInfo(day31Midnight, nowLateNight)).toEqual({
      warrantyStatus: 'ACTIVE',
      daysLeft: 31,
    });
  });

  it('derives negative daysLeft for past expiry and ACTIVE beyond +30 days', () => {
    const expired15 = new Date(2026, 10, 8, 12, 0, 0, 0);
    expect(deriveWarrantyInfo(expired15, fixedNow)).toEqual({
      warrantyStatus: 'EXPIRED',
      daysLeft: -15,
    });

    const soon15 = new Date(2026, 11, 8, 9, 0, 0, 0);
    expect(deriveWarrantyInfo(soon15, fixedNow)).toEqual({
      warrantyStatus: 'EXPIRING_SOON',
      daysLeft: 15,
    });

    const active120 = new Date(2027, 2, 23, 9, 0, 0, 0);
    const activeInfo = deriveWarrantyInfo(active120, fixedNow);
    expect(activeInfo.warrantyStatus).toBe('ACTIVE');
    expect(activeInfo.daysLeft).toBe(120);
  });

  it('aligns Prisma filter boundaries with date-only derivation partitions', () => {
    const { todayStart, activeStart } = getWarrantyDateBoundaries(fixedNow);
    expect(todayStart.getHours()).toBe(0);
    expect(todayStart.getMinutes()).toBe(0);
    expect(Math.round((activeStart.getTime() - todayStart.getTime()) / (24 * 60 * 60 * 1000))).toBe(31);

    expect(buildWarrantyFilterWhere('NO_WARRANTY', fixedNow)).toEqual({ warrantyExpiry: null });
    expect(buildWarrantyFilterWhere('EXPIRED', fixedNow)).toEqual({
      warrantyExpiry: { lt: todayStart },
    });
    expect(buildWarrantyFilterWhere('EXPIRING_SOON', fixedNow)).toEqual({
      warrantyExpiry: { gte: todayStart, lt: activeStart },
    });
    expect(buildWarrantyFilterWhere('ACTIVE', fixedNow)).toEqual({
      warrantyExpiry: { gte: activeStart },
    });
  });
});
