import { Prisma } from '@prisma/client';

export const WARRANTY_EXPIRING_DAYS = 30;

export const WARRANTY_STATUSES = [
  'EXPIRING_SOON',
  'EXPIRED',
  'ACTIVE',
  'NO_WARRANTY',
] as const;

export type WarrantyStatus = (typeof WARRANTY_STATUSES)[number];

export interface DerivedWarrantyInfo {
  warrantyStatus: WarrantyStatus;
  daysLeft: number | null;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

const parseValidDate = (value?: Date | string | null): Date | null => {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

/**
 * Menghitung batas awal hari lokal (00:00:00.000) untuk "hari ini" dan
 * batas awal hari ke-(WARRANTY_EXPIRING_DAYS + 1) agar partisi tanggal-saja
 * di JS dan query Prisma/SQL konsisten tanpa celah jam/menit.
 */
export const getWarrantyDateBoundaries = (now: Date = new Date()) => {
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const activeStart = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + WARRANTY_EXPIRING_DAYS + 1,
    0,
    0,
    0,
    0
  );
  return { todayStart, activeStart };
};

/**
 * Menghitung selisih hari berbasis tanggal kalender lokal ("konvensi tanggal-saja"):
 * expiry pada tanggal yang sama dengan now menghasilkan 0, kemarin menghasilkan -1, dst.
 */
export const computeWarrantyDaysLeft = (
  expiry?: Date | string | null,
  now: Date = new Date()
): number | null => {
  const expiryDate = parseValidDate(expiry);
  if (!expiryDate) return null;

  const expiryDayUtc = Date.UTC(
    expiryDate.getFullYear(),
    expiryDate.getMonth(),
    expiryDate.getDate()
  );
  const nowDayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((expiryDayUtc - nowDayUtc) / MS_PER_DAY);
};

export const deriveWarrantyStatus = (
  expiry?: Date | string | null,
  now: Date = new Date()
): WarrantyStatus => {
  const daysLeft = computeWarrantyDaysLeft(expiry, now);
  if (daysLeft === null) return 'NO_WARRANTY';
  if (daysLeft < 0) return 'EXPIRED';
  if (daysLeft <= WARRANTY_EXPIRING_DAYS) return 'EXPIRING_SOON';
  return 'ACTIVE';
};

export const deriveWarrantyInfo = (
  expiry?: Date | string | null,
  now: Date = new Date()
): DerivedWarrantyInfo => {
  const daysLeft = computeWarrantyDaysLeft(expiry, now);
  if (daysLeft === null) {
    return { warrantyStatus: 'NO_WARRANTY', daysLeft: null };
  }
  if (daysLeft < 0) {
    return { warrantyStatus: 'EXPIRED', daysLeft };
  }
  if (daysLeft <= WARRANTY_EXPIRING_DAYS) {
    return { warrantyStatus: 'EXPIRING_SOON', daysLeft };
  }
  return { warrantyStatus: 'ACTIVE', daysLeft };
};

export const buildWarrantyFilterWhere = (
  warrantyStatus: WarrantyStatus,
  now: Date = new Date()
): Prisma.AssetWhereInput => {
  const { todayStart, activeStart } = getWarrantyDateBoundaries(now);

  switch (warrantyStatus) {
    case 'NO_WARRANTY':
      return { warrantyExpiry: null };
    case 'EXPIRED':
      return { warrantyExpiry: { lt: todayStart } };
    case 'EXPIRING_SOON':
      return { warrantyExpiry: { gte: todayStart, lt: activeStart } };
    case 'ACTIVE':
      return { warrantyExpiry: { gte: activeStart } };
  }
};
