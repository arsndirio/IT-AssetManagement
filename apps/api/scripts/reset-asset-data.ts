import { PrismaClient, AssetStatus } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🔄 Starting asset data reset...');

  // 1. Reset all assets to AVAILABLE and clear assignment
  const updatedAssets = await prisma.asset.updateMany({
    data: {
      status: AssetStatus.AVAILABLE,
      assignedToId: null,
    },
  });
  console.log(`✅ Assets reset: ${updatedAssets.count} rows affected (status -> AVAILABLE, cleared assignedToId).`);

  // 2. Delete all maintenance records
  const deletedMaintenances = await prisma.maintenanceRecord.deleteMany();
  console.log(`🗑️ MaintenanceRecord rows deleted: ${deletedMaintenances.count}.`);

  // 3. Delete all asset assignments
  const deletedAssignments = await prisma.assetAssignment.deleteMany();
  console.log(`🗑️ AssetAssignment rows deleted: ${deletedAssignments.count}.`);

  console.log('🎉 Reset complete!');
}

main()
  .catch((e) => {
    console.error('❌ Error during reset:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
