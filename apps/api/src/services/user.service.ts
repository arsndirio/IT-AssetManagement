import prisma from '../prisma/client';
import { hashPassword } from '../utils/password';
import { AppError } from '../utils/app-error';
import { AUDIT_ACTIONS, AUDIT_RESOURCE_TYPES } from '../domain/audit-actions';
import { AuditContext, diffChanges, recordAudit } from './audit.service';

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

export const createUser = async (data: any, auditCtx?: AuditContext) => {
  const hashedPassword = await hashPassword(data.password);
  return prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: { ...data, password: hashedPassword },
      select: safeUserSelect,
    });

    await recordAudit(tx, {
      actorId: auditCtx?.actorId,
      action: AUDIT_ACTIONS.CREATE,
      resourceType: AUDIT_RESOURCE_TYPES.USER,
      resourceId: created.id,
      newValues: created,
      ip: auditCtx?.ip,
      userAgent: auditCtx?.userAgent,
    });

    return created;
  });
};

export const updateUser = (id: string, data: any, auditCtx?: AuditContext) =>
  prisma.$transaction(async (tx) => {
    const before = await tx.user.findUnique({ where: { id }, select: safeUserSelect });
    if (!before) throw new AppError(404, 'NOT_FOUND', 'Pengguna tidak ditemukan');

    const after = await tx.user.update({
      where: { id },
      data,
      select: safeUserSelect,
    });

    const { oldValues, newValues } = diffChanges(before, after);
    await recordAudit(tx, {
      actorId: auditCtx?.actorId,
      action: AUDIT_ACTIONS.UPDATE,
      resourceType: AUDIT_RESOURCE_TYPES.USER,
      resourceId: id,
      oldValues,
      newValues,
      ip: auditCtx?.ip,
      userAgent: auditCtx?.userAgent,
    });

    return after;
  });

export const deleteUser = (id: string, auditCtx?: AuditContext) =>
  prisma.$transaction(async (tx) => {
    const before = await tx.user.findUnique({ where: { id }, select: safeUserSelect });
    if (!before) throw new AppError(404, 'NOT_FOUND', 'Pengguna tidak ditemukan');

    const deleted = await tx.user.delete({
      where: { id },
      select: { id: true },
    });

    await recordAudit(tx, {
      actorId: auditCtx?.actorId,
      action: AUDIT_ACTIONS.DELETE,
      resourceType: AUDIT_RESOURCE_TYPES.USER,
      resourceId: id,
      oldValues: before,
      ip: auditCtx?.ip,
      userAgent: auditCtx?.userAgent,
    });

    return deleted;
  });

export const resetPassword = async (id: string, password: string, auditCtx?: AuditContext) => {
  const hashedPassword = await hashPassword(password);
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({
      where: { id },
      select: { id: true, email: true, fullName: true },
    });
    if (!user) throw new AppError(404, 'NOT_FOUND', 'Pengguna tidak ditemukan');

    const updated = await tx.user.update({
      where: { id },
      data: { password: hashedPassword },
      select: { id: true },
    });

    await recordAudit(tx, {
      actorId: auditCtx?.actorId,
      action: AUDIT_ACTIONS.RESET_PASSWORD,
      resourceType: AUDIT_RESOURCE_TYPES.USER,
      resourceId: id,
      newValues: { email: user.email, fullName: user.fullName, reset: true },
      ip: auditCtx?.ip,
      userAgent: auditCtx?.userAgent,
    });

    return updated;
  });
};

export const getRoles = () => prisma.role.findMany({
  orderBy: { name: 'asc' }
});
