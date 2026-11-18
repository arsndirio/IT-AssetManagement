import { PrismaClient, MaintenanceStatus, AssetStatus } from '@prisma/client';

const prisma = new PrismaClient();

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

export const completeMaintenance = async (id: string, data: { endDate: string, cost?: number, notes?: string }, userEmail: string) => {
  const record = await prisma.maintenanceRecord.findUnique({
    where: { id },
    include: { asset: true }
  });
  
  if (!record) throw new Error('NOT_FOUND: Record not found');
  if (record.status === 'COMPLETED') throw new Error('CONFLICT: Maintenance already completed');
  
  return prisma.$transaction(async (tx) => {
    // 1. Update maintenance record
    const updatedRecord = await tx.maintenanceRecord.update({
      where: { id },
      data: {
        status: 'COMPLETED',
        completionDate: new Date(data.endDate),
        cost: data.cost ? data.cost : null,
        actionTaken: data.notes || null,
      }
    });

    // 2. Determine new asset status
    const newAssetStatus: AssetStatus = record.asset.assignedToId ? 'ASSIGNED' : 'AVAILABLE';
    
    // 3. Update asset status
    await tx.asset.update({
      where: { id: record.assetId },
      data: { status: newAssetStatus }
    });
    
    // 4. Log history
    await tx.assetHistory.create({
      data: {
        assetId: record.assetId,
        actionType: 'MAINTENANCE_COMPLETED',
        description: `Maintenance selesai. Biaya: ${data.cost || 0}`,
        changedBy: userEmail,
        metadata: { cost: data.cost, notes: data.notes }
      }
    });
    
    return updatedRecord;
  });
};

export const deleteMaintenance = async (id: string) => {
  const record = await prisma.maintenanceRecord.findUnique({ where: { id } });
  if (!record) throw new Error('NOT_FOUND: Record not found');
  
  await prisma.maintenanceRecord.delete({ where: { id } });
  return { success: true };
};
