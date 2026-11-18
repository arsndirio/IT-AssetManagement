import { MaintenanceStatus, AssetStatus } from '@prisma/client';
import prisma from '../prisma/client';
import { AppError } from '../utils/app-error';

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
  actor: string
) => {
  // PERUBAHAN PERILAKU DISENGAJA (Fase 0B - Keputusan Arsitektur "detach at start"):
  // Semua jalur masuk maintenance (admin start & portal report-issue) menutup assignment aktif
  // dan melepas pemegang aset (assignedToId = null) sebelum aset berstatus UNDER_MAINTENANCE.
  return prisma.$transaction(async (tx) => {
    const asset = await tx.asset.findUnique({ where: { id: assetId } });
    if (!asset || asset.deletedAt !== null) {
      throw new AppError(404, 'NOT_FOUND', 'Aset tidak ditemukan');
    }
    if (asset.status !== 'AVAILABLE' && asset.status !== 'ASSIGNED') {
      throw new AppError(409, 'CONFLICT', 'Aset tidak dalam kondisi yang valid untuk memulai maintenance.');
    }

    const updateResult = await tx.asset.updateMany({
      where: {
        id: assetId,
        deletedAt: null,
        status: { in: ['AVAILABLE', 'ASSIGNED'] },
      },
      data: {
        status: 'UNDER_MAINTENANCE',
        assignedToId: null,
      },
    });

    if (updateResult.count === 0) {
      throw new AppError(409, 'CONFLICT', 'Aset tidak dalam kondisi yang valid untuk memulai maintenance.');
    }

    if (asset.status === 'ASSIGNED') {
      const activeAssignment = await tx.assetAssignment.findFirst({
        where: { assetId, returnedDate: null },
        orderBy: { assignedDate: 'desc' },
      });

      if (activeAssignment) {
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
        actionType: 'MAINTENANCE_STARTED',
        description: `Maintenance dimulai: ${dto.notes}`,
        changedBy: actor,
        metadata: {
          maintenanceRecordId: newMaintenanceRecord.id,
          vendorId: dto.vendorId || null,
          technician: dto.technician || null,
        },
      },
    });

    return newMaintenanceRecord;
  });
};

export const completeMaintenance = async (
  recordId: string,
  dto: { endDate: string; cost?: number | null; technician?: string; notes?: string },
  actor: string
) => {
  const record = await prisma.maintenanceRecord.findUnique({
    where: { id: recordId },
    include: { asset: true },
  });

  if (!record) throw new AppError(404, 'NOT_FOUND', 'Record not found');
  if (record.status !== 'IN_PROGRESS') {
    throw new AppError(409, 'CONFLICT', 'Hanya record maintenance berstatus IN_PROGRESS yang dapat diselesaikan');
  }

  const completionDate = new Date(dto.endDate);
  if (completionDate < record.maintenanceDate) {
    throw new AppError(400, 'BAD_REQUEST', 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai');
  }

  return prisma.$transaction(async (tx) => {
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
        status: 'UNDER_MAINTENANCE',
      },
      data: {
        status: 'AVAILABLE',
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
        actionType: 'MAINTENANCE_COMPLETED',
        description: `Maintenance selesai. Biaya: ${costValue ?? 0}`,
        changedBy: actor,
        metadata: {
          maintenanceRecordId: recordId,
          cost: costValue,
          technician: technicianValue,
          notes: dto.notes || null,
        },
      },
    });

    return tx.maintenanceRecord.findUnique({ where: { id: recordId } });
  });
};

export const deleteMaintenance = async (id: string) => {
  const record = await prisma.maintenanceRecord.findUnique({ where: { id } });
  if (!record) throw new AppError(404, 'NOT_FOUND', 'Record not found');
  if (record.status === 'IN_PROGRESS') {
    throw new AppError(409, 'CONFLICT', 'Tidak dapat menghapus record maintenance yang masih IN_PROGRESS');
  }

  await prisma.maintenanceRecord.delete({ where: { id } });
  return { success: true };
};
