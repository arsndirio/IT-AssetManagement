import fs from 'fs';
import path from 'path';
import { AssetStatus, AssetCondition, Prisma } from '@prisma/client';
import QRCode from 'qrcode';
import prisma from '../prisma/client';
import { env } from '../config/env';
import * as maintenanceService from './maintenance.service';
import { LoadedAssetPhoto, loadAssetPhoto } from './photo-storage.service';
import { AppError } from '../utils/app-error';
import {
  assertTransition,
  assertTransferTransition,
  buildHistoryMetadata,
  LifecycleAction,
} from '../domain/asset-lifecycle';
import { AUDIT_ACTIONS, AUDIT_RESOURCE_TYPES, AuditAction } from '../domain/audit-actions';
import { buildWarrantyFilterWhere, deriveWarrantyInfo, WarrantyStatus } from '../domain/warranty';
import { AuditContext, diffChanges, recordAudit } from './audit.service';

export const getAll = async (query: any = {}) => {
  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 10;
  const skip = (page - 1) * limit;
  const sortBy: string = query.sortBy || 'createdAt';
  const sortOrder: 'asc' | 'desc' = query.sortOrder === 'asc' ? 'asc' : 'desc';
  const now = new Date();

  // Build where clause
  const where: Prisma.AssetWhereInput = { deletedAt: null };
  
  if (query.status) {
    where.status = query.status;
  }
  
  if (query.categoryId) {
    where.categoryId = query.categoryId;
  }

  if (query.warrantyStatus) {
    Object.assign(where, buildWarrantyFilterWhere(query.warrantyStatus as WarrantyStatus, now));
  }

  if (query.search) {
    where.OR = [
      { model: { contains: query.search, mode: 'insensitive' } },
      { assetTag: { contains: query.search, mode: 'insensitive' } },
      { serialNumber: { contains: query.search, mode: 'insensitive' } }
    ];
  }

  const primarySort: Prisma.AssetOrderByWithRelationInput =
    sortBy === 'warrantyExpiry'
      ? { warrantyExpiry: { sort: sortOrder, nulls: 'last' } }
      : { [sortBy]: sortOrder };

  const orderBy: Prisma.AssetOrderByWithRelationInput[] =
    sortBy === 'createdAt'
      ? [{ createdAt: sortOrder }]
      : [primarySort, { createdAt: 'desc' }];

  const [total, rawData] = await Promise.all([
    prisma.asset.count({ where }),
    prisma.asset.findMany({
      where,
      skip,
      take: limit,
      orderBy,
      select: {
        id: true,
        assetTag: true,
        serialNumber: true,
        model: true,
        condition: true,
        status: true,
        photoUrl: true,
        specifications: true,
        notes: true,
        vendorId: true,
        categoryId: true,
        brandId: true,
        locationId: true,
        category: { select: { id: true, name: true } },
        brand: { select: { id: true, name: true } },
        location: { select: { id: true, name: true } },
        vendor: { select: { id: true, name: true, contactInfo: true } },
        assignedTo: {
          select: {
            id: true,
            user: { select: { id: true, fullName: true } }
          }
        },
        maintenance: {
          where: { status: 'IN_PROGRESS' },
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { id: true }
        },
        purchaseDate: true,
        purchasePrice: true,
        warrantyExpiry: true,
        createdAt: true,
        updatedAt: true
      }
    })
  ]);

  const data = rawData.map((asset) => ({
    ...asset,
    ...deriveWarrantyInfo(asset.warrantyExpiry, now),
  }));

  return {
    data,
    meta: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit)
    }
  };
};

export const getById = async (id: string) => {
  const asset = await prisma.asset.findFirst({
    where: { id, deletedAt: null },
    include: {
      category: true,
      brand: true,
      location: true,
      vendor: true,
      assignedTo: {
        include: {
          user: true,
          department: true,
        }
      },
      assignments: {
        orderBy: { assignedDate: 'desc' },
        include: { 
          employee: {
            include: { user: true }
          }
        }
      },
      maintenance: {
        orderBy: { maintenanceDate: 'desc' },
        include: { vendor: true }
      },
      transfers: {
        orderBy: { transferDate: 'desc' },
        include: {
          fromEmployee: { include: { user: { select: { id: true, fullName: true } } } },
          toEmployee: { include: { user: { select: { id: true, fullName: true } } } },
          fromLocation: { select: { id: true, name: true } },
          toLocation: { select: { id: true, name: true } },
        },
      },
      histories: {
        orderBy: { createdAt: 'desc' },
      },
    }
  });
  if (!asset) throw new AppError(404, 'NOT_FOUND', 'Aset tidak ditemukan');

  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const actorIds = Array.from(
    new Set([
      ...asset.histories.map((h) => h.changedBy),
      ...asset.transfers.map((t) => t.transferredBy),
    ].filter((v) => uuidPattern.test(v)))
  );
  const actors = actorIds.length
    ? await prisma.user.findMany({
        where: { id: { in: actorIds } },
        select: { id: true, fullName: true, email: true },
      })
    : [];
  const actorMap = new Map(actors.map((u) => [u.id, u.fullName]));

  return {
    ...asset,
    ...deriveWarrantyInfo(asset.warrantyExpiry),
    transfers: asset.transfers.map((t) => ({
      ...t,
      transferredByName: actorMap.get(t.transferredBy) ?? null,
    })),
    histories: asset.histories.map((h) => ({
      ...h,
      actorName: actorMap.get(h.changedBy) ?? null,
    })),
  };
};

const MAX_AUTO_TAG_ATTEMPTS = 5;

const getNextYearlyAssetTag = async (tx: Prisma.TransactionClient, year: number): Promise<string> => {
  const prefix = `AST-${year}-`;
  const existing = await tx.asset.findMany({
    where: { assetTag: { startsWith: prefix } },
    select: { assetTag: true },
  });

  const tagRegex = new RegExp(`^AST-${year}-(\\d+)$`);
  let maxNumber = 0;
  for (const row of existing) {
    const match = row.assetTag.match(tagRegex);
    if (match) {
      const seq = Number.parseInt(match[1], 10);
      if (Number.isFinite(seq) && seq > maxNumber) {
        maxNumber = seq;
      }
    }
  }

  return `${prefix}${String(maxNumber + 1).padStart(3, '0')}`;
};

const isAssetTagP2002Error = (err: unknown): boolean => {
  if (!(err instanceof Prisma.PrismaClientKnownRequestError) || err.code !== 'P2002') {
    return false;
  }
  const target = (err.meta as { target?: unknown } | undefined)?.target;
  if (Array.isArray(target)) {
    return target.some((field) => String(field).toLowerCase().includes('asset_tag') || String(field).toLowerCase().includes('assettag'));
  }
  if (typeof target === 'string') {
    return target.toLowerCase().includes('asset_tag') || target.toLowerCase().includes('assettag');
  }
  return false;
};

const API_ROOT_DIR = path.resolve(__dirname, '../..');
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const resolveUploadRoot = (): string => {
  return path.isAbsolute(env.UPLOAD_DIR)
    ? path.resolve(env.UPLOAD_DIR)
    : path.resolve(API_ROOT_DIR, env.UPLOAD_DIR);
};

export const resolveSafePhotoAbsolutePath = (photoUrl: string): string => {
  if (!photoUrl || photoUrl.includes('\0') || photoUrl.includes('..')) {
    throw new AppError(400, 'BAD_REQUEST', 'Path foto tidak valid');
  }

  const relativePart = photoUrl.replace(/^[\\/]+/, '').replace(/^uploads[\\/]+/i, '');
  if (!relativePart || path.isAbsolute(relativePart) || relativePart.includes('..')) {
    throw new AppError(400, 'BAD_REQUEST', 'Path foto tidak valid');
  }

  const uploadRoot = resolveUploadRoot();
  const resolvedPath = path.resolve(uploadRoot, relativePart);
  const relFromRoot = path.relative(uploadRoot, resolvedPath);

  if (!relFromRoot || relFromRoot.startsWith('..') || path.isAbsolute(relFromRoot)) {
    throw new AppError(400, 'BAD_REQUEST', 'Path foto tidak valid');
  }

  return resolvedPath;
};

const authorizeAssetPhotoAccess = async (
  id: string,
  actor?: { userId?: string; roleName?: string }
): Promise<string> => {
  if (!UUID_PATTERN.test(id)) {
    throw new AppError(400, 'BAD_REQUEST', 'ID aset tidak valid');
  }

  const asset = await prisma.asset.findFirst({
    where: { id, deletedAt: null },
    select: {
      id: true,
      photoUrl: true,
      assignedToId: true,
    },
  });

  if (!asset) {
    throw new AppError(404, 'NOT_FOUND', 'Aset tidak ditemukan');
  }

  if (actor?.roleName === 'EMPLOYEE') {
    const employee = actor.userId
      ? await prisma.employee.findUnique({
          where: { userId: actor.userId },
          select: { id: true },
        })
      : null;

    if (!employee || asset.assignedToId !== employee.id) {
      throw new AppError(403, 'FORBIDDEN', 'Anda tidak memiliki izin mengakses foto aset ini');
    }
  } else if (actor?.roleName !== 'ADMIN' && actor?.roleName !== 'IT_STAFF') {
    throw new AppError(403, 'FORBIDDEN', 'Akses ditolak: Izin tidak cukup.');
  }

  if (!asset.photoUrl) {
    throw new AppError(404, 'NOT_FOUND', 'Foto aset tidak ditemukan');
  }

  return asset.photoUrl;
};

export const getAssetPhotoPath = async (
  id: string,
  actor?: { userId?: string; roleName?: string }
): Promise<string> => {
  const photoUrl = await authorizeAssetPhotoAccess(id, actor);
  const resolvedPath = resolveSafePhotoAbsolutePath(photoUrl);

  try {
    await fs.promises.access(resolvedPath, fs.constants.R_OK);
  } catch {
    throw new AppError(404, 'NOT_FOUND', 'File foto aset tidak ditemukan');
  }

  return resolvedPath;
};

export const getAssetPhotoResource = async (
  id: string,
  actor?: { userId?: string; roleName?: string }
): Promise<LoadedAssetPhoto> => {
  const photoUrl = await authorizeAssetPhotoAccess(id, actor);
  return loadAssetPhoto(photoUrl, resolveSafePhotoAbsolutePath);
};

export const generateAssetQrPng = async (id: string): Promise<Buffer> => {
  const asset = await prisma.asset.findFirst({
    where: { id, deletedAt: null },
    select: { id: true },
  });
  if (!asset) {
    throw new AppError(404, 'NOT_FOUND', 'Aset tidak ditemukan');
  }

  const baseUrl = env.APP_PUBLIC_URL.replace(/\/+$/, '');
  const qrPayloadUrl = `${baseUrl}/assets/${asset.id}`;
  return QRCode.toBuffer(qrPayloadUrl, {
    type: 'png',
    width: 320,
    margin: 2,
    errorCorrectionLevel: 'M',
  });
};

export const create = async (data: any, createdBy: string, auditCtx?: AuditContext) => {
  const manualTag =
    typeof data.assetTag === 'string' && data.assetTag.trim().length > 0
      ? data.assetTag.trim()
      : undefined;

  const existingSerial = await prisma.asset.findFirst({
    where: { serialNumber: data.serialNumber },
    select: { id: true },
  });
  if (existingSerial) {
    throw new AppError(409, 'CONFLICT', 'Serial number atau Asset Tag sudah digunakan');
  }

  if (manualTag) {
    const existingTag = await prisma.asset.findFirst({
      where: { assetTag: manualTag },
      select: { id: true },
    });
    if (existingTag) {
      throw new AppError(409, 'CONFLICT', 'Serial number atau Asset Tag sudah digunakan');
    }
  }

  const currentYear = new Date().getFullYear();
  const maxAttempts = manualTag ? 1 : MAX_AUTO_TAG_ATTEMPTS;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await prisma.$transaction(async (tx) => {
        const resolvedTag = manualTag ?? (await getNextYearlyAssetTag(tx, currentYear));

        const created = await tx.asset.create({
          data: {
            model: data.name,
            serialNumber: data.serialNumber,
            assetTag: resolvedTag,
            status: AssetStatus.AVAILABLE,
            condition: data.condition as AssetCondition,
            categoryId: data.categoryId,
            brandId: data.brandId,
            locationId: data.locationId,
            vendorId: data.vendorId,
            purchaseDate: data.purchaseDate ? new Date(data.purchaseDate) : null,
            warrantyExpiry: data.warrantyExpiry ? new Date(data.warrantyExpiry) : null,
            purchasePrice: data.purchaseCost,
            specifications:
              data.specifications && Object.keys(data.specifications).length > 0
                ? data.specifications
                : Prisma.DbNull,
            notes: data.notes ?? null,
            createdBy: createdBy,
          },
        });

        await recordAudit(tx, {
          actorId: auditCtx?.actorId,
          action: AUDIT_ACTIONS.CREATE,
          resourceType: AUDIT_RESOURCE_TYPES.ASSET,
          resourceId: created.id,
          newValues: created,
          ip: auditCtx?.ip,
          userAgent: auditCtx?.userAgent,
        });

        return created;
      });
    } catch (err) {
      if (!manualTag && isAssetTagP2002Error(err) && attempt < maxAttempts) {
        continue;
      }
      throw err;
    }
  }

  throw new AppError(409, 'CONFLICT', 'Gagal menghasilkan Asset Tag otomatis setelah beberapa percobaan, silakan coba lagi');
};

export const update = async (
  id: string,
  data: any,
  auditCtx?: AuditContext,
  submittedAssetTag?: unknown
) => {
  return prisma.$transaction(async (tx) => {
    const asset = await tx.asset.findFirst({ where: { id, deletedAt: null } });
    if (!asset) throw new AppError(404, 'NOT_FOUND', 'Aset tidak ditemukan');

    if (submittedAssetTag !== undefined) {
      const normalizedSubmitted =
        submittedAssetTag === null ? '' : String(submittedAssetTag).trim();
      if (normalizedSubmitted !== asset.assetTag) {
        throw new AppError(400, 'BAD_REQUEST', 'Asset tag bersifat permanen dan tidak dapat diubah');
      }
    }

    if (data.serialNumber) {
      const existing = await tx.asset.findFirst({
        where: {
          id: { not: id },
          serialNumber: data.serialNumber,
        },
      });
      if (existing) throw new AppError(409, 'CONFLICT', 'Serial number atau Asset Tag sudah digunakan');
    }

    const updateData: any = { ...data };
    delete updateData.status;
    delete updateData.assignedToId;
    delete updateData.assetTag;
    if (data.name) {
      updateData.model = data.name;
      delete updateData.name;
    }
    if (data.purchaseCost !== undefined) {
      updateData.purchasePrice = data.purchaseCost;
      delete updateData.purchaseCost;
    }
    if (data.purchaseDate !== undefined) {
      updateData.purchaseDate = data.purchaseDate ? new Date(data.purchaseDate) : null;
    }
    if (data.warrantyExpiry !== undefined) {
      updateData.warrantyExpiry = data.warrantyExpiry ? new Date(data.warrantyExpiry) : null;
    }
    if (data.specifications !== undefined) {
      updateData.specifications =
        data.specifications && Object.keys(data.specifications).length > 0
          ? data.specifications
          : Prisma.DbNull;
    }

    const updated = await tx.asset.updateMany({
      where: { id, deletedAt: null },
      data: updateData,
    });
    if (updated.count === 0) {
      throw new AppError(404, 'NOT_FOUND', 'Aset tidak ditemukan');
    }

    const updatedAsset = await tx.asset.findFirst({ where: { id, deletedAt: null } });
    if (!updatedAsset) {
      throw new AppError(404, 'NOT_FOUND', 'Aset tidak ditemukan');
    }

    const { oldValues, newValues } = diffChanges(asset, updatedAsset);
    await recordAudit(tx, {
      actorId: auditCtx?.actorId,
      action: AUDIT_ACTIONS.UPDATE,
      resourceType: AUDIT_RESOURCE_TYPES.ASSET,
      resourceId: id,
      oldValues,
      newValues,
      ip: auditCtx?.ip,
      userAgent: auditCtx?.userAgent,
    });

    return updatedAsset;
  });
};

export const updatePhoto = async (id: string, photoUrl: string, auditCtx?: AuditContext) => {
  return prisma.$transaction(async (tx) => {
    const before = await tx.asset.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, photoUrl: true },
    });
    if (!before) {
      throw new AppError(404, 'NOT_FOUND', 'Aset tidak ditemukan');
    }

    const updated = await tx.asset.updateMany({
      where: { id, deletedAt: null },
      data: { photoUrl },
    });
    if (updated.count === 0) {
      throw new AppError(404, 'NOT_FOUND', 'Aset tidak ditemukan');
    }

    await recordAudit(tx, {
      actorId: auditCtx?.actorId,
      action: AUDIT_ACTIONS.UPLOAD_PHOTO,
      resourceType: AUDIT_RESOURCE_TYPES.ASSET,
      resourceId: id,
      oldValues: { photoUrl: before.photoUrl },
      newValues: { photoUrl },
      ip: auditCtx?.ip,
      userAgent: auditCtx?.userAgent,
    });

    return tx.asset.findFirst({ where: { id, deletedAt: null } });
  });
};

type ReasonLifecycleAction = Extract<
  LifecycleAction,
  'mark-damaged' | 'mark-lost' | 'restore' | 'retire'
>;

const buildReasonDescription = (
  action: ReasonLifecycleAction,
  fromStatus: AssetStatus,
  toStatus: AssetStatus,
  reason: string
): string => {
  switch (action) {
    case 'mark-damaged':
      return `Aset ditandai rusak: ${reason}`;
    case 'mark-lost':
      return `Aset ditandai hilang: ${reason}`;
    case 'restore':
      return `Aset dipulihkan (${fromStatus} → ${toStatus}): ${reason}`;
    case 'retire':
      return `Aset dipensiunkan (RETIRED): ${reason}`;
  }
};

const LIFECYCLE_AUDIT_ACTION: Record<ReasonLifecycleAction, AuditAction> = {
  'mark-damaged': AUDIT_ACTIONS.MARK_DAMAGED,
  'mark-lost': AUDIT_ACTIONS.MARK_LOST,
  restore: AUDIT_ACTIONS.RESTORE,
  retire: AUDIT_ACTIONS.RETIRE,
};

const executeReasonLifecycleAction = async (
  assetId: string,
  action: ReasonLifecycleAction,
  reason: string,
  actor: string,
  actorRole: string,
  auditCtx?: AuditContext
) => {
  return prisma.$transaction(async (tx) => {
    const asset = await tx.asset.findUnique({ where: { id: assetId } });
    if (!asset || asset.deletedAt !== null) {
      throw new AppError(404, 'NOT_FOUND', 'Aset tidak ditemukan');
    }

    const transition = assertTransition(action, asset.status, actorRole);
    const wasAssigned = asset.status === AssetStatus.ASSIGNED;

    const updateResult = await tx.asset.updateMany({
      where: {
        id: assetId,
        deletedAt: null,
        status: asset.status,
        ...(wasAssigned ? { assignedToId: asset.assignedToId } : {}),
      },
      data: {
        status: transition.to,
        assignedToId: null,
      },
    });

    if (updateResult.count === 0) {
      throw new AppError(409, 'CONFLICT', 'Status aset berubah sebelum aksi selesai diproses.');
    }

    let autoReturned = false;
    if (wasAssigned && (action === 'mark-damaged' || action === 'mark-lost')) {
      const activeAssignment = await tx.assetAssignment.findFirst({
        where: { assetId, returnedDate: null },
        orderBy: { assignedDate: 'desc' },
      });

      if (activeAssignment) {
        autoReturned = true;
        const autoReturnTag =
          action === 'mark-lost'
            ? `[Auto-Return] Marked lost: ${reason}`
            : `[Auto-Return] Marked damaged: ${reason}`;

        await tx.assetAssignment.update({
          where: { id: activeAssignment.id },
          data: {
            returnedDate: new Date(),
            notes: activeAssignment.notes
              ? `${activeAssignment.notes}\n${autoReturnTag}`
              : autoReturnTag,
          },
        });
      }
    }

    if (action === 'mark-damaged' || action === 'mark-lost' || action === 'retire') {
      await tx.maintenanceRecord.updateMany({
        where: { assetId, status: 'PENDING' },
        data: {
          status: 'CANCELLED',
          completionDate: new Date(),
          actionTaken: `[Ditutup Otomatis (${transition.to})] ${reason}`,
        },
      });
    }

    await tx.assetHistory.create({
      data: {
        assetId,
        actionType: transition.historyActionType,
        description: buildReasonDescription(action, asset.status, transition.to, reason),
        changedBy: actor,
        metadata: buildHistoryMetadata({
          from: asset.status,
          to: transition.to,
          reason,
          actor,
          extra: autoReturned ? { autoReturned: true } : undefined,
        }),
      },
    });

    await recordAudit(tx, {
      actorId: auditCtx?.actorId,
      action: LIFECYCLE_AUDIT_ACTION[action],
      resourceType: AUDIT_RESOURCE_TYPES.ASSET,
      resourceId: assetId,
      oldValues: {
        status: asset.status,
        assignedToId: asset.assignedToId,
      },
      newValues: {
        status: transition.to,
        assignedToId: null,
        reason,
        ...(autoReturned ? { autoReturned: true } : {}),
      },
      ip: auditCtx?.ip,
      userAgent: auditCtx?.userAgent,
    });

    return tx.asset.findUnique({
      where: { id: assetId },
      include: {
        assignedTo: {
          include: { user: true, department: true },
        },
      },
    });
  });
};

export const markDamaged = async (
  assetId: string,
  reason: string,
  actor: string,
  actorRole: string,
  auditCtx?: AuditContext
) => executeReasonLifecycleAction(assetId, 'mark-damaged', reason, actor, actorRole, auditCtx);

export const markLost = async (
  assetId: string,
  reason: string,
  actor: string,
  actorRole: string,
  auditCtx?: AuditContext
) => executeReasonLifecycleAction(assetId, 'mark-lost', reason, actor, actorRole, auditCtx);

export const restoreAsset = async (
  assetId: string,
  reason: string,
  actor: string,
  actorRole: string,
  auditCtx?: AuditContext
) => executeReasonLifecycleAction(assetId, 'restore', reason, actor, actorRole, auditCtx);

export const retireAsset = async (
  assetId: string,
  reason: string,
  actor: string,
  actorRole: string,
  auditCtx?: AuditContext
) => executeReasonLifecycleAction(assetId, 'retire', reason, actor, actorRole, auditCtx);

export const remove = async (id: string, auditCtx?: AuditContext) => {
  return prisma.$transaction(async (tx) => {
    const asset = await tx.asset.findUnique({ where: { id } });
    if (!asset || asset.deletedAt !== null) {
      throw new AppError(404, 'NOT_FOUND', 'Aset tidak ditemukan');
    }
    if (asset.status !== 'AVAILABLE') {
      throw new AppError(409, 'CONFLICT', 'Tidak dapat menghapus aset yang sedang dipinjam atau dalam perbaikan.');
    }

    const deletedAt = new Date();
    const updateResult = await tx.asset.updateMany({
      where: { id, deletedAt: null, status: 'AVAILABLE' },
      data: { deletedAt },
    });

    if (updateResult.count === 0) {
      throw new AppError(409, 'CONFLICT', 'Status aset berubah sebelum berhasil dihapus.');
    }

    await recordAudit(tx, {
      actorId: auditCtx?.actorId,
      action: AUDIT_ACTIONS.DELETE,
      resourceType: AUDIT_RESOURCE_TYPES.ASSET,
      resourceId: id,
      oldValues: asset,
      newValues: { deletedAt },
      ip: auditCtx?.ip,
      userAgent: auditCtx?.userAgent,
    });

    return true;
  });
};

export const assignAsset = async (
  assetId: string,
  employeeId: string,
  assignedBy: string,
  notes?: string,
  actorRole: string = 'ADMIN',
  auditCtx?: AuditContext
) => {
  const employee = await prisma.employee.findUnique({ where: { id: employeeId } });
  if (!employee) throw new AppError(404, 'NOT_FOUND', 'Karyawan tidak ditemukan');

  return prisma.$transaction(async (tx) => {
    const asset = await tx.asset.findUnique({ where: { id: assetId } });

    if (!asset || asset.deletedAt !== null) {
      throw new AppError(404, 'NOT_FOUND', 'Aset tidak ditemukan');
    }

    const transition = assertTransition('assign', asset.status, actorRole);

    if (asset.assignedToId !== null) {
      throw new AppError(409, 'CONFLICT', 'Aset sudah dipinjam oleh karyawan lain');
    }

    const updateResult = await tx.asset.updateMany({
      where: {
        id: assetId,
        deletedAt: null,
        status: AssetStatus.AVAILABLE,
        assignedToId: null,
      },
      data: {
        status: transition.to,
        assignedToId: employeeId,
      }
    });

    if (updateResult.count === 0) {
      throw new AppError(409, 'CONFLICT', 'Aset sudah di-assign oleh orang lain');
    }

    await tx.assetAssignment.create({
      data: {
        assetId,
        employeeId,
        assignedDate: new Date(),
        assignedBy,
        notes
      }
    });

    await tx.assetHistory.create({
      data: {
        assetId,
        actionType: transition.historyActionType,
        description: notes ? `Aset di-assign ke karyawan (${notes})` : 'Aset di-assign ke karyawan',
        changedBy: assignedBy,
        metadata: buildHistoryMetadata({
          from: asset.status,
          to: transition.to,
          reason: notes || undefined,
          actor: assignedBy,
          extra: { employeeId },
        }),
      }
    });

    await recordAudit(tx, {
      actorId: auditCtx?.actorId,
      action: AUDIT_ACTIONS.ASSIGN,
      resourceType: AUDIT_RESOURCE_TYPES.ASSET,
      resourceId: assetId,
      oldValues: {
        status: asset.status,
        assignedToId: null,
      },
      newValues: {
        status: transition.to,
        assignedToId: employeeId,
        ...(notes ? { notes } : {}),
      },
      ip: auditCtx?.ip,
      userAgent: auditCtx?.userAgent,
    });

    const updatedAsset = await tx.asset.findUnique({
      where: { id: assetId },
      include: {
        assignedTo: {
          include: { user: true, department: true }
        }
      }
    });

    return updatedAsset;
  });
};

export const returnAsset = async (
  assetId: string,
  notes?: string,
  actorId: string = 'SYSTEM',
  actorRole: string = 'ADMIN',
  auditCtx?: AuditContext
) => {
  return prisma.$transaction(async (tx) => {
    const asset = await tx.asset.findUnique({ where: { id: assetId } });
    if (!asset || asset.deletedAt !== null) throw new AppError(404, 'NOT_FOUND', 'Aset tidak ditemukan');

    const transition = assertTransition('return', asset.status, actorRole);

    const updateResult = await tx.asset.updateMany({
      where: { id: assetId, deletedAt: null, status: AssetStatus.ASSIGNED },
      data: {
        status: transition.to,
        assignedToId: null,
      }
    });

    if (updateResult.count === 0) {
      throw new AppError(409, 'CONFLICT', 'Aset tidak dalam status dipinjam, tidak dapat di-return.');
    }

    const activeAssignment = await tx.assetAssignment.findFirst({
      where: { assetId, returnedDate: null },
      orderBy: { assignedDate: 'desc' }
    });

    if (activeAssignment) {
      await tx.assetAssignment.update({
        where: { id: activeAssignment.id },
        data: {
          returnedDate: new Date(),
          notes: notes ? (activeAssignment.notes ? `${activeAssignment.notes}\nReturn Notes: ${notes}` : `Return Notes: ${notes}`) : activeAssignment.notes
        }
      });
    }

    await tx.assetHistory.create({
      data: {
        assetId,
        actionType: transition.historyActionType,
        description: notes ? `Aset dikembalikan: ${notes}` : 'Aset dikembalikan',
        changedBy: actorId,
        metadata: buildHistoryMetadata({
          from: asset.status,
          to: transition.to,
          reason: notes || undefined,
          actor: actorId,
          extra: asset.assignedToId ? { previousEmployeeId: asset.assignedToId } : undefined,
        }),
      }
    });

    await recordAudit(tx, {
      actorId: auditCtx?.actorId,
      action: AUDIT_ACTIONS.RETURN,
      resourceType: AUDIT_RESOURCE_TYPES.ASSET,
      resourceId: assetId,
      oldValues: {
        status: asset.status,
        assignedToId: asset.assignedToId,
      },
      newValues: {
        status: transition.to,
        assignedToId: null,
        ...(notes ? { notes } : {}),
      },
      ip: auditCtx?.ip,
      userAgent: auditCtx?.userAgent,
    });

    const updatedAsset = await tx.asset.findUnique({ where: { id: assetId } });
    return updatedAsset;
  });
};

export const startMaintenance = async (
  assetId: string,
  data: any,
  createdBy: string,
  actorRole: string = 'ADMIN',
  auditCtx?: AuditContext
) => {
  return maintenanceService.startMaintenance(
    assetId,
    data,
    createdBy,
    actorRole,
    'maintenance/start',
    auditCtx
  );
};

export const completeMaintenance = async (
  assetId: string,
  data: any,
  actor: string = 'SYSTEM',
  actorRole: string = 'ADMIN',
  auditCtx?: AuditContext
) => {
  const asset = await prisma.asset.findUnique({ where: { id: assetId } });
  if (!asset || asset.deletedAt !== null) {
    throw new AppError(404, 'NOT_FOUND', 'Aset tidak ditemukan');
  }
  assertTransition(
    data?.outcome === 'DAMAGED' ? 'maintenance/complete-damaged' : 'maintenance/complete',
    asset.status,
    actorRole
  );

  const activeMaintenance = await prisma.maintenanceRecord.findFirst({
    where: { assetId, status: 'IN_PROGRESS' },
    orderBy: { maintenanceDate: 'desc' },
  });

  if (!activeMaintenance) {
    throw new AppError(404, 'NOT_FOUND', 'Tidak ada record maintenance yang sedang berjalan');
  }

  await maintenanceService.completeMaintenance(
    activeMaintenance.id,
    data,
    actor,
    actorRole,
    auditCtx
  );
  return prisma.asset.findUnique({ where: { id: assetId } });
};

export interface TransferAssetDto {
  toEmployeeId?: string;
  toLocationId?: string;
  reason: string;
}

export const transferAsset = async (
  assetId: string,
  dto: TransferAssetDto,
  actorId: string,
  actorRole: string = 'ADMIN',
  auditCtx?: AuditContext
) => {
  return prisma.$transaction(async (tx) => {
    const asset = await tx.asset.findUnique({ where: { id: assetId } });
    if (!asset || asset.deletedAt !== null) {
      throw new AppError(404, 'NOT_FOUND', 'Aset tidak ditemukan');
    }

    const oldEmployeeId = asset.assignedToId;
    const oldLocationId = asset.locationId;

    const { rule, hasCustodyTransfer, hasLocationTransfer } = assertTransferTransition({
      currentStatus: asset.status,
      currentEmployeeId: oldEmployeeId,
      currentLocationId: oldLocationId,
      toEmployeeId: dto.toEmployeeId,
      toLocationId: dto.toLocationId,
      role: actorRole,
    });

    if (dto.toEmployeeId) {
      const targetEmployee = await tx.employee.findUnique({
        where: { id: dto.toEmployeeId },
        include: { user: { select: { id: true, isActive: true } } },
      });
      if (!targetEmployee) {
        throw new AppError(404, 'NOT_FOUND', 'Karyawan tujuan tidak ditemukan');
      }
      if (!targetEmployee.user?.isActive) {
        throw new AppError(409, 'CONFLICT', 'Karyawan tujuan tidak aktif');
      }
    }

    if (dto.toLocationId) {
      const targetLocation = await tx.location.findUnique({
        where: { id: dto.toLocationId },
      });
      if (!targetLocation) {
        throw new AppError(404, 'NOT_FOUND', 'Lokasi tujuan tidak ditemukan');
      }
    }

    const nextEmployeeId = hasCustodyTransfer ? dto.toEmployeeId! : oldEmployeeId;
    const nextLocationId = hasLocationTransfer ? dto.toLocationId! : oldLocationId;

    const updateData: { assignedToId?: string; locationId?: string } = {};
    if (hasCustodyTransfer) {
      updateData.assignedToId = nextEmployeeId!;
    }
    if (hasLocationTransfer) {
      updateData.locationId = nextLocationId;
    }

    const updateResult = await tx.asset.updateMany({
      where: {
        id: assetId,
        deletedAt: null,
        status: asset.status,
        locationId: oldLocationId,
        assignedToId: asset.status === AssetStatus.ASSIGNED ? oldEmployeeId : null,
      },
      data: updateData,
    });

    if (updateResult.count === 0) {
      throw new AppError(409, 'CONFLICT', 'Status atau posisi aset berubah saat proses transfer.');
    }

    if (hasCustodyTransfer) {
      const activeAssignment = await tx.assetAssignment.findFirst({
        where: { assetId, employeeId: oldEmployeeId || undefined, returnedDate: null },
        orderBy: { assignedDate: 'desc' },
      });

      if (activeAssignment) {
        await tx.assetAssignment.update({
          where: { id: activeAssignment.id },
          data: {
            returnedDate: new Date(),
            notes: activeAssignment.notes
              ? `${activeAssignment.notes}\n[Transfer] ${dto.reason}`
              : `[Transfer] ${dto.reason}`,
          },
        });
      }

      await tx.assetAssignment.create({
        data: {
          assetId,
          employeeId: nextEmployeeId!,
          assignedDate: new Date(),
          assignedBy: actorId,
          notes: `[Transfer] ${dto.reason}`,
        },
      });
    }

    const transferSummary =
      hasCustodyTransfer && hasLocationTransfer
        ? 'Pemindahan pemegang & relokasi aset'
        : hasCustodyTransfer
          ? 'Pemindahan pemegang aset'
          : 'Relokasi lokasi aset';

    await tx.assetHistory.create({
      data: {
        assetId,
        actionType: rule.historyActionType,
        description: `${transferSummary}: ${dto.reason}`,
        changedBy: actorId,
        metadata: buildHistoryMetadata({
          from: asset.status,
          to: rule.to,
          reason: dto.reason,
          actor: actorId,
          extra: {
            fromEmployeeId: oldEmployeeId,
            toEmployeeId: nextEmployeeId,
            fromLocationId: oldLocationId,
            toLocationId: nextLocationId,
          },
        }),
      },
    });

    await tx.assetTransfer.create({
      data: {
        assetId,
        fromEmployeeId: oldEmployeeId,
        toEmployeeId: nextEmployeeId,
        fromLocationId: oldLocationId,
        toLocationId: nextLocationId,
        transferDate: new Date(),
        reason: dto.reason,
        transferredBy: actorId,
      },
    });

    await recordAudit(tx, {
      actorId: auditCtx?.actorId,
      action: AUDIT_ACTIONS.TRANSFER,
      resourceType: AUDIT_RESOURCE_TYPES.ASSET,
      resourceId: assetId,
      oldValues: {
        assignedToId: oldEmployeeId,
        locationId: oldLocationId,
      },
      newValues: {
        assignedToId: nextEmployeeId,
        locationId: nextLocationId,
        reason: dto.reason,
      },
      ip: auditCtx?.ip,
      userAgent: auditCtx?.userAgent,
    });

    return tx.asset.findUnique({
      where: { id: assetId },
      include: {
        location: true,
        assignedTo: { include: { user: true, department: true } },
      },
    });
  });
};
