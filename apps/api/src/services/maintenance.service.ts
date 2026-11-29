import { MaintenanceStatus, AssetStatus, HistoryActionType } from '@prisma/client';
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
          select: { id: true, model: true, assetTag: true, status: true, category: { select: { name: true } } }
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
  const [total, pending, inProgress, completed, costResult] = await Promise.all([
    prisma.maintenanceRecord.count(),
    prisma.maintenanceRecord.count({ where: { status: 'PENDING' } }),
    prisma.maintenanceRecord.count({ where: { status: 'IN_PROGRESS' } }),
    prisma.maintenanceRecord.count({ where: { status: 'COMPLETED' } }),
    prisma.maintenanceRecord.aggregate({
      _sum: { cost: true },
      where: { status: 'COMPLETED' },
    }),
  ]);

  return {
    total,
    pending,
    inProgress,
    completed,
    totalCost: costResult._sum.cost || 0,
  };
};

/**
 * Laporan kerusakan oleh karyawan (Employee Portal):
 * Membuat record maintenance berstatus PENDING sebagai notifikasi untuk IT Staff / Admin,
 * TANPA mengubah status aset menjadi UNDER_MAINTENANCE ataupun melepas assignment aktif.
 */
export const reportPendingMaintenance = async (
  assetId: string,
  description: string,
  actor: string,
  actorRole: string,
  auditCtx?: AuditContext
) => {
  return prisma.$transaction(async (tx) => {
    const asset = await tx.asset.findUnique({ where: { id: assetId } });
    if (!asset || asset.deletedAt !== null) {
      throw new AppError(404, 'NOT_FOUND', 'Aset tidak ditemukan');
    }

    const transition = assertTransition('portal/report-issue', asset.status, actorRole);

    const existingPending = await tx.maintenanceRecord.findFirst({
      where: { assetId, status: 'PENDING' },
      select: { id: true },
    });
    if (existingPending) {
      throw new AppError(
        409,
        'CONFLICT',
        'Laporan kerusakan untuk aset ini sudah dikirim dan sedang menunggu tindakan tim IT.'
      );
    }

    const pendingRecord = await tx.maintenanceRecord.create({
      data: {
        assetId,
        maintenanceDate: new Date(),
        problemDesc: description,
        status: 'PENDING',
        createdBy: actor,
      },
    });

    await tx.assetHistory.create({
      data: {
        assetId,
        actionType: transition.historyActionType,
        description: `Laporan kerusakan dikirim karyawan (menunggu tindakan IT): ${description}`,
        changedBy: actor,
        metadata: buildHistoryMetadata({
          from: asset.status,
          to: transition.to,
          reason: description,
          actor,
          extra: {
            maintenanceRecordId: pendingRecord.id,
            maintenanceStatus: 'PENDING',
            sourceAction: 'portal/report-issue',
          },
        }),
      },
    });

    await recordAudit(tx, {
      actorId: auditCtx?.actorId,
      action: AUDIT_ACTIONS.CREATE,
      resourceType: AUDIT_RESOURCE_TYPES.MAINTENANCE_RECORD,
      resourceId: pendingRecord.id,
      newValues: {
        assetId,
        assetStatus: asset.status,
        maintenanceStatus: 'PENDING',
        problemDesc: description,
        sourceAction: 'portal/report-issue',
      },
      ip: auditCtx?.ip,
      userAgent: auditCtx?.userAgent,
    });

    return {
      maintenance: pendingRecord,
      updatedAsset: asset,
    };
  });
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

    const existingPending = await tx.maintenanceRecord.findFirst({
      where: { assetId, status: 'PENDING' },
      orderBy: { createdAt: 'desc' },
    });

    const newMaintenanceRecord = existingPending
      ? await tx.maintenanceRecord.update({
          where: { id: existingPending.id },
          data: {
            vendorId: dto.vendorId || existingPending.vendorId || null,
            technician: dto.technician || existingPending.technician || null,
            maintenanceDate: dto.startDate ? new Date(dto.startDate) : new Date(),
            problemDesc: dto.notes,
            status: 'IN_PROGRESS',
          },
        })
      : await tx.maintenanceRecord.create({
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

/**
 * Memproses laporan kerusakan berstatus PENDING menjadi maintenance aktif IN_PROGRESS
 * oleh IT Staff atau Admin. Baru pada tahap ini aset berubah menjadi UNDER_MAINTENANCE
 * dan assignment aktif dilepas (detach at start).
 */
export const approveAndStartPendingMaintenance = async (
  recordId: string,
  dto: { vendorId?: string; technician?: string; startDate?: string; notes?: string },
  actor: string,
  actorRole: string = 'ADMIN',
  auditCtx?: AuditContext
) => {
  return prisma.$transaction(async (tx) => {
    const record = await tx.maintenanceRecord.findUnique({
      where: { id: recordId },
      include: { asset: true },
    });

    if (!record) {
      throw new AppError(404, 'NOT_FOUND', 'Data maintenance tidak ditemukan');
    }
    if (record.status !== 'PENDING') {
      throw new AppError(409, 'CONFLICT', 'Hanya laporan berstatus PENDING yang dapat diproses menjadi maintenance');
    }
    if (!record.asset || record.asset.deletedAt !== null) {
      throw new AppError(404, 'NOT_FOUND', 'Aset tidak ditemukan');
    }

    const asset = record.asset;
    const transition = assertTransition('maintenance/start', asset.status, actorRole);

    const updateResult = await tx.asset.updateMany({
      where: {
        id: asset.id,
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
        where: { assetId: asset.id, returnedDate: null },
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

    const finalProblemDesc = dto.notes?.trim() ? dto.notes.trim() : record.problemDesc;
    const recordUpdate = await tx.maintenanceRecord.updateMany({
      where: { id: recordId, status: 'PENDING' },
      data: {
        status: 'IN_PROGRESS',
        maintenanceDate: dto.startDate ? new Date(dto.startDate) : new Date(),
        vendorId: dto.vendorId !== undefined ? dto.vendorId || null : record.vendorId,
        technician: dto.technician !== undefined ? dto.technician || null : record.technician,
        problemDesc: finalProblemDesc,
      },
    });

    if (recordUpdate.count === 0) {
      throw new AppError(409, 'CONFLICT', 'Status laporan berubah sebelum sempat diproses');
    }

    await tx.assetHistory.create({
      data: {
        assetId: asset.id,
        actionType: transition.historyActionType,
        description: `Maintenance dimulai dari laporan karyawan: ${finalProblemDesc}`,
        changedBy: actor,
        metadata: buildHistoryMetadata({
          from: asset.status,
          to: transition.to,
          reason: finalProblemDesc,
          actor,
          extra: {
            maintenanceRecordId: recordId,
            vendorId: dto.vendorId || record.vendorId || null,
            technician: dto.technician || record.technician || null,
            ...(autoReturned ? { autoReturned: true } : {}),
          },
        }),
      },
    });

    await recordAudit(tx, {
      actorId: auditCtx?.actorId,
      action: AUDIT_ACTIONS.MAINTENANCE_START,
      resourceType: AUDIT_RESOURCE_TYPES.MAINTENANCE_RECORD,
      resourceId: recordId,
      oldValues: {
        status: 'PENDING',
        assetId: asset.id,
        assetStatus: asset.status,
        assignedToId: asset.assignedToId,
      },
      newValues: {
        status: 'IN_PROGRESS',
        assetId: asset.id,
        assetStatus: transition.to,
        problemDesc: finalProblemDesc,
        vendorId: dto.vendorId || record.vendorId || null,
        technician: dto.technician || record.technician || null,
        ...(autoReturned ? { autoReturned: true } : {}),
      },
      ip: auditCtx?.ip,
      userAgent: auditCtx?.userAgent,
    });

    return tx.maintenanceRecord.findUnique({
      where: { id: recordId },
      include: { asset: true, vendor: true },
    });
  });
};

export const markPendingAsDamaged = async (
  recordId: string,
  reason: string,
  actor: string,
  actorRole: string = 'ADMIN',
  auditCtx?: AuditContext
) => {
  return prisma.$transaction(async (tx) => {
    const record = await tx.maintenanceRecord.findUnique({
      where: { id: recordId },
      include: { asset: true },
    });

    if (!record) throw new AppError(404, 'NOT_FOUND', 'Data laporan maintenance tidak ditemukan');
    if (record.status !== 'PENDING') {
      throw new AppError(409, 'CONFLICT', 'Hanya laporan berstatus PENDING yang dapat ditandai rusak dari antrean ini');
    }
    if (!record.asset || record.asset.deletedAt !== null) {
      throw new AppError(404, 'NOT_FOUND', 'Aset tidak ditemukan');
    }

    const asset = record.asset;
    const transition = assertTransition('mark-damaged', asset.status, actorRole);

    const updateResult = await tx.asset.updateMany({
      where: {
        id: asset.id,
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
      throw new AppError(409, 'CONFLICT', 'Status aset berubah sebelum aksi selesai diproses.');
    }

    let autoReturned = false;
    if (asset.status === AssetStatus.ASSIGNED) {
      const activeAssignment = await tx.assetAssignment.findFirst({
        where: { assetId: asset.id, returnedDate: null },
        orderBy: { assignedDate: 'desc' },
      });

      if (activeAssignment) {
        autoReturned = true;
        const autoReturnTag = `[Auto-Return] Rusak (Tidak Bisa Diperbaiki): ${reason}`;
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

    const actionTakenText = `[Tidak Bisa Diperbaiki -> Rusak Permanen] ${reason}`;
    const recordUpdate = await tx.maintenanceRecord.updateMany({
      where: { id: recordId, status: 'PENDING' },
      data: {
        status: 'CANCELLED',
        completionDate: new Date(),
        actionTaken: actionTakenText,
      },
    });

    if (recordUpdate.count === 0) {
      throw new AppError(409, 'CONFLICT', 'Status laporan berubah sebelum sempat diproses');
    }

    await tx.assetHistory.create({
      data: {
        assetId: asset.id,
        actionType: transition.historyActionType,
        description: `Aset ditandai rusak (tidak dapat diperbaiki) dari laporan karyawan: ${reason}`,
        changedBy: actor,
        metadata: buildHistoryMetadata({
          from: asset.status,
          to: transition.to,
          reason,
          actor,
          extra: {
            maintenanceRecordId: recordId,
            triageOutcome: 'DAMAGED',
            ...(autoReturned ? { autoReturned: true } : {}),
          },
        }),
      },
    });

    await recordAudit(tx, {
      actorId: auditCtx?.actorId,
      action: AUDIT_ACTIONS.MARK_DAMAGED,
      resourceType: AUDIT_RESOURCE_TYPES.MAINTENANCE_RECORD,
      resourceId: recordId,
      oldValues: {
        status: 'PENDING',
        assetId: asset.id,
        assetStatus: asset.status,
        assignedToId: asset.assignedToId,
      },
      newValues: {
        status: 'CANCELLED',
        assetId: asset.id,
        assetStatus: transition.to,
        actionTaken: actionTakenText,
        ...(autoReturned ? { autoReturned: true } : {}),
      },
      ip: auditCtx?.ip,
      userAgent: auditCtx?.userAgent,
    });

    return tx.maintenanceRecord.findUnique({
      where: { id: recordId },
      include: { asset: true, vendor: true },
    });
  });
};

export const completeMaintenance = async (
  recordId: string,
  dto: { endDate: string; cost?: number | null; technician?: string; notes?: string; outcome?: 'AVAILABLE' | 'DAMAGED' },
  actor: string,
  actorRole: string = 'ADMIN',
  auditCtx?: AuditContext
) => {
  const completionDate = new Date(dto.endDate);
  const outcome = dto.outcome === 'DAMAGED' ? 'DAMAGED' : 'AVAILABLE';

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

    const lifecycleAction: LifecycleAction =
      outcome === 'DAMAGED' ? 'maintenance/complete-damaged' : 'maintenance/complete';
    const transition = assertTransition(lifecycleAction, record.asset.status, actorRole);

    if (completionDate < record.maintenanceDate) {
      throw new AppError(400, 'BAD_REQUEST', 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai');
    }

    const costValue = dto.cost !== undefined && dto.cost !== null ? dto.cost : null;
    const technicianValue = dto.technician !== undefined ? dto.technician : record.technician;
    const actionTakenValue =
      outcome === 'DAMAGED'
        ? dto.notes
          ? `[Tidak Bisa Diperbaiki -> DAMAGED] ${dto.notes}`
          : '[Tidak Bisa Diperbaiki -> DAMAGED]'
        : dto.notes || null;

    // 1. Update maintenance record atomically
    const recordUpdate = await tx.maintenanceRecord.updateMany({
      where: { id: recordId, status: 'IN_PROGRESS' },
      data: {
        status: 'COMPLETED',
        completionDate,
        cost: costValue,
        technician: technicianValue,
        actionTaken: actionTakenValue,
      },
    });

    if (recordUpdate.count === 0) {
      throw new AppError(409, 'CONFLICT', 'Status record maintenance berubah sebelum diselesaikan');
    }

    // 2. Update asset status atomically (AVAILABLE atau DAMAGED bila gagal diperbaiki)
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
    const outcomeLabel =
      transition.to === AssetStatus.DAMAGED
        ? 'Tidak Bisa Diperbaiki (Rusak)'
        : 'Siap Dipakai (Tersedia)';
    await tx.assetHistory.create({
      data: {
        assetId: record.assetId,
        actionType: transition.historyActionType,
        description: `Maintenance selesai (${outcomeLabel}). Biaya: ${costValue ?? 0}`,
        changedBy: actor,
        metadata: buildHistoryMetadata({
          from: record.asset.status,
          to: transition.to,
          reason: dto.notes || undefined,
          actor,
          extra: {
            maintenanceRecordId: recordId,
            outcome,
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
        outcome,
        cost: costValue,
        technician: technicianValue,
        actionTaken: actionTakenValue,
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
    if (record.status !== 'IN_PROGRESS' && record.status !== 'PENDING') {
      throw new AppError(409, 'CONFLICT', 'Hanya record maintenance berstatus PENDING atau IN_PROGRESS yang dapat dibatalkan');
    }
    if (!record.asset || record.asset.deletedAt !== null) {
      throw new AppError(404, 'NOT_FOUND', 'Aset tidak ditemukan');
    }

    if (record.status === 'PENDING') {
      if (actorRole !== 'ADMIN' && actorRole !== 'IT_STAFF') {
        throw new AppError(403, 'FORBIDDEN', 'Akses ditolak: Izin tidak cukup.');
      }

      const pendingCancel = await tx.maintenanceRecord.updateMany({
        where: { id: recordId, status: 'PENDING' },
        data: {
          status: 'CANCELLED',
          completionDate: new Date(),
          actionTaken: reason,
        },
      });

      if (pendingCancel.count === 0) {
        throw new AppError(409, 'CONFLICT', 'Status laporan berubah sebelum dibatalkan');
      }

      await tx.assetHistory.create({
        data: {
          assetId: record.assetId,
          actionType: HistoryActionType.STATUS_CHANGED,
          description: `Laporan kerusakan dibatalkan: ${reason}`,
          changedBy: actor,
          metadata: buildHistoryMetadata({
            from: record.asset.status,
            to: record.asset.status,
            reason,
            actor,
            extra: {
              cancelledPendingMaintenanceId: recordId,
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
          assetStatus: record.asset.status,
          actionTaken: reason,
        },
        ip: auditCtx?.ip,
        userAgent: auditCtx?.userAgent,
      });

      return tx.maintenanceRecord.findUnique({ where: { id: recordId } });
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
