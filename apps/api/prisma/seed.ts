import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting seed...');

  // 1. Create Roles
  const adminRole = await prisma.role.upsert({
    where: { name: 'ADMIN' },
    update: {},
    create: { name: 'ADMIN', description: 'Full system access', permissions: ['ALL'] },
  });

  const itStaffRole = await prisma.role.upsert({
    where: { name: 'IT_STAFF' },
    update: {},
    create: { name: 'IT_STAFF', description: 'Manage assets and maintenance', permissions: ['MANAGE_ASSETS', 'MANAGE_MAINTENANCE', 'VIEW_REPORTS'] },
  });

  await prisma.role.upsert({
    where: { name: 'EMPLOYEE' },
    update: {},
    create: { name: 'EMPLOYEE', description: 'View own assigned assets', permissions: ['VIEW_OWN_ASSETS'] },
  });

  // 2. Create Admin User (Password: Admin123!)
  const hashedPassword = await bcrypt.hash('Admin123!', 10);
  await prisma.user.upsert({
    where: { email: 'admin@company.com' },
    update: {
      password: hashedPassword,
      roleId: adminRole.id,
      isActive: true,
    },
    create: {
      email: 'admin@company.com',
      password: hashedPassword,
      fullName: 'System Administrator',
      roleId: adminRole.id,
      isActive: true,
    },
  });

  // 2b. Create IT Staff User (Password: Itstaff123!)
  const itStaffPassword = await bcrypt.hash('Itstaff123!', 10);
  await prisma.user.upsert({
    where: { email: 'itstaff@company.com' },
    update: {
      password: itStaffPassword,
      roleId: itStaffRole.id,
      isActive: true,
    },
    create: {
      email: 'itstaff@company.com',
      password: itStaffPassword,
      fullName: 'IT Staff',
      roleId: itStaffRole.id,
      isActive: true,
    },
  });

  // 3. Create Sample Master Data
  const departments = ['IT Department', 'Human Resources', 'Finance', 'Marketing', 'Operations'];
  for (const dept of departments) {
    await prisma.department.upsert({ where: { name: dept }, update: {}, create: { name: dept } });
  }

  const locations = ['Head Office - Floor 1', 'Head Office - Floor 2', 'Branch Office', 'Warehouse', 'Remote'];
  for (const loc of locations) {
    await prisma.location.upsert({ where: { name: loc }, update: {}, create: { name: loc, address: 'Sample Address' } });
  }

  const categories = ['Laptop', 'Desktop PC', 'Monitor', 'Printer', 'Smartphone', 'Network Device', 'Server', 'Peripheral'];
  for (const cat of categories) {
    await prisma.assetCategory.upsert({ where: { name: cat }, update: {}, create: { name: cat } });
  }

  const brands = ['Lenovo', 'Dell', 'HP', 'Apple', 'Asus', 'Acer', 'Cisco', 'Epson', 'Logitech', 'Samsung'];
  for (const brand of brands) {
    await prisma.brand.upsert({ where: { name: brand }, update: {}, create: { name: brand } });
  }

  const vendors = ['PT Teknologi Maju', 'CV Komputer Jaya', 'Global IT Solutions', 'Mitra Hardware', 'Digital Store'];
  for (const vendor of vendors) {
    await prisma.vendor.upsert({ where: { name: vendor }, update: {}, create: { name: vendor, contactInfo: { phone: '021-1234567', email: 'info@vendor.com' } } });
  }

  // 4. Create Dummy Employee
  const employeeRole = await prisma.role.findUnique({ where: { name: 'EMPLOYEE' } });
  const itDept = await prisma.department.findUnique({ where: { name: 'IT Department' } });
  
  if (employeeRole && itDept) {
    const employeePassword = await bcrypt.hash('Karyawan123!', 10);
    const employeeUser = await prisma.user.upsert({
      where: { email: 'karyawan@company.com' },
      update: {
        password: employeePassword,
        fullName: 'Karyawan Biasa',
      },
      create: {
        email: 'karyawan@company.com',
        password: employeePassword,
        fullName: 'Karyawan Biasa',
        roleId: employeeRole.id,
        isActive: true,
      }
    });

    const employee = await prisma.employee.upsert({
      where: { employeeCode: 'EMP-001' },
      update: {
        userId: employeeUser.id,
      },
      create: {
        userId: employeeUser.id,
        employeeCode: 'EMP-001',
        departmentId: itDept.id,
        position: 'Software Engineer',
      }
    });

    // 5. Create Dummy Assets
    const catLaptop = await prisma.assetCategory.findUnique({ where: { name: 'Laptop' } });
    const catMonitor = await prisma.assetCategory.findUnique({ where: { name: 'Monitor' } });
    const brandLenovo = await prisma.brand.findUnique({ where: { name: 'Lenovo' } });
    const brandDell = await prisma.brand.findUnique({ where: { name: 'Dell' } });
    const locHQ = await prisma.location.findUnique({ where: { name: 'Head Office - Floor 1' } });
    const adminUser = await prisma.user.findUnique({ where: { email: 'admin@company.com' } });

    if (catLaptop && catMonitor && brandLenovo && brandDell && locHQ && adminUser) {
      const dummyAssets = [
        { assetTag: 'AST-2024-001', serialNumber: 'SN-LNV-001', model: 'Laptop Lenovo ThinkPad X1 Carbon', status: 'AVAILABLE', categoryId: catLaptop.id, brandId: brandLenovo.id, locationId: locHQ.id, purchasePrice: 15000000 },
        { assetTag: 'AST-2024-002', serialNumber: 'SN-LNV-002', model: 'Laptop Lenovo ThinkPad T14', status: 'AVAILABLE', categoryId: catLaptop.id, brandId: brandLenovo.id, locationId: locHQ.id, purchasePrice: 12000000 },
        { assetTag: 'AST-2024-003', serialNumber: 'SN-DLL-001', model: 'Monitor Dell UltraSharp 27', status: 'AVAILABLE', categoryId: catMonitor.id, brandId: brandDell.id, locationId: locHQ.id, purchasePrice: 5000000 },
        { assetTag: 'AST-2024-004', serialNumber: 'SN-DLL-002', model: 'Monitor Dell UltraSharp 24', status: 'AVAILABLE', categoryId: catMonitor.id, brandId: brandDell.id, locationId: locHQ.id, purchasePrice: 4000000 },
        
        { assetTag: 'AST-2024-005', serialNumber: 'SN-LNV-003', model: 'Laptop Lenovo ThinkPad P15', status: 'ASSIGNED', categoryId: catLaptop.id, brandId: brandLenovo.id, locationId: locHQ.id, purchasePrice: 20000000, assignedToId: employee.id },
        { assetTag: 'AST-2024-006', serialNumber: 'SN-DLL-003', model: 'Monitor Dell UltraSharp 32', status: 'ASSIGNED', categoryId: catMonitor.id, brandId: brandDell.id, locationId: locHQ.id, purchasePrice: 8000000, assignedToId: employee.id },
        
        { assetTag: 'AST-2024-007', serialNumber: 'SN-LNV-004', model: 'Laptop Lenovo ThinkPad X13', status: 'UNDER_MAINTENANCE', categoryId: catLaptop.id, brandId: brandLenovo.id, locationId: locHQ.id, purchasePrice: 13000000 },
        { assetTag: 'AST-2024-008', serialNumber: 'SN-DLL-004', model: 'Monitor Dell Professional 24', status: 'UNDER_MAINTENANCE', categoryId: catMonitor.id, brandId: brandDell.id, locationId: locHQ.id, purchasePrice: 3500000 },
      ];

      for (const asset of dummyAssets) {
        const createdAsset = await prisma.asset.upsert({
          where: { assetTag: asset.assetTag },
          update: {},
          create: {
            ...asset,
            status: asset.status as any,
            purchaseDate: new Date(new Date().setMonth(new Date().getMonth() - 6)),
            warrantyExpiry: new Date(new Date().setFullYear(new Date().getFullYear() + 1, new Date().getMonth() + 6)),
            createdBy: adminUser.id,
          }
        });

        if (createdAsset.status === 'ASSIGNED') {
          // Check if assignment exists
          const existingAssignment = await prisma.assetAssignment.findFirst({
            where: { assetId: createdAsset.id, employeeId: employee.id, returnedDate: null }
          });

          if (!existingAssignment) {
            await prisma.assetAssignment.create({
              data: {
                assetId: createdAsset.id,
                employeeId: employee.id,
                assignedBy: adminUser.id,
                assignedDate: new Date(new Date().setMonth(new Date().getMonth() - 1)),
                notes: 'Seeded assignment'
              }
            });
          }
        }

        if (createdAsset.status === 'UNDER_MAINTENANCE') {
          const existingMaintenance = await prisma.maintenanceRecord.findFirst({
            where: { assetId: createdAsset.id, status: 'IN_PROGRESS' }
          });

          if (!existingMaintenance) {
            await prisma.maintenanceRecord.create({
              data: {
                assetId: createdAsset.id,
                maintenanceDate: new Date(new Date().setDate(new Date().getDate() - 3)),
                problemDesc: asset.assetTag === 'AST-2024-007'
                  ? 'Baterai cepat habis dan port charger longgar'
                  : 'Panel layar berkedip dan terdapat dead pixel',
                technician: 'Tim IT Support',
                status: 'IN_PROGRESS',
                createdBy: adminUser.id,
              }
            });
          }
        }
      }
    }
  }

  console.log('✅ Seed completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
