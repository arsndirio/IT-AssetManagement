import prisma from '../prisma/client';
import * as bcrypt from 'bcrypt';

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
  if (existingUser) throw new Error('Email already exists');

  const existingEmp = await prisma.employee.findUnique({ where: { employeeCode: data.employeeCode } });
  if (existingEmp) throw new Error('Employee Code / NIK already exists');

  const employeeRole = await prisma.role.findUnique({ where: { name: 'EMPLOYEE' } });
  if (!employeeRole) throw new Error('EMPLOYEE role not found in database');

  const hashedPassword = await bcrypt.hash('Employee123!', 10);

  // Use transaction to create both User and Employee
  return prisma.$transaction(async (tx) => {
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
};

export const updateEmployee = async (id: string, data: any) => {
  const employee = await prisma.employee.findUnique({ 
    where: { id },
    include: { user: { select: safeEmployeeUserSelect } }
  });
  
  if (!employee) throw new Error('Employee not found');

  // Check unique constraints for update
  if (data.email && data.email !== employee.user.email) {
    const existingUser = await prisma.user.findUnique({ where: { email: data.email } });
    if (existingUser) throw new Error('Email already exists');
  }

  if (data.employeeCode && data.employeeCode !== employee.employeeCode) {
    const existingEmp = await prisma.employee.findUnique({ where: { employeeCode: data.employeeCode } });
    if (existingEmp) throw new Error('Employee Code / NIK already exists');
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
  const employee = await prisma.employee.findUnique({ where: { id } });
  if (!employee) throw new Error('Employee not found');

  // Delete User, cascading will delete Employee
  return prisma.user.update({
    where: { id: employee.userId },
    data: { isActive: false }, // Soft disable for now or we could hard delete
    select: { id: true, isActive: true },
  });
  // Note: if we want to actually hard delete we use:
  // return prisma.user.delete({ where: { id: employee.userId } });
};
