import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export const getDashboardStats = async () => {
  const [
    totalAssets,
    availableAssets,
    assignedAssets,
    maintenanceAssets,
    recentAssignments,
    recentMaintenance,
    expiringWarranties
  ] = await Promise.all([
    prisma.asset.count({ where: { deletedAt: null } }),
    prisma.asset.count({ where: { status: 'AVAILABLE', deletedAt: null } }),
    prisma.asset.count({ where: { status: 'ASSIGNED', deletedAt: null } }),
    prisma.asset.count({ where: { status: 'UNDER_MAINTENANCE', deletedAt: null } }),
    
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
    
    // Warranties expiring in the next 30 days
    prisma.asset.findMany({
      where: {
        warrantyExpiry: {
          gte: new Date(),
          lte: new Date(new Date().setDate(new Date().getDate() + 30))
        },
        deletedAt: null
      },
      take: 5,
      orderBy: { warrantyExpiry: 'asc' },
      include: { assignedTo: { include: { user: true } } }
    })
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

  return {
    statistics: {
      totalAssets,
      availableAssets,
      assignedAssets,
      maintenanceAssets
    },
    recentActivities: activities,
    expiringWarranties: expiringWarranties.map(a => {
      const daysLeft = Math.ceil((new Date(a.warrantyExpiry!).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24));
      return {
        id: a.id,
        name: a.model,
        employee: a.assignedTo?.user?.fullName || 'Gudang IT',
        daysLeft
      };
    })
  };
};
