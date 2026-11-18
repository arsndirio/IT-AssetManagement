import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🔄 Memulai verifikasi database...');
  
  try {
    // 1. Test Koneksi
    await prisma.$connect();
    console.log('✅ Koneksi database berhasil');
    
    // 2. Hitung jumlah record penting
    const userCount = await prisma.user.count();
    const assetCount = await prisma.asset.count();
    const employeeCount = await prisma.employee.count();
    const maintenanceCount = await prisma.maintenanceRecord.count();
    const assignmentCount = await prisma.assetAssignment.count();

    console.log('\n📊 Ringkasan Data:');
    console.log(`- Users           : ${userCount}`);
    console.log(`- Assets          : ${assetCount}`);
    console.log(`- Employees       : ${employeeCount}`);
    console.log(`- Maintenance Logs: ${maintenanceCount}`);
    console.log(`- Assignments     : ${assignmentCount}`);

    // 3. Cek data admin
    const adminUser = await prisma.user.findFirst({
      where: { email: 'admin@company.com' },
      include: { role: true }
    });

    if (adminUser) {
      console.log(`\n✅ Akun Admin ditemukan: ${adminUser.email}`);
    } else {
      console.log(`\n❌ ERROR: Akun Admin tidak ditemukan! Ini penyebab gagal login.`);
      console.log('💡 Solusi: Jalankan "npx prisma db seed" untuk memulihkan akun admin.');
    }

  } catch (error) {
    console.error('\n❌ Gagal terhubung ke database atau skema tidak sinkron:', error);
  } finally {
    await prisma.$disconnect();
  }
}

main();
