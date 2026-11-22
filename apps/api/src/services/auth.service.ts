import prisma from '../prisma/client';
import { comparePassword } from '../utils/password';
import { generateAccessToken } from '../utils/jwt';
import { AppError } from '../utils/app-error';
import {
  createSession,
  rotateSession,
  revokeByToken,
  SessionClientMeta,
} from './refresh-session.service';

export const login = async (
  email: string,
  password: string,
  meta: SessionClientMeta = {}
) => {
  // 1. Cari user berdasarkan email, sertakan data role
  const user = await prisma.user.findUnique({
    where: { email },
    include: { role: true },
  });

  if (!user) {
    throw new AppError(401, 'AUTH_ERROR', 'Invalid email or password');
  }

  if (!user.isActive) {
    throw new AppError(401, 'AUTH_ERROR', 'Account is deactivated');
  }

  // 2. Cek password
  const isPasswordValid = await comparePassword(password, user.password);
  if (!isPasswordValid) {
    throw new AppError(401, 'AUTH_ERROR', 'Invalid email or password');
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
    userAgent: meta.userAgent,
    ipAddress: meta.ipAddress,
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

export const logoutAuth = async (rawRefreshToken?: string) => {
  if (!rawRefreshToken) return;
  await revokeByToken(rawRefreshToken);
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
    throw new AppError(404, 'NOT_FOUND', 'User not found');
  }

  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
  };
};
