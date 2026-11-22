import { MaintenanceStatus, AssetStatus } from '@prisma/client';
import prisma from '../prisma/client';
import { AppError } from '../utils/app-error';
import { assertTransition, buildHistoryMetadata, LifecycleAction } from '../domain/asset-lifecycle';
import { AUDIT_ACTIONS, AUDIT_RESOURCE_TYPES } from '../domain/audit-actions';
import { AuditContext, recordAudit } from './audit.service';

export const getAll = async (query: any = {}) => {
  const { page = 1, limit = 10, search, status, startDate, endDate } = query;
  
  const skip = (Number(page) - 1) * Number(limit);
  const take = Number(limit);
  
  const where: any = {};
  
  if (status && status !== 'ALL') {
    where.status = status as MaintenanceStatus;
  }
  
  if (search) {
    where.OR = [
      { asset: { model: { contains: search, mode: 'insensitive' } } },
      { asset: { assetTag: { contains: search, mode: 'insensitive' } } },
      { technician: { contains: search, mode: 'insensitive' } },
    ];
  }

  if (startDate && endDate) {
    where.maintenanceDate = {
      gte: new Date(startDate),
      lte: new Date(endDate),
    };
  }
  
  const [data, total] = await Promise.all([
    prisma.maintenanceRecord.findMany({
      where,
      include: {
        asset: {
          select: { id: true, model: true, assetTag: true, category: { select: { name: true } } }
        },
        vendor: {
          select: { id: true, name: true }
        }
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take,
    }),
    prisma.maintenanceRecord.count({ where }),
  ]);
  
  return {
    data,
    meta: {
      total,
      page: Number(page),
      limit: Number(limit),
      totalPages: Math.ceil(total / Number(limit)),
    }
  };
};

export const getStats = async () => {
  const total = await prisma.maintenanceRecord.count();
  const inProgress = await prisma.maintenanceRecord.count({ where: { status: 'IN_PROGRESS' } });
  const completed = await prisma.maintenanceRecord.count({ where: { status: 'COMPLETED' } });
  const costResult = await prisma.maintenanceRecord.aggregate({
    _sum: { cost: true },
    where: { status: 'COMPLETED' }
  });
  
  return {
    total,
    inProgress,
    completed,
    totalCost: costResult._sum.cost || 0
  };
};

export const startMaintenance = async (
  assetId: string,
  dto: { vendorId?: string; technician?: string; startDate?: string; notes: string },
  actor: string,
  actorRole: string = 'ADMIN',
  action: Extract<LifecycleAction, 'maintenance/start' | 'portal/report-issue'> = 'maintenance/start',
  auditCtx?: AuditContext
) => {
  // PERUBAHAN PERILAKU DISENGAJA (Fase 0B - "detach at start", diperluas Fase 1A via assertTransition):
  // Semua jalur masuk maintenance (AVAILABLE/ASSIGNED/DAMAGED untuk admin/IT_STAFF,
  // atau ASSIGNED untuk EMPLOYEE pemilik) menutup assignment aktif, melepas pemegang aset,
  // dan mencatat AssetHistory MAINTENANCE_STARTED dengan metadata { from, to, reason?, actor }.
  return prisma.$transaction(async (tx) => {
    const asset = await tx.asset.findUnique({ where: { id: assetId } });
    if (!asset || asset.deletedAt !== null) {
      throw new AppError(404, 'NOT_FOUND', 'Aset tidak ditemukan');
    }

    const transition = assertTransition(action, asset.status, actorRole);

    const updateResult = await tx.asset.updateMany({
      where: {
        id: assetId,
        deletedAt: null,
        status: asset.status,
        ...(asset.status === AssetStatus.ASSIGNED ? { assignedToId: asset.assignedToId } : {}),
      },
      data: {
        status: transition.to,
        assignedToId: null,
      },
    });

    if (updateResult.count === 0) {
      throw new AppError(409, 'CONFLICT', 'Aset tidak dalam kondisi yang valid untuk memulai maintenance.');
    }

    let autoReturned = false;
    if (asset.status === AssetStatus.ASSIGNED) {
      const activeAssignment = await tx.assetAssignment.findFirst({
        where: { assetId, returnedDate: null },
        orderBy: { assignedDate: 'desc' },
      });

      if (activeAssignment) {
        autoReturned = true;
        await tx.assetAssignment.update({
          where: { id: activeAssignment.id },
          data: {
            returnedDate: new Date(),
            notes: activeAssignment.notes
              ? `${activeAssignment.notes}\n[Auto-Return] Maintenance`
              : '[Auto-Return] Maintenance',
          },
        });
      }
    }

    const newMaintenanceRecord = await tx.maintenanceRecord.create({
      data: {
        assetId,
        vendorId: dto.vendorId || null,
        technician: dto.technician || null,
        maintenanceDate: dto.startDate ? new Date(dto.startDate) : new Date(),
        problemDesc: dto.notes,
        status: 'IN_PROGRESS',
        createdBy: actor,
      },
    });

    await tx.assetHistory.create({
      data: {
        assetId,
        actionType: transition.historyActionType,
        description: `Maintenance dimulai: ${dto.notes}`,
        changedBy: actor,
        metadata: buildHistoryMetadata({
          from: asset.status,
          to: transition.to,
          reason: dto.notes,
          actor,
          extra: {
            maintenanceRecordId: newMaintenanceRecord.id,
            vendorId: dto.vendorId || null,
            technician: dto.technician || null,
            ...(autoReturned ? { autoReturned: true } : {}),
          },
        }),
      },
    });

    await recordAudit(tx, {
      actorId: auditCtx?.actorId,
      action: AUDIT_ACTIONS.MAINTENANCE_START,
      resourceType: AUDIT_RESOURCE_TYPES.MAINTENANCE_RECORD,
      resourceId: newMaintenanceRecord.id,
      oldValues: {
        assetId,
        assetStatus: asset.status,
        assignedToId: asset.assignedToId,
      },
      newValues: {
        assetId,
        assetStatus: transition.to,
        maintenanceStatus: newMaintenanceRecord.status,
        problemDesc: dto.notes,
        vendorId: dto.vendorId || null,
        technician: dto.technician || null,
        ...(autoReturned ? { autoReturned: true } : {}),
        sourceAction: action,
      },
      ip: auditCtx?.ip,
      userAgent: auditCtx?.userAgent,
    });

    return newMaintenanceRecord;
  });
};

export const completeMaintenance = async (
  recordId: string,
  dto: { endDate: string; cost?: number | null; technician?: string; notes?: string },
  actor: string,
  actorRole: string = 'ADMIN',
  auditCtx?: AuditContext
) => {
  const completionDate = new Date(dto.endDate);

  return prisma.$transaction(async (tx) => {
    const record = await tx.maintenanceRecord.findUnique({
      where: { id: recordId },
      include: { asset: true },
    });

    if (!record) throw new AppError(404, 'NOT_FOUND', 'Data maintenance tidak ditemukan');
    if (record.status !== 'IN_PROGRESS') {
      throw new AppError(409, 'CONFLICT', 'Hanya record maintenance berstatus IN_PROGRESS yang dapat diselesaikan');
    }
    if (!record.asset || record.asset.deletedAt !== null) {
      throw new AppError(404, 'NOT_FOUND', 'Aset tidak ditemukan');
    }

    const transition = assertTransition('maintenance/complete', record.asset.status, actorRole);

    if (completionDate < record.maintenanceDate) {
      throw new AppError(400, 'BAD_REQUEST', 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai');
    }

    const costValue = dto.cost !== undefined && dto.cost !== null ? dto.cost : null;
    const technicianValue = dto.technician !== undefined ? dto.technician : record.technician;

    // 1. Update maintenance record atomically
    const recordUpdate = await tx.maintenanceRecord.updateMany({
      where: { id: recordId, status: 'IN_PROGRESS' },
      data: {
        status: 'COMPLETED',
        completionDate,
        cost: costValue,
        technician: technicianValue,
        actionTaken: dto.notes || null,
      },
    });

    if (recordUpdate.count === 0) {
      throw new AppError(409, 'CONFLICT', 'Status record maintenance berubah sebelum diselesaikan');
    }

    // 2. Update asset status atomically
    // PERUBAHAN PERILAKU DISENGAJA (Fase 0B - "detach at start"):
    // - Complete maintenance tidak lagi mengembalikan aset ke ASSIGNED; aset selalu kembali ke AVAILABLE (assignedToId = null) dan harus di-assign ulang setelah repair.
    // - Aset berstatus DAMAGED tidak dapat langsung di-complete lewat endpoint ini (harus melalui start maintenance terlebih dahulu).
    const assetUpdate = await tx.asset.updateMany({
      where: {
        id: record.assetId,
        deletedAt: null,
        status: AssetStatus.UNDER_MAINTENANCE,
      },
      data: {
        status: transition.to,
        assignedToId: null,
      },
    });

    if (assetUpdate.count === 0) {
      throw new AppError(409, 'CONFLICT', 'Aset tidak dalam status UNDER_MAINTENANCE');
    }

    // 3. Log history
    await tx.assetHistory.create({
      data: {
        assetId: record.assetId,
        actionType: transition.historyActionType,
        description: `Maintenance selesai. Biaya: ${costValue ?? 0}`,
        changedBy: actor,
        metadata: buildHistoryMetadata({
          from: record.asset.status,
          to: transition.to,
          reason: dto.notes || undefined,
          actor,
          extra: {
            maintenanceRecordId: recordId,
            cost: costValue,
            technician: technicianValue,
          },
        }),
      },
    });

    await recordAudit(tx, {
      actorId: auditCtx?.actorId,
      action: AUDIT_ACTIONS.MAINTENANCE_COMPLETE,
      resourceType: AUDIT_RESOURCE_TYPES.MAINTENANCE_RECORD,
      resourceId: recordId,
      oldValues: {
        status: record.status,
        assetId: record.assetId,
        assetStatus: record.asset.status,
      },
      newValues: {
        status: 'COMPLETED',
        assetId: record.assetId,
        assetStatus: transition.to,
        cost: costValue,
        technician: technicianValue,
        actionTaken: dto.notes || null,
      },
      ip: auditCtx?.ip,
      userAgent: auditCtx?.userAgent,
    });

    return tx.maintenanceRecord.findUnique({ where: { id: recordId } });
  });
};

export const cancelMaintenance = async (
  recordId: string,
  reason: string,
  actor: string,
  actorRole: string,
  auditCtx?: AuditContext
) => {
  return prisma.$transaction(async (tx) => {
    const record = await tx.maintenanceRecord.findUnique({
      where: { id: recordId },
      include: { asset: true },
    });

    if (!record) throw new AppError(404, 'NOT_FOUND', 'Data maintenance tidak ditemukan');
    if (record.status !== 'IN_PROGRESS') {
      throw new AppError(409, 'CONFLICT', 'Hanya record maintenance berstatus IN_PROGRESS yang dapat dibatalkan');
    }
    if (!record.asset || record.asset.deletedAt !== null) {
      throw new AppError(404, 'NOT_FOUND', 'Aset tidak ditemukan');
    }

    const transition = assertTransition('maintenance/cancel', record.asset.status, actorRole);

    const recordUpdate = await tx.maintenanceRecord.updateMany({
      where: { id: recordId, status: 'IN_PROGRESS' },
      data: {
        status: 'CANCELLED',
        completionDate: new Date(),
        actionTaken: reason,
      },
    });

    if (recordUpdate.count === 0) {
      throw new AppError(409, 'CONFLICT', 'Status record maintenance berubah sebelum dibatalkan');
    }

    const assetUpdate = await tx.asset.updateMany({
      where: {
        id: record.assetId,
        deletedAt: null,
        status: AssetStatus.UNDER_MAINTENANCE,
      },
      data: {
        status: transition.to,
        assignedToId: null,
      },
    });

    if (assetUpdate.count === 0) {
      throw new AppError(409, 'CONFLICT', 'Aset tidak dalam status UNDER_MAINTENANCE');
    }

    await tx.assetHistory.create({
      data: {
        assetId: record.assetId,
        actionType: transition.historyActionType,
        description: `Maintenance dibatalkan: ${reason}`,
        changedBy: actor,
        metadata: buildHistoryMetadata({
          from: record.asset.status,
          to: transition.to,
          reason,
          actor,
          extra: {
            cancelledMaintenanceId: recordId,
          },
        }),
      },
    });

    await recordAudit(tx, {
      actorId: auditCtx?.actorId,
      action: AUDIT_ACTIONS.MAINTENANCE_CANCEL,
      resourceType: AUDIT_RESOURCE_TYPES.MAINTENANCE_RECORD,
      resourceId: recordId,
      oldValues: {
        status: record.status,
        assetId: record.assetId,
        assetStatus: record.asset.status,
      },
      newValues: {
        status: 'CANCELLED',
        assetId: record.assetId,
        assetStatus: transition.to,
        actionTaken: reason,
      },
      ip: auditCtx?.ip,
      userAgent: auditCtx?.userAgent,
    });

    return tx.maintenanceRecord.findUnique({ where: { id: recordId } });
  });
};

export const deleteMaintenance = async (id: string, auditCtx?: AuditContext) => {
  return prisma.$transaction(async (tx) => {
    const record = await tx.maintenanceRecord.findUnique({ where: { id } });
    if (!record) throw new AppError(404, 'NOT_FOUND', 'Data maintenance tidak ditemukan');
    if (record.status === 'IN_PROGRESS') {
      throw new AppError(409, 'CONFLICT', 'Tidak dapat menghapus record maintenance yang masih IN_PROGRESS');
    }

    await tx.maintenanceRecord.delete({ where: { id } });
    await recordAudit(tx, {
      actorId: auditCtx?.actorId,
      action: AUDIT_ACTIONS.DELETE,
      resourceType: AUDIT_RESOURCE_TYPES.MAINTENANCE_RECORD,
      resourceId: id,
      oldValues: record,
      ip: auditCtx?.ip,
      userAgent: auditCtx?.userAgent,
    });
    return { success: true };
  });
};
