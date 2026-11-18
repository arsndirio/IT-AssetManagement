import prisma from '../prisma/client';
import { hashPassword } from '../utils/password';

const safeUserSelect = {
  id: true,
  email: true,
  fullName: true,
  roleId: true,
  role: true,
  isActive: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

export const getUsers = () => prisma.user.findMany({ 
  select: safeUserSelect,
  orderBy: { createdAt: 'desc' }
});

export const createUser = async (data: any) => {
  const hashedPassword = await hashPassword(data.password);
  return prisma.user.create({ 
    data: { ...data, password: hashedPassword },
    select: safeUserSelect,
  });
};

export const updateUser = (id: string, data: any) => prisma.user.update({ 
  where: { id }, 
  data,
  select: safeUserSelect,
});

export const deleteUser = (id: string) => prisma.user.delete({
  where: { id },
  select: { id: true },
});

export const resetPassword = async (id: string, password: string) => {
  const hashedPassword = await hashPassword(password);
  return prisma.user.update({
    where: { id },
    data: { password: hashedPassword },
    select: { id: true },
  });
};

export const getRoles = () => prisma.role.findMany({
  orderBy: { name: 'asc' }
});
