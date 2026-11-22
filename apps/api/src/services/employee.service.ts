import prisma from '../prisma/client';
import * as bcrypt from 'bcrypt';
import { randomInt } from 'node:crypto';
import { AppError } from '../utils/app-error';
import { AUDIT_ACTIONS, AUDIT_RESOURCE_TYPES } from '../domain/audit-actions';
import { AuditContext, diffChanges, recordAudit } from './audit.service';

const safeEmployeeUserSelect = {
  id: true,
  email: true,
  fullName: true,
  roleId: true,
  isActive: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

const generateSecurePassword = (length = 14): string => {
  const upper = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const lower = 'abcdefghijklmnopqrstuvwxyz';
  const digits = '0123456789';
  const symbols = '!@#$%^&*()-_=+';
  const all = upper + lower + digits + symbols;

  const chars: string[] = [
    upper[randomInt(0, upper.length)],
    lower[randomInt(0, lower.length)],
    digits[randomInt(0, digits.length)],
    symbols[randomInt(0, symbols.length)],
  ];

  for (let i = chars.length; i < length; i++) {
    chars.push(all[randomInt(0, all.length)]);
  }

  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(0, i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join('');
};

export const getAllEmployees = async () => {
  return prisma.employee.findMany({
    include: {
      user: { select: safeEmployeeUserSelect },
      department: true,
    }
  });
};

export const createEmployee = async (data: any, auditCtx?: AuditContext) => {
  // Check unique constraints
  const existingUser = await prisma.user.findUnique({ where: { email: data.email } });
  if (existingUser) throw new AppError(409, 'CONFLICT', 'Email sudah terdaftar');

  const existingEmp = await prisma.employee.findUnique({ where: { employeeCode: data.employeeCode } });
  if (existingEmp) throw new AppError(409, 'CONFLICT', 'Kode karyawan / NIK sudah terdaftar');

  const employeeRole = await prisma.role.findUnique({ where: { name: 'EMPLOYEE' } });
  if (!employeeRole) throw new AppError(500, 'INTERNAL_ERROR', 'Role EMPLOYEE tidak ditemukan di database');

  const generatedPassword = generateSecurePassword(14);
  const hashedPassword = await bcrypt.hash(generatedPassword, 10);

  // Use transaction to create both User and Employee
  const employee = await prisma.$transaction(async (tx) => {
    const newUser = await tx.user.create({
      data: {
        email: data.email,
        password: hashedPassword,
        fullName: data.fullName,
        roleId: employeeRole.id,
        isActive: true,
      }
    });

    const createdEmployee = await tx.employee.create({
      data: {
        userId: newUser.id,
        employeeCode: data.employeeCode,
        departmentId: data.departmentId,
        position: data.position,
        phone: data.phone,
      },
      include: {
        user: { select: safeEmployeeUserSelect },
        department: true,
      }
    });

    await recordAudit(tx, {
      actorId: auditCtx?.actorId,
      action: AUDIT_ACTIONS.CREATE,
      resourceType: AUDIT_RESOURCE_TYPES.EMPLOYEE,
      resourceId: createdEmployee.id,
      newValues: { ...createdEmployee, generatedPassword },
      ip: auditCtx?.ip,
      userAgent: auditCtx?.userAgent,
    });

    return createdEmployee;
  });

  return {
    ...employee,
    generatedPassword,
  };
};

const toEmployeeAuditSnapshot = (emp: any) => ({
  id: emp.id,
  userId: emp.userId,
  email: emp.user?.email ?? null,
  fullName: emp.user?.fullName ?? null,
  employeeCode: emp.employeeCode,
  departmentId: emp.departmentId,
  position: emp.position ?? null,
  phone: emp.phone ?? null,
});

export const updateEmployee = async (id: string, data: any, auditCtx?: AuditContext) => {
  const employee = await prisma.employee.findUnique({ 
    where: { id },
    include: { user: { select: safeEmployeeUserSelect } }
  });
  
  if (!employee) throw new AppError(404, 'NOT_FOUND', 'Karyawan tidak ditemukan');

  // Check unique constraints for update
  if (data.email && data.email !== employee.user.email) {
    const existingUser = await prisma.user.findUnique({ where: { email: data.email } });
    if (existingUser) throw new AppError(409, 'CONFLICT', 'Email sudah terdaftar');
  }

  if (data.employeeCode && data.employeeCode !== employee.employeeCode) {
    const existingEmp = await prisma.employee.findUnique({ where: { employeeCode: data.employeeCode } });
    if (existingEmp) throw new AppError(409, 'CONFLICT', 'Kode karyawan / NIK sudah terdaftar');
  }

  const beforeSnapshot = toEmployeeAuditSnapshot(employee);

  return prisma.$transaction(async (tx) => {
    if (data.email || data.fullName) {
      await tx.user.update({
        where: { id: employee.userId },
        data: {
          email: data.email,
          fullName: data.fullName,
        }
      });
    }

    const updatedEmployee = await tx.employee.update({
      where: { id },
      data: {
        employeeCode: data.employeeCode,
        departmentId: data.departmentId,
        position: data.position,
        phone: data.phone,
      },
      include: {
        user: { select: safeEmployeeUserSelect },
        department: true,
      }
    });

    const { oldValues, newValues } = diffChanges(
      beforeSnapshot,
      toEmployeeAuditSnapshot(updatedEmployee)
    );
    await recordAudit(tx, {
      actorId: auditCtx?.actorId,
      action: AUDIT_ACTIONS.UPDATE,
      resourceType: AUDIT_RESOURCE_TYPES.EMPLOYEE,
      resourceId: id,
      oldValues,
      newValues,
      ip: auditCtx?.ip,
      userAgent: auditCtx?.userAgent,
    });

    return updatedEmployee;
  });
};

export const deleteEmployee = async (id: string, auditCtx?: AuditContext) => {
  return prisma.$transaction(async (tx) => {
    const employee = await tx.employee.findUnique({
      where: { id },
      include: { user: { select: { id: true, email: true, isActive: true } } },
    });
    if (!employee) throw new AppError(404, 'NOT_FOUND', 'Karyawan tidak ditemukan');

    const [activeAssignments, activeAssignedAssets] = await Promise.all([
      tx.assetAssignment.count({
        where: { employeeId: id, returnedDate: null },
      }),
      tx.asset.count({
        where: { assignedToId: id, deletedAt: null },
      }),
    ]);

    if (activeAssignments > 0 || activeAssignedAssets > 0) {
      throw new AppError(409, 'CONFLICT', 'Karyawan masih memegang aset; return terlebih dahulu');
    }

    const updatedUser = await tx.user.update({
      where: { id: employee.userId },
      data: { isActive: false },
      select: { id: true, isActive: true },
    });

    await recordAudit(tx, {
      actorId: auditCtx?.actorId,
      action: AUDIT_ACTIONS.DEACTIVATE,
      resourceType: AUDIT_RESOURCE_TYPES.EMPLOYEE,
      resourceId: id,
      oldValues: { isActive: employee.user?.isActive ?? true },
      newValues: {
        isActive: false,
        userId: employee.userId,
        employeeCode: employee.employeeCode,
        email: employee.user?.email ?? null,
      },
      ip: auditCtx?.ip,
      userAgent: auditCtx?.userAgent,
    });

    return updatedUser;
  });
};
