import 'dotenv/config';
import {
  AssetCondition,
  AssetStatus,
  HistoryActionType,
  MaintenanceStatus,
  Prisma,
  PrismaClient,
} from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { AUDIT_ACTIONS, AUDIT_RESOURCE_TYPES } from '../src/domain/audit-actions';
import { deriveWarrantyStatus } from '../src/domain/warranty';

const prisma = new PrismaClient();

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function daysFromToday(offsetDays: number, baseNow: Date): Date {
  const d = new Date(baseNow.getFullYear(), baseNow.getMonth(), baseNow.getDate(), 12, 0, 0, 0);
  d.setTime(d.getTime() + offsetDays * MS_PER_DAY);
  return d;
}

function daysAgo(days: number, baseNow: Date): Date {
  return daysFromToday(-Math.abs(days), baseNow);
}

async function checkDatabaseEmpty(): Promise<{ totalRows: number; nonEmptyTables: Array<{ table: string; count: number }> }> {
  const counts = await Promise.all([
    prisma.role.count().then((c) => ({ table: 'roles', count: c })),
    prisma.user.count().then((c) => ({ table: 'users', count: c })),
    prisma.refreshSession.count().then((c) => ({ table: 'refresh_sessions', count: c })),
    prisma.department.count().then((c) => ({ table: 'departments', count: c })),
    prisma.location.count().then((c) => ({ table: 'locations', count: c })),
    prisma.assetCategory.count().then((c) => ({ table: 'asset_categories', count: c })),
    prisma.brand.count().then((c) => ({ table: 'brands', count: c })),
    prisma.vendor.count().then((c) => ({ table: 'vendors', count: c })),
    prisma.employee.count().then((c) => ({ table: 'employees', count: c })),
    prisma.asset.count().then((c) => ({ table: 'assets', count: c })),
    prisma.assetAssignment.count().then((c) => ({ table: 'asset_assignments', count: c })),
    prisma.assetTransfer.count().then((c) => ({ table: 'asset_transfers', count: c })),
    prisma.maintenanceRecord.count().then((c) => ({ table: 'maintenance_records', count: c })),
    prisma.assetHistory.count().then((c) => ({ table: 'asset_histories', count: c })),
    prisma.auditLog.count().then((c) => ({ table: 'audit_logs', count: c })),
  ]);

  const nonEmptyTables = counts.filter((c) => c.count > 0);
  const totalRows = counts.reduce((sum, item) => sum + item.count, 0);
  return { totalRows, nonEmptyTables };
}

async function truncateAllApplicationTables(): Promise<void> {
  const tables = await prisma.$queryRawUnsafe<Array<{ tablename: string }>>(
    `SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`
  );

  if (tables.length > 0) {
    const quoted = tables.map((t) => `"public"."${t.tablename}"`).join(', ');
    await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${quoted} RESTART IDENTITY CASCADE`);
  }
}

const SENSITIVE_KEY_PATTERN = /password|token|secret|hash/i;

function sanitizeAuditPayload(value: unknown): unknown {
  if (value === null || value === undefined || typeof value !== 'object') return value;
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(sanitizeAuditPayload);

  const result: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    if (SENSITIVE_KEY_PATTERN.test(key) || val === undefined) continue;
    result[key] = sanitizeAuditPayload(val);
  }
  return result;
}

async function main() {
  // Guard 1: Tolak NODE_ENV=production
  if (process.env.NODE_ENV === 'production') {
    console.error('❌ REFUSING TO SEED DEMO DATA: NODE_ENV=production terdeteksi.');
    process.exit(1);
  }

  const isForce = process.argv.includes('--force');
  const now = new Date();

  await prisma.$connect();

  // Guard 2: Tolak DB non-kosong kecuali --force
  const { totalRows, nonEmptyTables } = await checkDatabaseEmpty();
  if (totalRows > 0 && !isForce) {
    console.error(
      `❌ REFUSING TO SEED DEMO DATA: Database tidak kosong (${totalRows} record ditemukan di: ${nonEmptyTables
        .map((t) => `${t.table}=${t.count}`)
        .join(', ')}).`
    );
    console.error('💡 Jalankan ulang dengan flag --force (pnpm --filter api db:seed:demo:force) untuk truncate & reseed.');
    process.exit(1);
  }

  if (isForce && totalRows > 0) {
    console.log(`⚠️ Flag --force aktif: mengosongkan ${totalRows} record aplikasi via TRUNCATE CASCADE...`);
    await truncateAllApplicationTables();
  }

  console.log('🌱 Memulai seeding dataset demo deterministik...');

  // 1. Roles
  const adminRole = await prisma.role.upsert({
    where: { name: 'ADMIN' },
    update: {},
    create: { name: 'ADMIN', description: 'Full system access', permissions: ['ALL'] },
  });
  const itStaffRole = await prisma.role.upsert({
    where: { name: 'IT_STAFF' },
    update: {},
    create: {
      name: 'IT_STAFF',
      description: 'Manage assets and maintenance',
      permissions: ['MANAGE_ASSETS', 'MANAGE_MAINTENANCE', 'VIEW_REPORTS'],
    },
  });
  const employeeRole = await prisma.role.upsert({
    where: { name: 'EMPLOYEE' },
    update: {},
    create: {
      name: 'EMPLOYEE',
      description: 'View own assigned assets',
      permissions: ['VIEW_OWN_ASSETS'],
    },
  });

  // 2. Users (Admin & IT Staff)
  const adminPasswordHash = await bcrypt.hash('Admin123!', 10);
  const itStaffPasswordHash = await bcrypt.hash('Itstaff123!', 10);
  const employeePasswordHash = await bcrypt.hash('Karyawan123!', 10);

  const adminUser = await prisma.user.create({
    data: {
      email: 'admin@company.com',
      password: adminPasswordHash,
      fullName: 'System Administrator',
      roleId: adminRole.id,
      isActive: true,
      lastLoginAt: daysAgo(1, now),
    },
  });

  const itStaffUser = await prisma.user.create({
    data: {
      email: 'itstaff@company.com',
      password: itStaffPasswordHash,
      fullName: 'Raka Pratama (IT Staff)',
      roleId: itStaffRole.id,
      isActive: true,
      lastLoginAt: daysAgo(1, now),
    },
  });

  const itSupportUser = await prisma.user.create({
    data: {
      email: 'itstaff2@company.com',
      password: itStaffPasswordHash,
      fullName: 'Dina Kartika (IT Support)',
      roleId: itStaffRole.id,
      isActive: true,
      lastLoginAt: daysAgo(3, now),
    },
  });

  // 3. Master Data
  const departmentSpecs = [
    { name: 'IT Department', description: 'Infrastructure, engineering, and internal IT operations' },
    { name: 'Human Resources', description: 'People operations, talent acquisition, and payroll' },
    { name: 'Finance', description: 'Accounting, procurement, and corporate treasury' },
    { name: 'Marketing', description: 'Brand growth, digital campaigns, and communications' },
    { name: 'Operations', description: 'Supply chain, facilities, and customer fulfillment' },
    { name: 'Product & Design', description: 'Product management, UX research, and visual design' },
  ];
  const deptMap: Record<string, string> = {};
  for (const spec of departmentSpecs) {
    const dept = await prisma.department.create({ data: spec });
    deptMap[spec.name] = dept.id;
  }

  const locationSpecs = [
    { name: 'Head Office - Floor 1', address: 'Jl. Jend. Sudirman Kav. 45, Jakarta Selatan (Lt. 1)' },
    { name: 'Head Office - Floor 2', address: 'Jl. Jend. Sudirman Kav. 45, Jakarta Selatan (Lt. 2)' },
    { name: 'Head Office - Floor 3', address: 'Jl. Jend. Sudirman Kav. 45, Jakarta Selatan (Lt. 3 - Server & Lab)' },
    { name: 'Branch Office Bandung', address: 'Jl. Asia Afrika No. 88, Bandung' },
    { name: 'Warehouse', address: 'Kawasan Pergudangan Bizpark Blok C-12, Bekasi' },
    { name: 'Remote', address: 'Distribusi Karyawan Hybrid / WFH' },
  ];
  const locMap: Record<string, string> = {};
  for (const spec of locationSpecs) {
    const loc = await prisma.location.create({ data: spec });
    locMap[spec.name] = loc.id;
  }

  const categorySpecs = [
    { name: 'Laptop', description: 'Notebook dan ultrabook kerja karyawan' },
    { name: 'Desktop PC', description: 'Workstation dan desktop operasional' },
    { name: 'Monitor', description: 'Layar eksternal dan display desain' },
    { name: 'Printer', description: 'Printer laser, multifungsi, dan scanner' },
    { name: 'Smartphone', description: 'Perangkat mobile operasional dan OTP' },
    { name: 'Network Device', description: 'Router, switch, firewall, dan access point' },
    { name: 'Server', description: 'Rack server, NAS, dan perangkat infrastruktur' },
    { name: 'Peripheral', description: 'Docking station, UPS, webcam, headset' },
  ];
  const catMap: Record<string, string> = {};
  for (const spec of categorySpecs) {
    const cat = await prisma.assetCategory.create({ data: spec });
    catMap[spec.name] = cat.id;
  }

  const brandNames = ['Lenovo', 'Dell', 'HP', 'Apple', 'Asus', 'Acer', 'Cisco', 'Epson', 'Logitech', 'Samsung'];
  const brandMap: Record<string, string> = {};
  for (const name of brandNames) {
    const brand = await prisma.brand.create({ data: { name } });
    brandMap[name] = brand.id;
  }

  const vendorSpecs = [
    { name: 'PT Teknologi Maju', contactInfo: { phone: '021-5550101', email: 'sales@teknologimaju.co.id', pic: 'Hendra Wijaya' } },
    { name: 'CV Komputer Jaya', contactInfo: { phone: '021-5550202', email: 'order@komputerjaya.id', pic: 'Siti Aminah' } },
    { name: 'Global IT Solutions', contactInfo: { phone: '021-5550303', email: 'enterprise@globalitsolutions.com', pic: 'Budi Santoso' } },
    { name: 'Mitra Hardware', contactInfo: { phone: '022-4440404', email: 'service@mitrahardware.co.id', pic: 'Agus Salim' } },
    { name: 'Digital Store', contactInfo: { phone: '021-5550505', email: 'b2b@digitalstore.id', pic: 'Maya Putri' } },
  ];
  const vendorMap: Record<string, string> = {};
  for (const spec of vendorSpecs) {
    const vendor = await prisma.vendor.create({ data: spec });
    vendorMap[spec.name] = vendor.id;
  }

  // 4. 10 Employees lintas seluruh department
  const employeeSpecs = [
    { email: 'karyawan@company.com', fullName: 'Karyawan Biasa', code: 'EMP-001', dept: 'IT Department', position: 'Software Engineer', phone: '081210000001' },
    { email: 'andi.setiawan@company.com', fullName: 'Andi Setiawan', code: 'EMP-002', dept: 'IT Department', position: 'DevOps Engineer', phone: '081210000002' },
    { email: 'nadia.kusuma@company.com', fullName: 'Nadia Kusuma', code: 'EMP-003', dept: 'Product & Design', position: 'UI/UX Designer', phone: '081210000003' },
    { email: 'bagus.prasetyo@company.com', fullName: 'Bagus Prasetyo', code: 'EMP-004', dept: 'Finance', position: 'Senior Accountant', phone: '081210000004' },
    { email: 'clarissa.tan@company.com', fullName: 'Clarissa Tan', code: 'EMP-005', dept: 'Marketing', position: 'Performance Marketer', phone: '081210000005' },
    { email: 'dimas.haryanto@company.com', fullName: 'Dimas Haryanto', code: 'EMP-006', dept: 'Operations', position: 'Operations Lead', phone: '081210000006' },
    { email: 'fitri.ramadhani@company.com', fullName: 'Fitri Ramadhani', code: 'EMP-007', dept: 'Human Resources', position: 'HR Business Partner', phone: '081210000007' },
    { email: 'gilang.maulana@company.com', fullName: 'Gilang Maulana', code: 'EMP-008', dept: 'Product & Design', position: 'Product Manager', phone: '081210000008' },
    { email: 'hana.permatasari@company.com', fullName: 'Hana Permatasari', code: 'EMP-009', dept: 'Finance', position: 'Finance Analyst', phone: '081210000009' },
    { email: 'irfan.hakim@company.com', fullName: 'Irfan Hakim', code: 'EMP-010', dept: 'Operations', position: 'Logistics Coordinator', phone: '081210000010' },
  ];

  const empMap: Record<string, { employeeId: string; userId: string; fullName: string }> = {};
  for (let i = 0; i < employeeSpecs.length; i++) {
    const spec = employeeSpecs[i];
    const user = await prisma.user.create({
      data: {
        email: spec.email,
        password: employeePasswordHash,
        fullName: spec.fullName,
        roleId: employeeRole.id,
        isActive: true,
        lastLoginAt: daysAgo(2 + i, now),
      },
    });
    const emp = await prisma.employee.create({
      data: {
        userId: user.id,
        employeeCode: spec.code,
        departmentId: deptMap[spec.dept],
        position: spec.position,
        phone: spec.phone,
      },
    });
    empMap[spec.code] = { employeeId: emp.id, userId: user.id, fullName: spec.fullName };
  }

  // 5. 32 Active Assets + 1 Soft-Deleted Asset (all 6 AssetStatus & all 4 warranty categories)
  interface DemoAssetSpec {
    tag: string;
    serial: string;
    model: string;
    category: string;
    brand: string;
    vendor: string;
    location: string;
    status: AssetStatus;
    condition: AssetCondition;
    price: number;
    purchaseDaysAgo: number;
    warrantyOffsetDays: number | null;
    assignedEmpCode?: string;
    specs?: Prisma.InputJsonValue;
    notes?: string;
    deletedDaysAgo?: number;
  }

  const assetSpecs: DemoAssetSpec[] = [
    // --- AVAILABLE (9) ---
    { tag: 'AST-2026-001', serial: 'SN-DEMO-001', model: 'ThinkPad X1 Carbon Gen 11', category: 'Laptop', brand: 'Lenovo', vendor: 'PT Teknologi Maju', location: 'Warehouse', status: AssetStatus.AVAILABLE, condition: AssetCondition.NEW, price: 24500000, purchaseDaysAgo: 90, warrantyOffsetDays: 540, specs: { cpu: 'Core i7-1365U', ram: '32GB', storage: '1TB NVMe' }, notes: 'Siap dialokasikan untuk engineering' },
    { tag: 'AST-2026-002', serial: 'SN-DEMO-002', model: 'Latitude 5440', category: 'Laptop', brand: 'Dell', vendor: 'Global IT Solutions', location: 'Head Office - Floor 1', status: AssetStatus.AVAILABLE, condition: AssetCondition.GOOD, price: 18900000, purchaseDaysAgo: 420, warrantyOffsetDays: 14, specs: { cpu: 'Core i5-1345U', ram: '16GB', storage: '512GB' }, notes: 'Unit cadangan siap pakai' },
    { tag: 'AST-2026-003', serial: 'SN-DEMO-003', model: 'EliteBook 840 G10', category: 'Laptop', brand: 'HP', vendor: 'CV Komputer Jaya', location: 'Head Office - Floor 2', status: AssetStatus.AVAILABLE, condition: AssetCondition.GOOD, price: 21000000, purchaseDaysAgo: 760, warrantyOffsetDays: -45, specs: { cpu: 'Core i7-1355U', ram: '16GB', storage: '512GB' } },
    { tag: 'AST-2026-004', serial: 'SN-DEMO-004', model: 'UltraSharp U2723QE 27"', category: 'Monitor', brand: 'Dell', vendor: 'PT Teknologi Maju', location: 'Head Office - Floor 1', status: AssetStatus.AVAILABLE, condition: AssetCondition.GOOD, price: 8750000, purchaseDaysAgo: 200, warrantyOffsetDays: 180, specs: { resolution: '4K UHD', panel: 'IPS Black' } },
    { tag: 'AST-2026-005', serial: 'SN-DEMO-005', model: 'Catalyst 2960-X 48 Port', category: 'Network Device', brand: 'Cisco', vendor: 'Global IT Solutions', location: 'Head Office - Floor 3', status: AssetStatus.AVAILABLE, condition: AssetCondition.GOOD, price: 32000000, purchaseDaysAgo: 350, warrantyOffsetDays: 25, specs: { ports: 48, poe: true } },
    { tag: 'AST-2026-006', serial: 'SN-DEMO-006', model: 'PowerEdge R450 Rack Server', category: 'Server', brand: 'Dell', vendor: 'Global IT Solutions', location: 'Head Office - Floor 3', status: AssetStatus.AVAILABLE, condition: AssetCondition.GOOD, price: 68500000, purchaseDaysAgo: 620, warrantyOffsetDays: 400, specs: { cpu: 'Dual Xeon Silver', ram: '128GB ECC' } },
    { tag: 'AST-2026-007', serial: 'SN-DEMO-007', model: 'EcoTank L6490', category: 'Printer', brand: 'Epson', vendor: 'Mitra Hardware', location: 'Branch Office Bandung', status: AssetStatus.AVAILABLE, condition: AssetCondition.FAIR, price: 6400000, purchaseDaysAgo: 800, warrantyOffsetDays: -120, specs: { type: 'All-in-One Inkjet', duplex: true } },
    { tag: 'AST-2026-008', serial: 'SN-DEMO-008', model: 'BRIO 4K Pro Webcam', category: 'Peripheral', brand: 'Logitech', vendor: 'Digital Store', location: 'Warehouse', status: AssetStatus.AVAILABLE, condition: AssetCondition.NEW, price: 3100000, purchaseDaysAgo: 60, warrantyOffsetDays: null, specs: { connectivity: 'USB-C' } },
    { tag: 'AST-2026-009', serial: 'SN-DEMO-009', model: 'ProArt Display PA279CV', category: 'Monitor', brand: 'Asus', vendor: 'CV Komputer Jaya', location: 'Head Office - Floor 2', status: AssetStatus.AVAILABLE, condition: AssetCondition.GOOD, price: 7900000, purchaseDaysAgo: 310, warrantyOffsetDays: 0, specs: { resolution: '4K UHD', calibration: 'Calman Verified' } },

    // --- ASSIGNED (11) ---
    { tag: 'AST-2026-010', serial: 'SN-DEMO-010', model: 'MacBook Pro 14 M3 Pro', category: 'Laptop', brand: 'Apple', vendor: 'Global IT Solutions', location: 'Head Office - Floor 2', status: AssetStatus.ASSIGNED, condition: AssetCondition.NEW, price: 34900000, purchaseDaysAgo: 150, warrantyOffsetDays: 580, assignedEmpCode: 'EMP-001', specs: { chip: 'Apple M3 Pro', ram: '18GB', storage: '512GB' } },
    { tag: 'AST-2026-011', serial: 'SN-DEMO-011', model: 'Odyssey G5 32"', category: 'Monitor', brand: 'Samsung', vendor: 'Digital Store', location: 'Head Office - Floor 2', status: AssetStatus.ASSIGNED, condition: AssetCondition.GOOD, price: 5400000, purchaseDaysAgo: 280, warrantyOffsetDays: 85, assignedEmpCode: 'EMP-001', specs: { resolution: 'QHD', refreshRate: '165Hz' } },
    { tag: 'AST-2026-012', serial: 'SN-DEMO-012', model: 'ThinkPad T14 Gen 4', category: 'Laptop', brand: 'Lenovo', vendor: 'PT Teknologi Maju', location: 'Head Office - Floor 2', status: AssetStatus.ASSIGNED, condition: AssetCondition.GOOD, price: 22300000, purchaseDaysAgo: 340, warrantyOffsetDays: 20, assignedEmpCode: 'EMP-002', specs: { cpu: 'Core i7-1360P', ram: '32GB', storage: '1TB' } },
    { tag: 'AST-2026-013', serial: 'SN-DEMO-013', model: 'MacBook Pro 16 M3', category: 'Laptop', brand: 'Apple', vendor: 'Global IT Solutions', location: 'Head Office - Floor 1', status: AssetStatus.ASSIGNED, condition: AssetCondition.NEW, price: 39500000, purchaseDaysAgo: 110, warrantyOffsetDays: 620, assignedEmpCode: 'EMP-003', specs: { chip: 'M3 Max', ram: '36GB', storage: '1TB' } },
    { tag: 'AST-2026-014', serial: 'SN-DEMO-014', model: 'ThinkCentre M70q Tiny', category: 'Desktop PC', brand: 'Lenovo', vendor: 'CV Komputer Jaya', location: 'Head Office - Floor 1', status: AssetStatus.ASSIGNED, condition: AssetCondition.GOOD, price: 12800000, purchaseDaysAgo: 490, warrantyOffsetDays: -15, assignedEmpCode: 'EMP-004', specs: { cpu: 'Core i5-13400T', ram: '16GB', storage: '512GB' } },
    { tag: 'AST-2026-015', serial: 'SN-DEMO-015', model: 'Zenbook 14 OLED UX3405', category: 'Laptop', brand: 'Asus', vendor: 'Digital Store', location: 'Branch Office Bandung', status: AssetStatus.ASSIGNED, condition: AssetCondition.GOOD, price: 17600000, purchaseDaysAgo: 210, warrantyOffsetDays: 155, assignedEmpCode: 'EMP-005', specs: { cpu: 'Core Ultra 7', ram: '16GB', storage: '1TB' } },
    { tag: 'AST-2026-016', serial: 'SN-DEMO-016', model: 'Galaxy S24 Enterprise', category: 'Smartphone', brand: 'Samsung', vendor: 'PT Teknologi Maju', location: 'Head Office - Floor 1', status: AssetStatus.ASSIGNED, condition: AssetCondition.GOOD, price: 13900000, purchaseDaysAgo: 180, warrantyOffsetDays: 185, assignedEmpCode: 'EMP-006', specs: { storage: '256GB', dualSim: true } },
    { tag: 'AST-2026-017', serial: 'SN-DEMO-017', model: 'ProBook 440 G10', category: 'Laptop', brand: 'HP', vendor: 'CV Komputer Jaya', location: 'Head Office - Floor 1', status: AssetStatus.ASSIGNED, condition: AssetCondition.GOOD, price: 15200000, purchaseDaysAgo: 360, warrantyOffsetDays: 5, assignedEmpCode: 'EMP-007', specs: { cpu: 'Core i5-1335U', ram: '16GB', storage: '512GB' } },
    { tag: 'AST-2026-018', serial: 'SN-DEMO-018', model: 'MacBook Air 15 M3', category: 'Laptop', brand: 'Apple', vendor: 'Global IT Solutions', location: 'Remote', status: AssetStatus.ASSIGNED, condition: AssetCondition.NEW, price: 23500000, purchaseDaysAgo: 75, warrantyOffsetDays: 290, assignedEmpCode: 'EMP-008', specs: { chip: 'Apple M3', ram: '16GB', storage: '512GB' } },
    { tag: 'AST-2026-019', serial: 'SN-DEMO-019', model: 'OptiPlex 7010 SFF', category: 'Desktop PC', brand: 'Dell', vendor: 'PT Teknologi Maju', location: 'Head Office - Floor 1', status: AssetStatus.ASSIGNED, condition: AssetCondition.FAIR, price: 14100000, purchaseDaysAgo: 740, warrantyOffsetDays: -90, assignedEmpCode: 'EMP-009', specs: { cpu: 'Core i5-12500', ram: '16GB', storage: '512GB' } },
    { tag: 'AST-2026-020', serial: 'SN-DEMO-020', model: 'Galaxy Tab Active5', category: 'Smartphone', brand: 'Samsung', vendor: 'Mitra Hardware', location: 'Warehouse', status: AssetStatus.ASSIGNED, condition: AssetCondition.GOOD, price: 9800000, purchaseDaysAgo: 140, warrantyOffsetDays: 225, assignedEmpCode: 'EMP-010', specs: { rugged: 'IP68', connectivity: '5G' } },

    // --- UNDER_MAINTENANCE (4) ---
    { tag: 'AST-2026-021', serial: 'SN-DEMO-021', model: 'XPS 15 9530', category: 'Laptop', brand: 'Dell', vendor: 'Global IT Solutions', location: 'Head Office - Floor 2', status: AssetStatus.UNDER_MAINTENANCE, condition: AssetCondition.FAIR, price: 31500000, purchaseDaysAgo: 350, warrantyOffsetDays: 15, specs: { cpu: 'Core i7-13700H', ram: '32GB', gpu: 'RTX 4060' }, notes: 'Thermal throttling & baterai cepat drop' },
    { tag: 'AST-2026-022', serial: 'SN-DEMO-022', model: 'LaserJet Enterprise M507dn', category: 'Printer', brand: 'HP', vendor: 'Mitra Hardware', location: 'Head Office - Floor 1', status: AssetStatus.UNDER_MAINTENANCE, condition: AssetCondition.POOR, price: 11200000, purchaseDaysAgo: 880, warrantyOffsetDays: -200, specs: { speed: '45 ppm', network: 'Gigabit LAN' } },
    { tag: 'AST-2026-023', serial: 'SN-DEMO-023', model: 'ThinkSystem SR550', category: 'Server', brand: 'Lenovo', vendor: 'Global IT Solutions', location: 'Head Office - Floor 3', status: AssetStatus.UNDER_MAINTENANCE, condition: AssetCondition.FAIR, price: 74000000, purchaseDaysAgo: 500, warrantyOffsetDays: 230, specs: { storage: '4x 4TB SAS RAID10' } },
    { tag: 'AST-2026-024', serial: 'SN-DEMO-024', model: 'Meraki MR46 Access Point', category: 'Network Device', brand: 'Cisco', vendor: 'PT Teknologi Maju', location: 'Branch Office Bandung', status: AssetStatus.UNDER_MAINTENANCE, condition: AssetCondition.FAIR, price: 16500000, purchaseDaysAgo: 400, warrantyOffsetDays: 30, specs: { wifi: 'Wi-Fi 6' } },

    // --- DAMAGED (3) ---
    { tag: 'AST-2026-025', serial: 'SN-DEMO-025', model: 'TravelMate P4 Spin', category: 'Laptop', brand: 'Acer', vendor: 'CV Komputer Jaya', location: 'Warehouse', status: AssetStatus.DAMAGED, condition: AssetCondition.DAMAGED, price: 13500000, purchaseDaysAgo: 920, warrantyOffsetDays: -300, notes: 'Layar retak akibat benturan' },
    { tag: 'AST-2026-026', serial: 'SN-DEMO-026', model: 'WorkForce Pro WF-C5790', category: 'Printer', brand: 'Epson', vendor: 'Mitra Hardware', location: 'Warehouse', status: AssetStatus.DAMAGED, condition: AssetCondition.DAMAGED, price: 7800000, purchaseDaysAgo: 700, warrantyOffsetDays: null, notes: 'Printhead rusak berat menunggu keputusan retire' },
    { tag: 'AST-2026-027', serial: 'SN-DEMO-027', model: 'ROG Strix G16', category: 'Laptop', brand: 'Asus', vendor: 'Digital Store', location: 'Head Office - Floor 2', status: AssetStatus.DAMAGED, condition: AssetCondition.DAMAGED, price: 26800000, purchaseDaysAgo: 335, warrantyOffsetDays: 30, notes: 'Port USB-C power board korslet' },

    // --- LOST (2) ---
    { tag: 'AST-2026-028', serial: 'SN-DEMO-028', model: 'Galaxy A54 Work', category: 'Smartphone', brand: 'Samsung', vendor: 'Digital Store', location: 'Remote', status: AssetStatus.LOST, condition: AssetCondition.FAIR, price: 6200000, purchaseDaysAgo: 520, warrantyOffsetDays: -150, notes: 'Hilang saat perjalanan dinas luar kota; berita acara terlampir' },
    { tag: 'AST-2026-029', serial: 'SN-DEMO-029', model: 'MX Master 3S + Keys Combo', category: 'Peripheral', brand: 'Logitech', vendor: 'Digital Store', location: 'Remote', status: AssetStatus.LOST, condition: AssetCondition.GOOD, price: 3200000, purchaseDaysAgo: 260, warrantyOffsetDays: null, notes: 'Perangkat tidak ditemukan saat audit inventaris kuartalan' },

    // --- RETIRED (3) ---
    { tag: 'AST-2026-030', serial: 'SN-DEMO-030', model: 'ThinkPad T480 (Legacy)', category: 'Laptop', brand: 'Lenovo', vendor: 'CV Komputer Jaya', location: 'Warehouse', status: AssetStatus.RETIRED, condition: AssetCondition.POOR, price: 16500000, purchaseDaysAgo: 1850, warrantyOffsetDays: -730, notes: 'Habis masa depresiasi 5 tahun' },
    { tag: 'AST-2026-031', serial: 'SN-DEMO-031', model: 'OptiPlex 3060 Micro', category: 'Desktop PC', brand: 'Dell', vendor: 'PT Teknologi Maju', location: 'Warehouse', status: AssetStatus.RETIRED, condition: AssetCondition.POOR, price: 9800000, purchaseDaysAgo: 1650, warrantyOffsetDays: -550, notes: 'Dimensi dan hardware usang, digantikan seri 7010' },
    { tag: 'AST-2026-032', serial: 'SN-DEMO-032', model: 'Catalyst 2960-S Legacy', category: 'Network Device', brand: 'Cisco', vendor: 'Global IT Solutions', location: 'Warehouse', status: AssetStatus.RETIRED, condition: AssetCondition.DAMAGED, price: 21000000, purchaseDaysAgo: 2100, warrantyOffsetDays: null, notes: 'End-of-support Cisco IOS' },

    // --- SOFT-DELETED SAMPLE (1) ---
    { tag: 'AST-2026-033', serial: 'SN-DEMO-033', model: 'Logitech H390 USB Headset (Duplicate Draft)', category: 'Peripheral', brand: 'Logitech', vendor: 'Digital Store', location: 'Warehouse', status: AssetStatus.AVAILABLE, condition: AssetCondition.NEW, price: 550000, purchaseDaysAgo: 30, warrantyOffsetDays: null, notes: 'Soft-deleted sample untuk verifikasi filter deletedAt=null', deletedDaysAgo: 12 },
  ];

  const assetMap: Record<string, { id: string; status: AssetStatus; locationId: string; assignedToId: string | null }> = {};

  for (const spec of assetSpecs) {
    const assignedToId = spec.status === AssetStatus.ASSIGNED && spec.assignedEmpCode ? empMap[spec.assignedEmpCode].employeeId : null;
    const warrantyExpiry = spec.warrantyOffsetDays === null ? null : daysFromToday(spec.warrantyOffsetDays, now);
    const created = await prisma.asset.create({
      data: {
        assetTag: spec.tag,
        serialNumber: spec.serial,
        model: spec.model,
        categoryId: catMap[spec.category],
        brandId: brandMap[spec.brand],
        vendorId: vendorMap[spec.vendor],
        locationId: locMap[spec.location],
        status: spec.status,
        condition: spec.condition,
        purchaseDate: daysAgo(spec.purchaseDaysAgo, now),
        purchasePrice: spec.price,
        warrantyExpiry,
        specifications: spec.specs ?? undefined,
        notes: spec.notes,
        createdBy: adminUser.id,
        assignedToId,
        deletedAt: spec.deletedDaysAgo ? daysAgo(spec.deletedDaysAgo, now) : null,
      },
    });
    assetMap[spec.tag] = {
      id: created.id,
      status: created.status,
      locationId: created.locationId,
      assignedToId: created.assignedToId,
    };

    await prisma.assetHistory.create({
      data: {
        assetId: created.id,
        actionType: HistoryActionType.CREATED,
        description: `Aset ${spec.tag} (${spec.model}) didaftarkan ke inventaris`,
        changedBy: adminUser.id,
        createdAt: daysAgo(spec.purchaseDaysAgo - 1 > 0 ? spec.purchaseDaysAgo - 1 : 5, now),
      },
    });
  }

  // 6. Active Assignments (tepat 1 per asset ASSIGNED) + Closed Assignment History
  for (const spec of assetSpecs) {
    if (spec.status === AssetStatus.ASSIGNED && spec.assignedEmpCode) {
      const asset = assetMap[spec.tag];
      const emp = empMap[spec.assignedEmpCode];
      const assignedDate = daysAgo(45, now);

      await prisma.assetAssignment.create({
        data: {
          assetId: asset.id,
          employeeId: emp.employeeId,
          assignedDate,
          assignedBy: itStaffUser.id,
          notes: `Penyerahan resmi perangkat kerja kepada ${emp.fullName}`,
        },
      });

      await prisma.assetHistory.create({
        data: {
          assetId: asset.id,
          actionType: HistoryActionType.ASSIGNED,
          description: `Aset di-assign ke ${emp.fullName} (${spec.assignedEmpCode})`,
          changedBy: itStaffUser.id,
          metadata: { from: 'AVAILABLE', to: 'ASSIGNED', employeeCode: spec.assignedEmpCode },
          createdAt: assignedDate,
        },
      });
    }
  }

  // Riwayat assignment tertutup (returnedDate != null)
  const closedAssignmentSpecs = [
    { tag: 'AST-2026-002', empCode: 'EMP-006', assignedDaysAgo: 320, returnedDaysAgo: 65, notes: 'Dipinjam sementara untuk proyek audit operasional', returnNotes: 'Dikembalikan dalam kondisi baik' },
    { tag: 'AST-2026-003', empCode: 'EMP-009', assignedDaysAgo: 500, returnedDaysAgo: 90, notes: 'Unit kerja tim finance sebelum upgrade desktop', returnNotes: 'Reset OS selesai dan kembali ke gudang IT' },
    { tag: 'AST-2026-004', empCode: 'EMP-003', assignedDaysAgo: 180, returnedDaysAgo: 40, notes: 'Monitor pendamping meja desain', returnNotes: 'Dipindahkan ke ruang rapat Floor 1' },
    { tag: 'AST-2026-012', empCode: 'EMP-004', assignedDaysAgo: 280, returnedDaysAgo: 70, notes: 'Pemegang awal sebelum transfer custody ke DevOps', returnNotes: '[Transfer] Re-alokasi kebutuhan environment container' },
    { tag: 'AST-2026-013', empCode: 'EMP-008', assignedDaysAgo: 100, returnedDaysAgo: 60, notes: 'Pemegang awal sebelum transfer ke UI/UX Design', returnNotes: '[Transfer] Kebutuhan rendering Figma & prototyping' },
    { tag: 'AST-2026-014', empCode: 'EMP-005', assignedDaysAgo: 400, returnedDaysAgo: 80, notes: 'Desktop operasional cabang sebelum relokasi Finance', returnNotes: '[Transfer] Relokasi & serah terima ke Senior Accountant' },
    { tag: 'AST-2026-015', empCode: 'EMP-007', assignedDaysAgo: 190, returnedDaysAgo: 55, notes: 'Laptop HR sebelum ditransfer ke Marketing Bandung', returnNotes: '[Transfer] Penugasan tim cabang Bandung' },
    { tag: 'AST-2026-021', empCode: 'EMP-002', assignedDaysAgo: 250, returnedDaysAgo: 10, notes: 'Unit utama engineering sebelum masuk maintenance baterai', returnNotes: '[Detach-at-Start] Masuk maintenance karena overheating' },
  ];

  for (const item of closedAssignmentSpecs) {
    const asset = assetMap[item.tag];
    const emp = empMap[item.empCode];
    const assignedAt = daysAgo(item.assignedDaysAgo, now);
    const returnedAt = daysAgo(item.returnedDaysAgo, now);

    await prisma.assetAssignment.create({
      data: {
        assetId: asset.id,
        employeeId: emp.employeeId,
        assignedDate: assignedAt,
        returnedDate: returnedAt,
        assignedBy: itStaffUser.id,
        notes: `${item.notes} | ${item.returnNotes}`,
      },
    });

    await prisma.assetHistory.create({
      data: {
        assetId: asset.id,
        actionType: HistoryActionType.UNASSIGNED,
        description: `Pengembalian / pelepasan aset dari ${emp.fullName}: ${item.returnNotes}`,
        changedBy: itStaffUser.id,
        createdAt: returnedAt,
      },
    });
  }

  // 7. Transfers (>= 5 -> 6 transfers covering location-only, custody-only, and both)
  const transferSpecs = [
    {
      tag: 'AST-2026-004',
      fromEmp: null,
      toEmp: null,
      fromLoc: 'Warehouse',
      toLoc: 'Head Office - Floor 1',
      daysAgo: 40,
      reason: 'Relokasi monitor ke ruang kerja Floor 1',
    },
    {
      tag: 'AST-2026-005',
      fromEmp: null,
      toEmp: null,
      fromLoc: 'Branch Office Bandung',
      toLoc: 'Head Office - Floor 3',
      daysAgo: 28,
      reason: 'Relokasi switch core ke rack server Floor 3',
    },
    {
      tag: 'AST-2026-012',
      fromEmp: 'EMP-004',
      toEmp: 'EMP-002',
      fromLoc: 'Head Office - Floor 2',
      toLoc: 'Head Office - Floor 2',
      daysAgo: 70,
      reason: 'Pemindahan custody laptop RAM 32GB ke tim DevOps',
    },
    {
      tag: 'AST-2026-013',
      fromEmp: 'EMP-008',
      toEmp: 'EMP-003',
      fromLoc: 'Head Office - Floor 1',
      toLoc: 'Head Office - Floor 1',
      daysAgo: 60,
      reason: 'Pemindahan custody MacBook Pro 16 ke UI/UX Designer',
    },
    {
      tag: 'AST-2026-014',
      fromEmp: 'EMP-005',
      toEmp: 'EMP-004',
      fromLoc: 'Head Office - Floor 2',
      toLoc: 'Head Office - Floor 1',
      daysAgo: 80,
      reason: 'Transfer custody dan relokasi workstation ke divisi Finance Floor 1',
    },
    {
      tag: 'AST-2026-015',
      fromEmp: 'EMP-007',
      toEmp: 'EMP-005',
      fromLoc: 'Head Office - Floor 1',
      toLoc: 'Branch Office Bandung',
      daysAgo: 55,
      reason: 'Relokasi unit ke Branch Office Bandung dan serah terima ke tim Marketing',
    },
  ];

  for (const tr of transferSpecs) {
    const asset = assetMap[tr.tag];
    const tDate = daysAgo(tr.daysAgo, now);
    await prisma.assetTransfer.create({
      data: {
        assetId: asset.id,
        fromEmployeeId: tr.fromEmp ? empMap[tr.fromEmp].employeeId : null,
        toEmployeeId: tr.toEmp ? empMap[tr.toEmp].employeeId : null,
        fromLocationId: locMap[tr.fromLoc],
        toLocationId: locMap[tr.toLoc],
        transferDate: tDate,
        reason: tr.reason,
        transferredBy: itStaffUser.id,
      },
    });

    await prisma.assetHistory.create({
      data: {
        assetId: asset.id,
        actionType: HistoryActionType.TRANSFERRED,
        description: `Transfer aset: ${tr.reason}`,
        changedBy: itStaffUser.id,
        metadata: {
          fromLocation: tr.fromLoc,
          toLocation: tr.toLoc,
          fromEmployee: tr.fromEmp,
          toEmployee: tr.toEmp,
        },
        createdAt: tDate,
      },
    });
  }

  // 8. Maintenance Records (>= 8 -> 10 total: 4 IN_PROGRESS strictly matching UNDER_MAINTENANCE + 4 COMPLETED + 2 CANCELLED)
  const maintenanceSpecs = [
    // IN_PROGRESS (tepat 1 per UNDER_MAINTENANCE)
    { tag: 'AST-2026-021', status: MaintenanceStatus.IN_PROGRESS, daysAgoStart: 10, problem: 'Laptop overheat di atas 95C dan battery health di bawah 55%', technician: 'Raka Pratama (Internal IT)', vendor: 'Global IT Solutions', cost: 1850000 },
    { tag: 'AST-2026-022', status: MaintenanceStatus.IN_PROGRESS, daysAgoStart: 7, problem: 'Paper jam berulang pada fuser assembly dan roller pickup aus', technician: null, vendor: 'Mitra Hardware', cost: 1250000 },
    { tag: 'AST-2026-023', status: MaintenanceStatus.IN_PROGRESS, daysAgoStart: 4, problem: 'Peringatan predictive failure pada drive bay 3 RAID10', technician: 'Dina Kartika (IT Support)', vendor: 'Global IT Solutions', cost: 4200000 },
    { tag: 'AST-2026-024', status: MaintenanceStatus.IN_PROGRESS, daysAgoStart: 2, problem: 'PoE negotiation drop intermiten pada uplink lantai 2 Bandung', technician: 'Teknisi Jaringan Vendor', vendor: 'PT Teknologi Maju', cost: 750000 },

    // COMPLETED (4)
    { tag: 'AST-2026-001', status: MaintenanceStatus.COMPLETED, daysAgoStart: 50, daysAgoComplete: 47, problem: 'Inspeksi awal dan pembaruan BIOS keamanan sebelum distribusi', actionTaken: 'Update BIOS 1.24 dan verifikasi diagnostik hardware lolos 100%', technician: 'Raka Pratama (Internal IT)', vendor: null, cost: 0 },
    { tag: 'AST-2026-006', status: MaintenanceStatus.COMPLETED, daysAgoStart: 140, daysAgoComplete: 136, problem: 'Preventive maintenance server & penggantian modul kipas redundant #2', actionTaken: 'Pembersihan debu chassis, update iDRAC firmware, ganti fan module OEM', technician: null, vendor: 'Global IT Solutions', cost: 3450000 },
    { tag: 'AST-2026-010', status: MaintenanceStatus.COMPLETED, daysAgoStart: 100, daysAgoComplete: 96, problem: 'Kalibrasi port MagSafe dan penggantian adapter charger rusak', actionTaken: 'Klaim garansi charger resmi Apple 96W USB-C selesai', technician: 'Apple Authorized Service', vendor: 'Global IT Solutions', cost: 0 },
    { tag: 'AST-2026-025', status: MaintenanceStatus.COMPLETED, daysAgoStart: 220, daysAgoComplete: 215, problem: 'Keyboard beberapa tombol tidak responsif', actionTaken: 'Penggantian modul topcase keyboard', technician: null, vendor: 'CV Komputer Jaya', cost: 950000 },

    // CANCELLED (2)
    { tag: 'AST-2026-007', status: MaintenanceStatus.CANCELLED, daysAgoStart: 115, daysAgoComplete: 114, problem: 'Laporan awal hasil cetak bergaris horizontal', actionTaken: 'Dibatalkan — ternyata hanya perlu head cleaning otomatis dari menu printer', technician: 'Dina Kartika (IT Support)', vendor: null, cost: 0 },
    { tag: 'AST-2026-008', status: MaintenanceStatus.CANCELLED, daysAgoStart: 20, daysAgoComplete: 19, problem: 'Webcam tidak terdeteksi di port dock', actionTaken: 'Dibatalkan — kabel USB-C dock longgar, unit webcam berfungsi normal', technician: 'Raka Pratama (Internal IT)', vendor: null, cost: 0 },
  ];

  for (const m of maintenanceSpecs) {
    const asset = assetMap[m.tag];
    const startedAt = daysAgo(m.daysAgoStart, now);
    const completedAt = m.daysAgoComplete ? daysAgo(m.daysAgoComplete, now) : null;

    await prisma.maintenanceRecord.create({
      data: {
        assetId: asset.id,
        maintenanceDate: startedAt,
        problemDesc: m.problem,
        actionTaken: m.actionTaken ?? null,
        technician: m.technician ?? null,
        vendorId: m.vendor ? vendorMap[m.vendor] : null,
        cost: m.cost,
        status: m.status,
        completionDate: completedAt,
        createdBy: itStaffUser.id,
      },
    });

    await prisma.assetHistory.create({
      data: {
        assetId: asset.id,
        actionType: HistoryActionType.MAINTENANCE_STARTED,
        description: `Maintenance dimulai: ${m.problem}`,
        changedBy: itStaffUser.id,
        createdAt: startedAt,
      },
    });

    if (m.status === MaintenanceStatus.COMPLETED && completedAt) {
      await prisma.assetHistory.create({
        data: {
          assetId: asset.id,
          actionType: HistoryActionType.MAINTENANCE_COMPLETED,
          description: `Maintenance selesai: ${m.actionTaken || 'Perbaikan tuntas'}`,
          changedBy: itStaffUser.id,
          createdAt: completedAt,
        },
      });
    } else if (m.status === MaintenanceStatus.CANCELLED && completedAt) {
      await prisma.assetHistory.create({
        data: {
          assetId: asset.id,
          actionType: HistoryActionType.STATUS_CHANGED,
          description: `Maintenance dibatalkan: ${m.actionTaken || 'Tidak diperlukan perbaikan hardware'}`,
          changedBy: itStaffUser.id,
          createdAt: completedAt,
        },
      });
    }
  }

  // Lifecycle histories tambahan untuk DAMAGED / LOST / RETIRED / RESTORED
  const lifecycleHistorySpecs = [
    { tag: 'AST-2026-025', action: HistoryActionType.STATUS_CHANGED, desc: 'Aset ditandai DAMAGED: Layar retak akibat benturan', actor: itStaffUser.id, daysAgo: 35 },
    { tag: 'AST-2026-026', action: HistoryActionType.STATUS_CHANGED, desc: 'Aset ditandai DAMAGED: Printhead rusak berat', actor: itStaffUser.id, daysAgo: 25 },
    { tag: 'AST-2026-027', action: HistoryActionType.STATUS_CHANGED, desc: 'Aset ditandai DAMAGED: Port USB-C power board korslet', actor: itStaffUser.id, daysAgo: 15 },
    { tag: 'AST-2026-028', action: HistoryActionType.STATUS_CHANGED, desc: 'Aset ditandai LOST: Hilang saat perjalanan dinas luar kota', actor: itStaffUser.id, daysAgo: 18 },
    { tag: 'AST-2026-029', action: HistoryActionType.STATUS_CHANGED, desc: 'Aset ditandai LOST: Tidak ditemukan saat stok opname Q3', actor: itStaffUser.id, daysAgo: 9 },
    { tag: 'AST-2026-009', action: HistoryActionType.RESTORED, desc: 'Aset dipulihkan ke AVAILABLE setelah kalibrasi display lulus uji', actor: itStaffUser.id, daysAgo: 22 },
    { tag: 'AST-2026-030', action: HistoryActionType.RETIRED, desc: 'Aset dipensiunkan (RETIRED): Habis masa depresiasi 5 tahun', actor: adminUser.id, daysAgo: 60 },
    { tag: 'AST-2026-031', action: HistoryActionType.RETIRED, desc: 'Aset dipensiunkan (RETIRED): Hardware usang diganti unit baru', actor: adminUser.id, daysAgo: 45 },
    { tag: 'AST-2026-032', action: HistoryActionType.RETIRED, desc: 'Aset dipensiunkan (RETIRED): End-of-support perangkat jaringan', actor: adminUser.id, daysAgo: 30 },
  ];

  for (const lh of lifecycleHistorySpecs) {
    await prisma.assetHistory.create({
      data: {
        assetId: assetMap[lh.tag].id,
        actionType: lh.action,
        description: lh.desc,
        changedBy: lh.actor,
        createdAt: daysAgo(lh.daysAgo, now),
      },
    });
  }

  // 9. Audit Logs representatif (strictly tanpa data sensitif)
  const auditEntries = [
    { actorId: adminUser.id, action: AUDIT_ACTIONS.LOGIN, resourceType: AUDIT_RESOURCE_TYPES.AUTH, resourceId: adminUser.id, newValues: { email: 'admin@company.com', role: 'ADMIN' }, daysAgo: 1 },
    { actorId: itStaffUser.id, action: AUDIT_ACTIONS.LOGIN, resourceType: AUDIT_RESOURCE_TYPES.AUTH, resourceId: itStaffUser.id, newValues: { email: 'itstaff@company.com', role: 'IT_STAFF' }, daysAgo: 1 },
    { actorId: itSupportUser.id, action: AUDIT_ACTIONS.LOGIN, resourceType: AUDIT_RESOURCE_TYPES.AUTH, resourceId: itSupportUser.id, newValues: { email: 'itstaff2@company.com', role: 'IT_STAFF' }, daysAgo: 3 },
    { actorId: adminUser.id, action: AUDIT_ACTIONS.CREATE, resourceType: AUDIT_RESOURCE_TYPES.ASSET, resourceId: assetMap['AST-2026-001'].id, newValues: { assetTag: 'AST-2026-001', model: 'ThinkPad X1 Carbon Gen 11', status: 'AVAILABLE' }, daysAgo: 89 },
    { actorId: adminUser.id, action: AUDIT_ACTIONS.CREATE, resourceType: AUDIT_RESOURCE_TYPES.ASSET, resourceId: assetMap['AST-2026-010'].id, newValues: { assetTag: 'AST-2026-010', model: 'MacBook Pro 14 M3 Pro', status: 'AVAILABLE' }, daysAgo: 149 },
    { actorId: itStaffUser.id, action: AUDIT_ACTIONS.UPDATE, resourceType: AUDIT_RESOURCE_TYPES.ASSET, resourceId: assetMap['AST-2026-001'].id, oldValues: { notes: 'Unit baru tiba di gudang' }, newValues: { notes: 'Siap dialokasikan untuk engineering' }, daysAgo: 40 },
    { actorId: itStaffUser.id, action: AUDIT_ACTIONS.ASSIGN, resourceType: AUDIT_RESOURCE_TYPES.ASSET, resourceId: assetMap['AST-2026-010'].id, oldValues: { status: 'AVAILABLE', assignedToId: null }, newValues: { status: 'ASSIGNED', assignedToId: empMap['EMP-001'].employeeId }, daysAgo: 45 },
    { actorId: itStaffUser.id, action: AUDIT_ACTIONS.RETURN, resourceType: AUDIT_RESOURCE_TYPES.ASSET, resourceId: assetMap['AST-2026-002'].id, oldValues: { status: 'ASSIGNED', assignedToId: empMap['EMP-006'].employeeId }, newValues: { status: 'AVAILABLE', assignedToId: null }, daysAgo: 65 },
    { actorId: itStaffUser.id, action: AUDIT_ACTIONS.TRANSFER, resourceType: AUDIT_RESOURCE_TYPES.ASSET, resourceId: assetMap['AST-2026-012'].id, oldValues: { assignedToId: empMap['EMP-004'].employeeId }, newValues: { assignedToId: empMap['EMP-002'].employeeId, reason: 'Pemindahan custody laptop RAM 32GB ke tim DevOps' }, daysAgo: 70 },
    { actorId: itStaffUser.id, action: AUDIT_ACTIONS.TRANSFER, resourceType: AUDIT_RESOURCE_TYPES.ASSET, resourceId: assetMap['AST-2026-014'].id, oldValues: { assignedToId: empMap['EMP-005'].employeeId, locationId: locMap['Head Office - Floor 2'] }, newValues: { assignedToId: empMap['EMP-004'].employeeId, locationId: locMap['Head Office - Floor 1'] }, daysAgo: 80 },
    { actorId: itStaffUser.id, action: AUDIT_ACTIONS.MAINTENANCE_START, resourceType: AUDIT_RESOURCE_TYPES.MAINTENANCE_RECORD, resourceId: assetMap['AST-2026-021'].id, oldValues: { status: 'ASSIGNED' }, newValues: { status: 'UNDER_MAINTENANCE', problem: 'Overheat & battery health rendah' }, daysAgo: 10 },
    { actorId: itStaffUser.id, action: AUDIT_ACTIONS.MAINTENANCE_COMPLETE, resourceType: AUDIT_RESOURCE_TYPES.MAINTENANCE_RECORD, resourceId: assetMap['AST-2026-006'].id, oldValues: { status: 'UNDER_MAINTENANCE' }, newValues: { status: 'AVAILABLE', actionTaken: 'Ganti fan module OEM' }, daysAgo: 136 },
    { actorId: itStaffUser.id, action: AUDIT_ACTIONS.MAINTENANCE_CANCEL, resourceType: AUDIT_RESOURCE_TYPES.MAINTENANCE_RECORD, resourceId: assetMap['AST-2026-008'].id, oldValues: { status: 'UNDER_MAINTENANCE' }, newValues: { status: 'AVAILABLE', reason: 'Kabel USB-C dock longgar' }, daysAgo: 19 },
    { actorId: itStaffUser.id, action: AUDIT_ACTIONS.MARK_DAMAGED, resourceType: AUDIT_RESOURCE_TYPES.ASSET, resourceId: assetMap['AST-2026-025'].id, oldValues: { status: 'AVAILABLE' }, newValues: { status: 'DAMAGED', reason: 'Layar retak akibat benturan' }, daysAgo: 35 },
    { actorId: itStaffUser.id, action: AUDIT_ACTIONS.MARK_LOST, resourceType: AUDIT_RESOURCE_TYPES.ASSET, resourceId: assetMap['AST-2026-028'].id, oldValues: { status: 'ASSIGNED' }, newValues: { status: 'LOST', reason: 'Hilang saat perjalanan dinas luar kota' }, daysAgo: 18 },
    { actorId: itStaffUser.id, action: AUDIT_ACTIONS.RESTORE, resourceType: AUDIT_RESOURCE_TYPES.ASSET, resourceId: assetMap['AST-2026-009'].id, oldValues: { status: 'DAMAGED' }, newValues: { status: 'AVAILABLE', reason: 'Kalibrasi display lulus uji' }, daysAgo: 22 },
    { actorId: adminUser.id, action: AUDIT_ACTIONS.RETIRE, resourceType: AUDIT_RESOURCE_TYPES.ASSET, resourceId: assetMap['AST-2026-030'].id, oldValues: { status: 'AVAILABLE' }, newValues: { status: 'RETIRED', reason: 'Habis masa depresiasi 5 tahun' }, daysAgo: 60 },
    { actorId: adminUser.id, action: AUDIT_ACTIONS.EXPORT_REPORT, resourceType: AUDIT_RESOURCE_TYPES.REPORT, resourceId: null, newValues: { format: 'xlsx', rowCount: 32 }, daysAgo: 2 },
    { actorId: adminUser.id, action: AUDIT_ACTIONS.DELETE, resourceType: AUDIT_RESOURCE_TYPES.ASSET, resourceId: assetMap['AST-2026-033'].id, oldValues: { assetTag: 'AST-2026-033', deletedAt: null }, newValues: { softDeleted: true }, daysAgo: 12 },
  ];

  for (const entry of auditEntries) {
    await prisma.auditLog.create({
      data: {
        userId: entry.actorId,
        action: entry.action,
        resourceType: entry.resourceType,
        resourceId: entry.resourceId,
        oldValues: entry.oldValues !== undefined ? (sanitizeAuditPayload(entry.oldValues) as Prisma.InputJsonValue) : undefined,
        newValues: entry.newValues !== undefined ? (sanitizeAuditPayload(entry.newValues) as Prisma.InputJsonValue) : undefined,
        ipAddress: '127.0.0.1',
        userAgent: 'SeedDemo/1.0',
        createdAt: daysAgo(entry.daysAgo, now),
      },
    });
  }

  // Ringkasan verifikasi warranty & status hasil seed
  const activeAssets = await prisma.asset.findMany({
    where: { deletedAt: null },
    select: { status: true, warrantyExpiry: true },
  });

  const statusCounts: Record<string, number> = {};
  const warrantyCounts: Record<string, number> = {};
  for (const a of activeAssets) {
    statusCounts[a.status] = (statusCounts[a.status] || 0) + 1;
    const w = deriveWarrantyStatus(a.warrantyExpiry, now);
    warrantyCounts[w] = (warrantyCounts[w] || 0) + 1;
  }

  console.log('\n✅ Dataset demo berhasil dibuat:');
  console.log(
    JSON.stringify(
      {
        employees: employeeSpecs.length,
        activeAssets: activeAssets.length,
        softDeletedAssets: assetSpecs.length - activeAssets.length,
        assetsByStatus: statusCounts,
        assetsByWarrantyStatus: warrantyCounts,
        transfers: transferSpecs.length,
        maintenanceRecords: maintenanceSpecs.length,
        auditLogs: auditEntries.length,
      },
      null,
      2
    )
  );
  console.log('\n🔑 Akun Demo (Development Only):');
  console.log('   ADMIN   : admin@company.com / Admin123!');
  console.log('   IT_STAFF: itstaff@company.com / Itstaff123!');
  console.log('   EMPLOYEE: karyawan@company.com / Karyawan123!');
}

main()
  .catch((err) => {
    console.error('❌ Error saat menjalankan seed demo:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
