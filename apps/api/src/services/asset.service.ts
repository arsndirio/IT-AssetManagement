import { PrismaClient, AssetStatus, AssetCondition } from '@prisma/client';
const prisma = new PrismaClient();

export const getAll = async (query: any = {}) => {
  const page = parseInt(query.page as string) || 1;
  const limit = parseInt(query.limit as string) || 10;
  const skip = (page - 1) * limit;

  // Build where clause
  const where: any = { deletedAt: null };
  
  if (query.status) {
    where.status = query.status;
  }
  
  if (query.categoryId) {
    where.categoryId = query.categoryId;
  }

  if (query.search) {
    where.OR = [
      { model: { contains: query.search, mode: 'insensitive' } },
      { assetTag: { contains: query.search, mode: 'insensitive' } },
      { serialNumber: { contains: query.search, mode: 'insensitive' } }
    ];
  }

  const [total, data] = await Promise.all([
    prisma.asset.count({ where }),
    prisma.asset.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        assetTag: true,
        serialNumber: true,
        model: true,
        status: true,
        categoryId: true,
        brandId: true,
        locationId: true,
        category: { select: { id: true, name: true } },
        brand: { select: { id: true, name: true } },
        location: { select: { id: true, name: true } },
        assignedTo: {
          select: {
            id: true,
            user: { select: { id: true, fullName: true } }
          }
        },
        purchaseDate: true,
        purchasePrice: true,
        warrantyExpiry: true,
        createdAt: true,
        updatedAt: true
      }
    })
  ]);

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
  const asset = await prisma.asset.findUnique({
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
      }
    }
  });
  if (!asset) throw new Error('Asset not found');
  return asset;
};

export const create = async (data: any, createdBy: string) => {
  // Check unique
  const existing = await prisma.asset.findFirst({
    where: { OR: [{ serialNumber: data.serialNumber }, { assetTag: data.assetTag }] }
  });
  if (existing) throw new Error('Serial number or Asset tag already exists');

  return prisma.asset.create({
    data: {
      model: data.name,
      serialNumber: data.serialNumber,
      assetTag: data.assetTag,
      status: data.status as AssetStatus,
      condition: (data.condition as AssetCondition) || 'NEW',
      categoryId: data.categoryId,
      brandId: data.brandId,
      locationId: data.locationId,
      vendorId: data.vendorId,
      purchaseDate: data.purchaseDate ? new Date(data.purchaseDate) : null,
      warrantyExpiry: data.warrantyExpiry ? new Date(data.warrantyExpiry) : null,
      purchasePrice: data.purchaseCost,
      notes: data.notes,
      createdBy: createdBy
    }
  });
};

export const update = async (id: string, data: any) => {
  const asset = await prisma.asset.findUnique({ where: { id } });
  if (!asset) throw new Error('Asset not found');

  if (data.serialNumber || data.assetTag) {
    const existing = await prisma.asset.findFirst({
      where: { 
        id: { not: id },
        OR: [
          { serialNumber: data.serialNumber || asset.serialNumber }, 
          { assetTag: data.assetTag || asset.assetTag }
        ] 
      }
    });
    if (existing) throw new Error('Serial number or Asset tag already exists');
  }

  const updateData: any = { ...data };
  if (data.name) {
    updateData.model = data.name;
    delete updateData.name;
  }
  if (data.purchaseCost !== undefined) {
    updateData.purchasePrice = data.purchaseCost;
    delete updateData.purchaseCost;
  }
  if (data.purchaseDate) updateData.purchaseDate = new Date(data.purchaseDate);
  if (data.warrantyExpiry) updateData.warrantyExpiry = new Date(data.warrantyExpiry);

  return prisma.asset.update({
    where: { id },
    data: updateData
  });
};

export const updatePhoto = async (id: string, photoUrl: string) => {
  return prisma.asset.update({
    where: { id },
    data: { photoUrl }
  });
};

export const updateStatus = async (id: string, status: string) => {
  return prisma.asset.update({
    where: { id },
    data: { status: status as AssetStatus }
  });
};

export const remove = async (id: string) => {
  return prisma.$transaction(async (tx) => {
    const asset = await tx.asset.findUnique({ where: { id } });
    if (!asset) throw new Error('NOT_FOUND: Aset tidak ditemukan');
    if (asset.status !== 'AVAILABLE') {
      throw new Error('CONFLICT: Tidak dapat menghapus aset yang sedang dipinjam atau dalam perbaikan.');
    }
    
    const updateResult = await tx.asset.updateMany({
      where: { id, status: 'AVAILABLE' },
      data: { deletedAt: new Date() }
    });

    if (updateResult.count === 0) {
      throw new Error('CONFLICT: Status aset berubah sebelum berhasil dihapus.');
    }
    
    return true;
  });
};

export const assignAsset = async (assetId: string, employeeId: string, assignedBy: string, notes?: string) => {
  const employee = await prisma.employee.findUnique({ where: { id: employeeId } });
  if (!employee) throw new Error('NOT_FOUND: Employee not found');

  return prisma.$transaction(async (tx) => {
    // 1. Check existing state
    const asset = await tx.asset.findUnique({ where: { id: assetId } });
    
    if (!asset) {
      throw new Error('NOT_FOUND: Aset tidak ditemukan');
    }
    
    if (asset.status !== 'AVAILABLE') {
      throw new Error(`CONFLICT: Aset tidak tersedia (status: ${asset.status})`);
    }
    
    if (asset.assignedToId !== null) {
      throw new Error('CONFLICT: Aset sudah dipinjam oleh karyawan lain');
    }

    // 2. Atomic update: only updates if status is STILL 'AVAILABLE' and assignedToId is STILL null
    const updateResult = await tx.asset.updateMany({
      where: {
        id: assetId,
        status: 'AVAILABLE',
        assignedToId: null,
      },
      data: {
        status: 'ASSIGNED',
        assignedToId: employeeId,
      }
    });

    if (updateResult.count === 0) {
      throw new Error('CONFLICT: Aset sudah di-assign oleh orang lain');
    }

    // 3. Create history record
    await tx.assetAssignment.create({
      data: {
        assetId,
        employeeId,
        assignedDate: new Date(),
        assignedBy,
        notes
      }
    });

    // 4. Return updated asset (since updateMany doesn't return the updated record, we fetch it again, or we can just return a success payload. But the original returned updatedAsset)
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

export const returnAsset = async (assetId: string, notes?: string) => {
  return prisma.$transaction(async (tx) => {
    const asset = await tx.asset.findUnique({ where: { id: assetId } });
    if (!asset) throw new Error('NOT_FOUND: Aset tidak ditemukan');
    if (asset.status !== 'ASSIGNED') throw new Error('CONFLICT: Aset tidak dalam status dipinjam, tidak dapat di-return.');

    const updateResult = await tx.asset.updateMany({
      where: { id: assetId, status: 'ASSIGNED' },
      data: {
        status: 'AVAILABLE',
        assignedToId: null,
      }
    });

    if (updateResult.count === 0) {
      throw new Error('CONFLICT: Aset tidak dalam status dipinjam, tidak dapat di-return.');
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

    const updatedAsset = await tx.asset.findUnique({ where: { id: assetId } });
    return updatedAsset;
  });
};

export const startMaintenance = async (assetId: string, data: any, createdBy: string) => {
  return prisma.$transaction(async (tx) => {
    const asset = await tx.asset.findUnique({ where: { id: assetId } });
    if (!asset) throw new Error('NOT_FOUND: Aset tidak ditemukan');
    if (asset.status !== 'AVAILABLE' && asset.status !== 'ASSIGNED') {
      throw new Error('CONFLICT: Aset tidak dalam kondisi yang valid untuk memulai maintenance.');
    }

    const updateResult = await tx.asset.updateMany({
      where: { 
        id: assetId, 
        status: { in: ['ASSIGNED', 'AVAILABLE'] } 
      },
      data: {
        status: 'UNDER_MAINTENANCE',
        assignedToId: null, // Clear assignment jika ada
      }
    });

    if (updateResult.count === 0) {
      throw new Error('CONFLICT: Aset tidak dalam kondisi yang valid untuk memulai maintenance.');
    }

    // Jika aset sedang di-assign, kita harus 'return' aset tersebut secara otomatis
    if (asset.status === 'ASSIGNED') {
      const activeAssignment = await tx.assetAssignment.findFirst({
        where: { assetId, returnedDate: null },
        orderBy: { assignedDate: 'desc' }
      });
      if (activeAssignment) {
        await tx.assetAssignment.update({
          where: { id: activeAssignment.id },
          data: {
            returnedDate: new Date(),
            notes: activeAssignment.notes ? `${activeAssignment.notes}\n[Auto-Return] Asset ditarik untuk maintenance: ${data.notes}` : `[Auto-Return] Asset ditarik untuk maintenance: ${data.notes}`
          }
        });
      }
    }

    const newMaintenanceRecord = await tx.maintenanceRecord.create({
      data: {
        assetId,
        vendorId: data.vendorId || null,
        maintenanceDate: new Date(data.startDate),
        problemDesc: data.notes,
        status: 'IN_PROGRESS',
        createdBy,
      }
    });

    return newMaintenanceRecord; 
  });
};

export const completeMaintenance = async (assetId: string, data: any) => {
  const asset = await prisma.asset.findUnique({ where: { id: assetId } });
  if (!asset) throw new Error('Asset not found');
  if (asset.status !== 'UNDER_MAINTENANCE' && asset.status !== 'DAMAGED') {
    throw new Error('Hanya aset yang sedang maintenance yang bisa diselesaikan');
  }

  const activeMaintenance = await prisma.maintenanceRecord.findFirst({
    where: { assetId, status: 'IN_PROGRESS' },
    orderBy: { maintenanceDate: 'desc' }
  });

  if (!activeMaintenance) throw new Error('Tidak ada record maintenance yang sedang berjalan');

  if (new Date(data.endDate) < activeMaintenance.maintenanceDate) {
    throw new Error(`Tanggal selesai tidak boleh lebih awal dari tanggal mulai`);
  }

  const transaction: any[] = [
    prisma.asset.update({
      where: { id: assetId },
      data: {
        status: 'AVAILABLE',
        assignedToId: null, // Kosongkan assignment agar tidak muncul di Employee Portal
      }
    }),
    prisma.maintenanceRecord.update({
      where: { id: activeMaintenance.id },
      data: {
        status: 'COMPLETED',
        completionDate: new Date(data.endDate),
        cost: data.cost || null,
        actionTaken: data.notes || null,
      }
    })
  ];

  const results = await prisma.$transaction(transaction);
  return results[0];
};

export const transferAsset = async (assetId: string, newEmployeeId: string, actorId: string, reason?: string) => {
  return prisma.$transaction(async (tx) => {
    // 1. Validasi State Awal
    const asset = await tx.asset.findUnique({ where: { id: assetId } });
    if (!asset) throw new Error('NOT_FOUND: Aset tidak ditemukan');
    if (asset.status !== 'ASSIGNED') {
      throw new Error('CONFLICT: Aset harus dalam status dipinjam untuk ditransfer.');
    }
    if (asset.assignedToId === newEmployeeId) {
      throw new Error('CONFLICT: Aset sudah di-assign ke karyawan tersebut.');
    }

    const newEmployee = await tx.employee.findUnique({ where: { id: newEmployeeId } });
    if (!newEmployee) throw new Error('NOT_FOUND: Karyawan tujuan tidak ditemukan');

    const oldEmployeeId = asset.assignedToId;

    // 2. Eksekusi Atomik
    const updateResult = await tx.asset.updateMany({
      where: { id: assetId, status: 'ASSIGNED', assignedToId: oldEmployeeId },
      data: {
        assignedToId: newEmployeeId,
      }
    });

    if (updateResult.count === 0) {
      throw new Error('CONFLICT: Status aset berubah saat proses transfer.');
    }

    // 3. Update active assignment untuk employee lama dan buat assignment baru (atau history)
    const activeAssignment = await tx.assetAssignment.findFirst({
      where: { assetId, employeeId: oldEmployeeId || undefined, returnedDate: null },
      orderBy: { assignedDate: 'desc' }
    });

    if (activeAssignment) {
      await tx.assetAssignment.update({
        where: { id: activeAssignment.id },
        data: { returnedDate: new Date(), notes: `[Auto-Return] Ditransfer ke karyawan baru. ${reason || ''}` }
      });
    }

    await tx.assetAssignment.create({
      data: {
        assetId,
        employeeId: newEmployeeId,
        assignedDate: new Date(),
        assignedBy: actorId,
        notes: reason || 'Transfer otomatis',
      }
    });

    // 4. Buat History / Audit Log
    await tx.assetHistory.create({
      data: {
        assetId: assetId,
        actionType: 'TRANSFERRED',
        description: reason || 'Aset ditransfer ke karyawan baru',
        changedBy: actorId,
      }
    });

    // Buat AssetTransfer record yang native
    await tx.assetTransfer.create({
      data: {
        assetId: assetId,
        fromEmployeeId: oldEmployeeId,
        toEmployeeId: newEmployeeId,
        fromLocationId: asset.locationId,
        toLocationId: asset.locationId,
        transferDate: new Date(),
        reason: reason,
        transferredBy: actorId
      }
    });

    const updatedAsset = await tx.asset.findUnique({
      where: { id: assetId },
      include: { assignedTo: { include: { user: true } } }
    });
    
    return updatedAsset;
  });
};
