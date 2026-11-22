import { Prisma, PrismaClient } from '@prisma/client';
import { Request } from 'express';
import prisma from '../prisma/client';
import { AuditAction } from '../domain/audit-actions';
import { AuditQueryInput } from '../validators/audit.validator';

export type AuditDbClient = PrismaClient | Prisma.TransactionClient;

export interface AuditContext {
  actorId?: string | null;
  ip?: string;
  userAgent?: string;
}

export interface RecordAuditInput {
  actorId?: string | null;
  action: AuditAction;
  resourceType: string;
  resourceId?: string | null;
  oldValues?: unknown;
  newValues?: unknown;
  ip?: string;
  userAgent?: string;
}

const SENSITIVE_KEY_PATTERN = /password|token|secret|hash/i;

const isPrismaDecimal = (value: unknown): boolean =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as any).fixed === 'undefined' &&
  typeof (value as any).toFixed === 'function' &&
  typeof (value as any).toNumber === 'function' &&
  'd' in (value as any) &&
  'e' in (value as any) &&
  's' in (value as any);

/**
 * Menghapus secara rekursif seluruh key sensitif (password/token/secret/hash)
 * serta menormalkan tipe non-JSON seperti Date dan Prisma.Decimal.
 */
export const redactSensitive = (
  value: unknown,
  seen: WeakSet<object> = new WeakSet()
): unknown => {
  if (value === null || value === undefined) return value;
  if (typeof value === 'bigint') return value.toString();
  if (typeof value !== 'object') return value;
  if (value instanceof Date) return value.toISOString();
  if (isPrismaDecimal(value)) return Number(String(value));

  if (seen.has(value)) return '[Circular]';
  seen.add(value);

  if (Array.isArray(value)) {
    return value.map((item) => redactSensitive(item, seen));
  }

  const sanitized: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) continue;
    if (val === undefined) continue;
    sanitized[key] = redactSensitive(val, seen);
  }
  return sanitized;
};

const canonicalNormalize = (value: unknown): unknown => {
  if (value === undefined) return null;
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(canonicalNormalize);

  const sorted: Record<string, unknown> = {};
  for (const key of Object.keys(value as Record<string, unknown>).sort()) {
    sorted[key] = canonicalNormalize((value as Record<string, unknown>)[key]);
  }
  return sorted;
};

/**
 * Membandingkan dua snapshot dan hanya mengembalikan field yang berubah
 * (setelah redaksi field sensitif dan mengabaikan field metadata default).
 */
export const diffChanges = (
  before: Record<string, any> | null | undefined,
  after: Record<string, any> | null | undefined,
  ignoredFields: readonly string[] = ['createdAt', 'updatedAt']
): { oldValues: Record<string, unknown>; newValues: Record<string, unknown> } => {
  const safeBefore = (redactSensitive(before || {}) as Record<string, unknown>) || {};
  const safeAfter = (redactSensitive(after || {}) as Record<string, unknown>) || {};
  const ignored = new Set(ignoredFields);
  const allKeys = new Set([...Object.keys(safeBefore), ...Object.keys(safeAfter)]);

  const oldValues: Record<string, unknown> = {};
  const newValues: Record<string, unknown> = {};

  for (const key of allKeys) {
    if (ignored.has(key)) continue;
    const prevVal = safeBefore[key];
    const nextVal = safeAfter[key];
    if (
      JSON.stringify(canonicalNormalize(prevVal)) !==
      JSON.stringify(canonicalNormalize(nextVal))
    ) {
      oldValues[key] = prevVal ?? null;
      newValues[key] = nextVal ?? null;
    }
  }

  return { oldValues, newValues };
};

export const getAuditContext = (req: Request): AuditContext => ({
  actorId: req.user?.userId ?? null,
  ip: req.ip || req.socket?.remoteAddress || undefined,
  userAgent: req.get('user-agent') || undefined,
});

/**
 * Mencatat event audit append-only menggunakan PrismaClient atau TransactionClient.
 */
export const recordAudit = async (
  client: AuditDbClient,
  entry: RecordAuditInput
) => {
  const sanitizedOld =
    entry.oldValues !== undefined && entry.oldValues !== null
      ? (redactSensitive(entry.oldValues) as Prisma.InputJsonValue)
      : undefined;
  const sanitizedNew =
    entry.newValues !== undefined && entry.newValues !== null
      ? (redactSensitive(entry.newValues) as Prisma.InputJsonValue)
      : undefined;

  return client.auditLog.create({
    data: {
      userId: entry.actorId || null,
      action: entry.action,
      resourceType: entry.resourceType,
      resourceId: entry.resourceId ?? null,
      oldValues: sanitizedOld,
      newValues: sanitizedNew,
      ipAddress: entry.ip ? entry.ip.slice(0, 128) : null,
      userAgent: entry.userAgent ? entry.userAgent.slice(0, 512) : null,
    },
  });
};

export const getAuditLogs = async (query: Partial<AuditQueryInput> = {}) => {
  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 20;
  const skip = (page - 1) * limit;
  const sortOrder: 'asc' | 'desc' = query.sortOrder === 'asc' ? 'asc' : 'desc';

  const where: Prisma.AuditLogWhereInput = {};
  if (query.userId) where.userId = query.userId;
  if (query.action) where.action = query.action;
  if (query.resourceType) where.resourceType = query.resourceType;
  if (query.resourceId) where.resourceId = query.resourceId;

  if (query.dateFrom || query.dateTo) {
    const createdAtFilter: Prisma.DateTimeFilter = {};
    if (query.dateFrom) {
      createdAtFilter.gte = new Date(query.dateFrom);
    }
    if (query.dateTo) {
      const dateOnlyMatch = /^\d{4}-\d{2}-\d{2}$/.test(query.dateTo);
      createdAtFilter.lte = dateOnlyMatch
        ? new Date(`${query.dateTo}T23:59:59.999Z`)
        : new Date(query.dateTo);
    }
    where.createdAt = createdAtFilter;
  }

  const [total, data] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: sortOrder },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
      },
    }),
  ]);

  return {
    data,
    meta: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
};
