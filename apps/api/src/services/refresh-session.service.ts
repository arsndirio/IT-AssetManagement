import crypto from 'crypto';
import { Prisma } from '@prisma/client';
import prisma from '../prisma/client';
import { env } from '../config/env';
import { AppError } from '../utils/app-error';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export interface SessionClientMeta {
  userAgent?: string;
  ipAddress?: string;
}

export interface CreateSessionInput extends SessionClientMeta {
  userId: string;
}

export const getRefreshTtlMs = (): number => env.REFRESH_TTL_DAYS * MS_PER_DAY;

export const generateOpaqueToken = (): string =>
  crypto.randomBytes(48).toString('base64url');

export const hashRefreshToken = (rawToken: string): string =>
  crypto.createHash('sha256').update(rawToken).digest('hex');

const computeExpiresAt = (now: Date): Date =>
  new Date(now.getTime() + getRefreshTtlMs());

/**
 * Hapus session yang sudah melewati expiresAt (hanya expired, bukan revoked
 * yang masih berlaku, agar deteksi reuse terhadap token lama tetap aktif selama masa TTL).
 */
export const cleanupExpired = async (now: Date = new Date()): Promise<number> => {
  const result = await prisma.refreshSession.deleteMany({
    where: {
      expiresAt: { lt: now },
    },
  });
  return result.count;
};

/**
 * Cabut seluruh session aktif dalam satu family saat terdeteksi token reuse.
 */
export const detectReuse = async (
  familyId: string,
  tx: Prisma.TransactionClient = prisma,
  now: Date = new Date()
): Promise<number> => {
  const result = await tx.refreshSession.updateMany({
    where: {
      familyId,
      revokedAt: null,
    },
    data: {
      revokedAt: now,
    },
  });
  return result.count;
};

/**
 * Buat refresh session baru dengan familyId baru untuk alur login.
 */
export const createSession = async ({
  userId,
  userAgent,
  ipAddress,
}: CreateSessionInput) => {
  await cleanupExpired().catch(() => undefined);

  const now = new Date();
  const rawToken = generateOpaqueToken();
  const tokenHash = hashRefreshToken(rawToken);
  const familyId = crypto.randomUUID();
  const expiresAt = computeExpiresAt(now);

  const session = await prisma.refreshSession.create({
    data: {
      userId,
      tokenHash,
      familyId,
      expiresAt,
      userAgent: userAgent ? userAgent.slice(0, 512) : null,
      ipAddress: ipAddress ? ipAddress.slice(0, 128) : null,
    },
  });

  return { rawToken, session };
};

/**
 * Validasi refresh token, rotasi atomik (revoke lama + terbitkan token baru dengan
 * familyId sama), dan blokir family bila terjadi token reuse / user nonaktif.
 */
export const rotateSession = async (
  rawToken: string,
  meta: SessionClientMeta = {}
) => {
  await cleanupExpired().catch(() => undefined);

  const now = new Date();
  const tokenHash = hashRefreshToken(rawToken);

  const outcome = await prisma.$transaction(async (tx) => {
    const existing = await tx.refreshSession.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: { role: true },
        },
      },
    });

    if (!existing) {
      return { kind: 'INVALID' as const };
    }

    if (existing.revokedAt !== null) {
      await detectReuse(existing.familyId, tx, now);
      return { kind: 'REUSED' as const };
    }

    if (existing.expiresAt <= now) {
      await tx.refreshSession.updateMany({
        where: { id: existing.id, revokedAt: null },
        data: { revokedAt: now },
      });
      return { kind: 'EXPIRED' as const };
    }

    if (!existing.user.isActive) {
      await detectReuse(existing.familyId, tx, now);
      return { kind: 'INACTIVE_USER' as const };
    }

    const revoked = await tx.refreshSession.updateMany({
      where: { id: existing.id, revokedAt: null },
      data: { revokedAt: now },
    });

    if (revoked.count === 0) {
      await detectReuse(existing.familyId, tx, now);
      return { kind: 'REUSED' as const };
    }

    const nextRawToken = generateOpaqueToken();
    const nextTokenHash = hashRefreshToken(nextRawToken);
    const nextSession = await tx.refreshSession.create({
      data: {
        userId: existing.userId,
        tokenHash: nextTokenHash,
        familyId: existing.familyId,
        expiresAt: computeExpiresAt(now),
        userAgent: meta.userAgent !== undefined
          ? meta.userAgent?.slice(0, 512) ?? null
          : existing.userAgent,
        ipAddress: meta.ipAddress !== undefined
          ? meta.ipAddress?.slice(0, 128) ?? null
          : existing.ipAddress,
      },
    });

    return {
      kind: 'ROTATED' as const,
      rawToken: nextRawToken,
      session: nextSession,
      user: existing.user,
    };
  });

  if (outcome.kind === 'INVALID') {
    throw new AppError(401, 'AUTH_ERROR', 'Refresh token tidak valid');
  }
  if (outcome.kind === 'REUSED') {
    throw new AppError(401, 'AUTH_ERROR', 'Terdeteksi penggunaan ulang refresh token (sesi dicabut)');
  }
  if (outcome.kind === 'EXPIRED') {
    throw new AppError(401, 'AUTH_ERROR', 'Refresh token sudah kedaluwarsa');
  }
  if (outcome.kind === 'INACTIVE_USER') {
    throw new AppError(401, 'AUTH_ERROR', 'Akun Anda telah dinonaktifkan');
  }

  return outcome;
};

/**
 * Cabut satu refresh session secara idempoten (untuk logout) dan kembalikan userId pemilik session bila ditemukan.
 */
export const revokeByToken = async (rawToken: string): Promise<string | null> => {
  if (!rawToken) return null;
  const tokenHash = hashRefreshToken(rawToken);
  const existing = await prisma.refreshSession.findUnique({
    where: { tokenHash },
    select: { userId: true },
  });

  await prisma.refreshSession.updateMany({
    where: {
      tokenHash,
      revokedAt: null,
    },
    data: {
      revokedAt: new Date(),
    },
  });

  return existing?.userId ?? null;
};
