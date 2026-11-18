import prisma from '../prisma/client';
import { hashPassword } from '../utils/password';

export const getUsers = () => prisma.user.findMany({ 
  include: { role: true },
  orderBy: { createdAt: 'desc' }
});

export const createUser = async (data: any) => {
  const hashedPassword = await hashPassword(data.password);
  return prisma.user.create({ 
    data: { ...data, password: hashedPassword },
    include: { role: true }
  });
};

export const updateUser = (id: string, data: any) => prisma.user.update({ 
  where: { id }, 
  data,
  include: { role: true }
});

export const deleteUser = (id: string) => prisma.user.delete({ where: { id } });

export const resetPassword = async (id: string, password: string) => {
  const hashedPassword = await hashPassword(password);
  return prisma.user.update({ where: { id }, data: { password: hashedPassword } });
};

export const getRoles = () => prisma.role.findMany({
  orderBy: { name: 'asc' }
});
