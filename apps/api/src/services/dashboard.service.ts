import { AssetStatus } from '@prisma/client';
import prisma from '../prisma/client';
import { buildWarrantyFilterWhere, deriveWarrantyInfo } from '../domain/warranty';

const ALL_ASSET_STATUSES: AssetStatus[] = [
  AssetStatus.AVAILABLE,
  AssetStatus.ASSIGNED,
  AssetStatus.UNDER_MAINTENANCE,
  AssetStatus.DAMAGED,
  AssetStatus.LOST,
  AssetStatus.RETIRED,
];

export const getDashboardStats = async () => {
  const now = new Date();
  const [
    totalAssets,
    availableAssets,
    assignedAssets,
    maintenanceAssets,
    statusGroups,
    categoryGroups,
    categories,
    recentAssignments,
    recentMaintenance,
    expiringWarranties,
    expiringSoonCount,
    expiredCount,
    activeWarrantyCount,
    noWarrantyCount,
  ] = await Promise.all([
    prisma.asset.count({ where: { deletedAt: null } }),
    prisma.asset.count({ where: { status: 'AVAILABLE', deletedAt: null } }),
    prisma.asset.count({ where: { status: 'ASSIGNED', deletedAt: null } }),
    prisma.asset.count({ where: { status: 'UNDER_MAINTENANCE', deletedAt: null } }),

    // Agregasi jumlah aset aktif per status
    prisma.asset.groupBy({
      by: ['status'],
      where: { deletedAt: null },
      _count: { _all: true },
    }),

    // Agregasi jumlah aset aktif per kategori
    prisma.asset.groupBy({
      by: ['categoryId'],
      where: { deletedAt: null },
      _count: { _all: true },
    }),

    // Daftar seluruh kategori agar kategori berjumlah 0 tetap tampil
    prisma.assetCategory.findMany({
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    }),
    
    // Recent assignments
    prisma.assetAssignment.findMany({
      take: 5,
      orderBy: { assignedDate: 'desc' },
      include: { asset: true, employee: { include: { user: true } } }
    }),
    
    // Recent maintenance completions or starts
    prisma.maintenanceRecord.findMany({
      take: 5,
      orderBy: { maintenanceDate: 'desc' },
      include: { asset: true }
    }),
    
    // Warranties expiring in the next 30 days (date-only inclusive 0..30 days)
    prisma.asset.findMany({
      where: {
        ...buildWarrantyFilterWhere('EXPIRING_SOON', now),
        deletedAt: null,
      },
      take: 5,
      orderBy: { warrantyExpiry: 'asc' },
      include: { assignedTo: { include: { user: true } } }
    }),

    prisma.asset.count({
      where: { ...buildWarrantyFilterWhere('EXPIRING_SOON', now), deletedAt: null },
    }),
    prisma.asset.count({
      where: { ...buildWarrantyFilterWhere('EXPIRED', now), deletedAt: null },
    }),
    prisma.asset.count({
      where: { ...buildWarrantyFilterWhere('ACTIVE', now), deletedAt: null },
    }),
    prisma.asset.count({
      where: { ...buildWarrantyFilterWhere('NO_WARRANTY', now), deletedAt: null },
    }),
  ]);

  // Combine and sort recent activities
  const activities = [
    ...recentAssignments.map(a => ({
      id: `assign-${a.id}`,
      action: 'Aset di-assign',
      desc: `${a.asset.model} ke ${a.employee.user.fullName}`,
      time: a.assignedDate,
      type: 'processing'
    })),
    ...recentMaintenance.map(m => ({
      id: `maint-${m.id}`,
      action: m.status === 'COMPLETED' ? 'Maintenance selesai' : 'Maintenance dimulai',
      desc: m.asset.model,
      time: m.status === 'COMPLETED' ? m.completionDate : m.maintenanceDate,
      type: m.status === 'COMPLETED' ? 'success' : 'warning'
    }))
  ].sort((a, b) => (b.time as any) - (a.time as any)).slice(0, 5);

  const statusCountMap = new Map<AssetStatus, number>(
    statusGroups.map((row) => [row.status, row._count._all])
  );
  const assetsByStatus = ALL_ASSET_STATUSES.map((status) => ({
    status,
    count: statusCountMap.get(status) ?? 0,
  }));

  const categoryCountMap = new Map<string, number>(
    categoryGroups.map((row) => [row.categoryId, row._count._all])
  );
  const assetsByCategory = categories
    .map((cat) => ({
      categoryId: cat.id,
      categoryName: cat.name,
      count: categoryCountMap.get(cat.id) ?? 0,
    }))
    .sort((a, b) => b.count - a.count || a.categoryName.localeCompare(b.categoryName));

  return {
    statistics: {
      totalAssets,
      availableAssets,
      assignedAssets,
      maintenanceAssets
    },
    assetsByStatus,
    assetsByCategory,
    warrantySummary: {
      expiringSoon: expiringSoonCount,
      expired: expiredCount,
      active: activeWarrantyCount,
      noWarranty: noWarrantyCount,
    },
    recentActivities: activities,
    expiringWarranties: expiringWarranties.map(a => {
      const { daysLeft } = deriveWarrantyInfo(a.warrantyExpiry, now);
      return {
        id: a.id,
        name: a.model,
        employee: a.assignedTo?.user?.fullName || 'Gudang IT',
        daysLeft: daysLeft ?? 0,
      };
    })
  };
};
