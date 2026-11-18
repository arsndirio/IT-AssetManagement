import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Mulai sinkronisasi dan perbaikan tanggal MaintenanceLog...');
  
  // Cari semua record maintenance yang memiliki endDate dan endDate < startDate
  const maintenances = await prisma.maintenanceRecord.findMany({
    where: { 
      completionDate: { not: null }
    }
  });

  let fixedCount = 0;

  for (const record of maintenances) {
    if (record.completionDate && record.completionDate < record.maintenanceDate) {
      console.log(`Menemukan record tanggal terbalik: ID ${record.id}`);
      console.log(`  Start: ${record.maintenanceDate.toISOString()}`);
      console.log(`  End  : ${record.completionDate.toISOString()}`);
      
      // Swap tanggal
      await prisma.maintenanceRecord.update({
        where: { id: record.id },
        data: {
          maintenanceDate: record.completionDate,
          completionDate: record.maintenanceDate,
        }
      });
      
      fixedCount++;
      console.log(`✅ Berhasil memperbaiki urutan tanggal untuk ID: ${record.id}`);
    }
  }

  console.log(`Sinkronisasi selesai. Total record diperbaiki: ${fixedCount}.`);
}

main()
  .catch((e) => {
    console.error('Error saat menjalankan script:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
