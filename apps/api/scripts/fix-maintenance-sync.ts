import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Mulai sinkronisasi data MaintenanceLog...');
  
  // Cari semua record maintenance yang statusnya IN_PROGRESS tapi endDate null
  const activeMaintenances = await prisma.maintenanceRecord.findMany({
    where: { 
      status: 'IN_PROGRESS',
      completionDate: null
    },
    include: { asset: true }
  });

  let fixedCount = 0;

  for (const record of activeMaintenances) {
    if (record.asset.status === 'AVAILABLE' || record.asset.status === 'ASSIGNED') {
      console.log(`Menemukan aset tidak sinkron: Asset ID ${record.assetId} (Status: ${record.asset.status}) memiliki MaintenanceRecord IN_PROGRESS.`);
      
      // Update record ini menjadi COMPLETED dengan completionDate saat ini (atau createdAt record)
      await prisma.maintenanceRecord.update({
        where: { id: record.id },
        data: {
          status: 'COMPLETED',
          completionDate: record.createdAt,
          actionTaken: '[Auto-Fixed] Disinkronisasi oleh sistem perbaikan.'
        }
      });
      
      fixedCount++;
      console.log(`✅ Berhasil memperbaiki MaintenanceRecord ID: ${record.id}`);
    }
  }

  console.log(`Sinkronisasi selesai. Total diperbaiki: ${fixedCount} record.`);
}

main()
  .catch((e) => {
    console.error('Error saat menjalankan script:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
