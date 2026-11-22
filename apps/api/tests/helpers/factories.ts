import { AssetCondition, AssetStatus, MaintenanceStatus } from '@prisma/client';
import prisma from '../../src/prisma/client';
import { hashPassword } from '../../src/utils/password';

let seqCounter = 0;
const nextSeq = () => ++seqCounter;

export const resetFactorySequence = () => {
  seqCounter = 0;
};

export async function createRole(name: string, permissions: Record<string, unknown> = {}) {
  return prisma.role.upsert({
    where: { name },
    update: {},
    create: {
      name,
      description: `Test role ${name}`,
      permissions: permissions as any,
    },
  });
}

export async function ensureBaseRoles() {
  const [admin, staff, employee] = await Promise.all([
    createRole('ADMIN', { all: true }),
    createRole('IT_STAFF', { assets: true, maintenance: true, reports: true }),
    createRole('EMPLOYEE', { portal: true }),
  ]);
  return { ADMIN: admin, IT_STAFF: staff, EMPLOYEE: employee };
}

export async function createUser(input: {
  email?: string;
  password?: string;
  fullName?: string;
  roleName?: 'ADMIN' | 'IT_STAFF' | 'EMPLOYEE' | string;
  isActive?: boolean;
} = {}) {
  const seq = nextSeq();
  const roleName = input.roleName || 'ADMIN';
  const role = await createRole(roleName);
  const plainPassword = input.password || 'Password123!';
  const hashedPassword = await hashPassword(plainPassword);

  const user = await prisma.user.create({
    data: {
      email: input.email || `${roleName.toLowerCase()}-${seq}@test.local`,
      password: hashedPassword,
      fullName: input.fullName || `${roleName} User ${seq}`,
      roleId: role.id,
      isActive: input.isActive ?? true,
    },
    include: { role: true },
  });

  return { user, plainPassword };
}

export async function createDepartment(name?: string) {
  const seq = nextSeq();
  return prisma.department.create({
    data: {
      name: name || `Test Department ${seq}`,
      description: 'Test dept',
    },
  });
}

export async function createEmployee(input: {
  userId?: string;
  email?: string;
  password?: string;
  fullName?: string;
  roleName?: 'ADMIN' | 'IT_STAFF' | 'EMPLOYEE';
  isActive?: boolean;
  departmentId?: string;
  employeeCode?: string;
  position?: string;
  phone?: string;
} = {}) {
  const seq = nextSeq();
  let userId = input.userId;
  let plainPassword = input.password || 'Password123!';
  let userRecord: any;

  if (!userId) {
    const created = await createUser({
      email: input.email,
      password: plainPassword,
      fullName: input.fullName || `Employee ${seq}`,
      roleName: input.roleName || 'EMPLOYEE',
      isActive: input.isActive ?? true,
    });
    userRecord = created.user;
    userId = userRecord.id;
    plainPassword = created.plainPassword;
  } else {
    userRecord = await prisma.user.findUnique({ where: { id: userId }, include: { role: true } });
  }

  const departmentId = input.departmentId || (await createDepartment()).id;

  const employee = await prisma.employee.create({
    data: {
      userId,
      employeeCode: input.employeeCode || `EMP-TEST-${String(seq).padStart(4, '0')}`,
      departmentId,
      position: input.position || 'Engineer',
      phone: input.phone || null,
    },
    include: { user: { include: { role: true } }, department: true },
  });

  return { employee, user: userRecord, plainPassword };
}

export async function createCategory(name?: string) {
  const seq = nextSeq();
  return prisma.assetCategory.create({
    data: { name: name || `Category ${seq}` },
  });
}

export async function createBrand(name?: string) {
  const seq = nextSeq();
  return prisma.brand.create({
    data: { name: name || `Brand ${seq}` },
  });
}

export async function createLocation(name?: string) {
  const seq = nextSeq();
  return prisma.location.create({
    data: { name: name || `Location ${seq}` },
  });
}

export async function createVendor(name?: string, contactInfo?: Record<string, unknown>) {
  const seq = nextSeq();
  return prisma.vendor.create({
    data: {
      name: name || `Vendor ${seq}`,
      contactInfo: (contactInfo ?? { phone: '021-555-0001', email: `vendor${seq}@test.local` }) as any,
    },
  });
}

export async function createMasterDataBundle() {
  const [category, brand, location, vendor] = await Promise.all([
    createCategory(),
    createBrand(),
    createLocation(),
    createVendor(),
  ]);
  return { category, brand, location, vendor };
}

export async function createAsset(input: {
  assetTag?: string;
  serialNumber?: string;
  model?: string;
  categoryId?: string;
  brandId?: string;
  locationId?: string;
  vendorId?: string | null;
  condition?: AssetCondition;
  status?: AssetStatus;
  assignedToId?: string | null;
  purchaseDate?: Date | null;
  purchasePrice?: number | null;
  warrantyExpiry?: Date | null;
  notes?: string | null;
  specifications?: Record<string, unknown> | null;
  createdBy?: string;
  deletedAt?: Date | null;
} = {}) {
  const seq = nextSeq();
  const categoryId = input.categoryId || (await createCategory()).id;
  const brandId = input.brandId || (await createBrand()).id;
  const locationId = input.locationId || (await createLocation()).id;

  let createdBy = input.createdBy;
  if (!createdBy) {
    const existingAdmin = await prisma.user.findFirst({
      where: { role: { name: 'ADMIN' } },
      select: { id: true },
    });
    createdBy = existingAdmin ? existingAdmin.id : (await createUser({ roleName: 'ADMIN' })).user.id;
  }

  return prisma.asset.create({
    data: {
      assetTag: input.assetTag || `TST-${new Date().getFullYear()}-${String(seq).padStart(4, '0')}`,
      serialNumber: input.serialNumber || `SN-TEST-${String(seq).padStart(5, '0')}`,
      model: input.model || `Test Device ${seq}`,
      categoryId,
      brandId,
      locationId,
      vendorId: input.vendorId ?? null,
      condition: input.condition || AssetCondition.GOOD,
      status: input.status || AssetStatus.AVAILABLE,
      assignedToId: input.assignedToId ?? null,
      purchaseDate: input.purchaseDate ?? null,
      purchasePrice: input.purchasePrice ?? null,
      warrantyExpiry: input.warrantyExpiry ?? null,
      notes: input.notes ?? null,
      specifications: (input.specifications ?? null) as any,
      createdBy,
      deletedAt: input.deletedAt ?? null,
    },
  });
}

export async function createAssignment(input: {
  assetId: string;
  employeeId: string;
  assignedBy: string;
  assignedDate?: Date;
  returnedDate?: Date | null;
  notes?: string | null;
}) {
  return prisma.assetAssignment.create({
    data: {
      assetId: input.assetId,
      employeeId: input.employeeId,
      assignedBy: input.assignedBy,
      assignedDate: input.assignedDate || new Date(),
      returnedDate: input.returnedDate ?? null,
      notes: input.notes ?? null,
    },
  });
}

export async function createMaintenanceRecord(input: {
  assetId: string;
  createdBy: string;
  vendorId?: string | null;
  maintenanceDate?: Date;
  completionDate?: Date | null;
  problemDesc?: string;
  technician?: string;
  status?: MaintenanceStatus;
}) {
  return prisma.maintenanceRecord.create({
    data: {
      assetId: input.assetId,
      vendorId: input.vendorId ?? null,
      maintenanceDate: input.maintenanceDate || new Date(),
      completionDate: input.completionDate ?? null,
      problemDesc: input.problemDesc || 'Routine test maintenance',
      technician: input.technician || 'Test Tech',
      status: input.status || MaintenanceStatus.IN_PROGRESS,
      createdBy: input.createdBy,
    },
  });
}
