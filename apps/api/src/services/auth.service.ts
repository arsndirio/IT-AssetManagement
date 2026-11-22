import prisma from '../prisma/client';
import { comparePassword } from '../utils/password';
import { generateAccessToken } from '../utils/jwt';
import { AppError } from '../utils/app-error';
import logger from '../utils/logger';
import { AUDIT_ACTIONS, AUDIT_RESOURCE_TYPES } from '../domain/audit-actions';
import { AuditContext, recordAudit } from './audit.service';
import {
  createSession,
  rotateSession,
  revokeByToken,
  SessionClientMeta,
} from './refresh-session.service';

const recordAuthAuditBestEffort = (
  entry: Parameters<typeof recordAudit>[1]
): void => {
  void recordAudit(prisma, entry).catch((err: any) => {
    logger.warn('Failed to write auth audit log', {
      action: entry.action,
      error: err?.message,
    });
  });
};

export const login = async (
  email: string,
  password: string,
  meta: SessionClientMeta = {},
  auditCtx?: AuditContext
) => {
  const ip = auditCtx?.ip ?? meta.ipAddress;
  const userAgent = auditCtx?.userAgent ?? meta.userAgent;

  // 1. Cari user berdasarkan email, sertakan data role
  const user = await prisma.user.findUnique({
    where: { email },
    include: { role: true },
  });

  if (!user) {
    recordAuthAuditBestEffort({
      actorId: null,
      action: AUDIT_ACTIONS.LOGIN_FAILED,
      resourceType: AUDIT_RESOURCE_TYPES.AUTH,
      newValues: { email, reason: 'invalid_credentials' },
      ip,
      userAgent,
    });
    throw new AppError(401, 'AUTH_ERROR', 'Email atau kata sandi salah');
  }

  if (!user.isActive) {
    recordAuthAuditBestEffort({
      actorId: user.id,
      action: AUDIT_ACTIONS.LOGIN_FAILED,
      resourceType: AUDIT_RESOURCE_TYPES.AUTH,
      resourceId: user.id,
      newValues: { email, reason: 'inactive_user' },
      ip,
      userAgent,
    });
    throw new AppError(401, 'AUTH_ERROR', 'Akun Anda telah dinonaktifkan');
  }

  // 2. Cek password
  const isPasswordValid = await comparePassword(password, user.password);
  if (!isPasswordValid) {
    recordAuthAuditBestEffort({
      actorId: user.id,
      action: AUDIT_ACTIONS.LOGIN_FAILED,
      resourceType: AUDIT_RESOURCE_TYPES.AUTH,
      resourceId: user.id,
      newValues: { email, reason: 'invalid_credentials' },
      ip,
      userAgent,
    });
    throw new AppError(401, 'AUTH_ERROR', 'Email atau kata sandi salah');
  }

  // 3. Update last login
  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  // 4. Generate Access Token + Refresh Session (disimpan hashed di DB)
  const tokenPayload = {
    userId: user.id,
    email: user.email,
    roleId: user.roleId,
    roleName: user.role.name,
  };

  const accessToken = generateAccessToken(tokenPayload);
  const { rawToken: refreshToken } = await createSession({
    userId: user.id,
    userAgent,
    ipAddress: ip,
  });

  recordAuthAuditBestEffort({
    actorId: user.id,
    action: AUDIT_ACTIONS.LOGIN,
    resourceType: AUDIT_RESOURCE_TYPES.AUTH,
    resourceId: user.id,
    newValues: { email: user.email, role: user.role.name },
    ip,
    userAgent,
  });

  // 5. Return data (tanpa password)
  return {
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
    },
    accessToken,
    refreshToken,
  };
};

export const refreshAuth = async (
  rawRefreshToken: string,
  meta: SessionClientMeta = {}
) => {
  const { rawToken, user } = await rotateSession(rawRefreshToken, meta);

  const tokenPayload = {
    userId: user.id,
    email: user.email,
    roleId: user.roleId,
    roleName: user.role.name,
  };

  const accessToken = generateAccessToken(tokenPayload);

  return {
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
    },
    accessToken,
    refreshToken: rawToken,
  };
};

export const logoutAuth = async (
  rawRefreshToken?: string,
  auditCtx?: AuditContext
) => {
  let actorId = auditCtx?.actorId ?? null;
  if (rawRefreshToken) {
    const tokenUserId = await revokeByToken(rawRefreshToken);
    if (!actorId && tokenUserId) {
      actorId = tokenUserId;
    }
  }

  recordAuthAuditBestEffort({
    actorId,
    action: AUDIT_ACTIONS.LOGOUT,
    resourceType: AUDIT_RESOURCE_TYPES.AUTH,
    resourceId: actorId,
    ip: auditCtx?.ip,
    userAgent: auditCtx?.userAgent,
  });
};

export const getProfile = async (userId: string) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      fullName: true,
      role: true,
    },
  });

  if (!user) {
    throw new AppError(404, 'NOT_FOUND', 'Pengguna tidak ditemukan');
  }

  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
  };
};
