import prisma from '../prisma/client';
import * as bcrypt from 'bcrypt';
import { randomInt } from 'node:crypto';
import { AppError } from '../utils/app-error';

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

export const createEmployee = async (data: any) => {
  // Check unique constraints
  const existingUser = await prisma.user.findUnique({ where: { email: data.email } });
  if (existingUser) throw new AppError(409, 'CONFLICT', 'Email already exists');

  const existingEmp = await prisma.employee.findUnique({ where: { employeeCode: data.employeeCode } });
  if (existingEmp) throw new AppError(409, 'CONFLICT', 'Employee Code / NIK already exists');

  const employeeRole = await prisma.role.findUnique({ where: { name: 'EMPLOYEE' } });
  if (!employeeRole) throw new AppError(500, 'INTERNAL_ERROR', 'EMPLOYEE role not found in database');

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

    return tx.employee.create({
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
  });

  return {
    ...employee,
    generatedPassword,
  };
};

export const updateEmployee = async (id: string, data: any) => {
  const employee = await prisma.employee.findUnique({ 
    where: { id },
    include: { user: { select: safeEmployeeUserSelect } }
  });
  
  if (!employee) throw new AppError(404, 'NOT_FOUND', 'Employee not found');

  // Check unique constraints for update
  if (data.email && data.email !== employee.user.email) {
    const existingUser = await prisma.user.findUnique({ where: { email: data.email } });
    if (existingUser) throw new AppError(409, 'CONFLICT', 'Email already exists');
  }

  if (data.employeeCode && data.employeeCode !== employee.employeeCode) {
    const existingEmp = await prisma.employee.findUnique({ where: { employeeCode: data.employeeCode } });
    if (existingEmp) throw new AppError(409, 'CONFLICT', 'Employee Code / NIK already exists');
  }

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

    return tx.employee.update({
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
  });
};

export const deleteEmployee = async (id: string) => {
  return prisma.$transaction(async (tx) => {
    const employee = await tx.employee.findUnique({ where: { id } });
    if (!employee) throw new AppError(404, 'NOT_FOUND', 'Employee not found');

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

    return tx.user.update({
      where: { id: employee.userId },
      data: { isActive: false },
      select: { id: true, isActive: true },
    });
  });
};
