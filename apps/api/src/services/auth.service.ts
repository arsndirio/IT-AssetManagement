import prisma from '../prisma/client';
import { comparePassword } from '../utils/password';
import { generateAccessToken, generateRefreshToken } from '../utils/jwt';
import { AppError } from '../utils/app-error';

export const login = async (email: string, password: string) => {
  console.log('[DEBUG] Searching user in DB with email:', email);
  // 1. Cari user berdasarkan email, sertakan data role
  const user = await prisma.user.findUnique({
    where: { email },
    include: { role: true },
  });

  if (!user) {
    console.log('[DEBUG] User NOT FOUND in DB');
    throw new AppError(401, 'AUTH_ERROR', 'Invalid email or password');
  }

  if (!user.isActive) {
    throw new AppError(401, 'AUTH_ERROR', 'Account is deactivated');
  }

  console.log('[DEBUG] User found. Comparing password...');
  // 2. Cek password
  const isPasswordValid = await comparePassword(password, user.password);
  if (!isPasswordValid) {
    console.log('[DEBUG] Password does NOT match!');
    throw new AppError(401, 'AUTH_ERROR', 'Invalid email or password');
  }
  console.log('[DEBUG] Password MATCH. Generating token...');

  // 3. Update last login
  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  // 4. Generate Tokens
  const tokenPayload = {
    userId: user.id,
    email: user.email,
    roleId: user.roleId,
    roleName: user.role.name,
  };

  const accessToken = generateAccessToken(tokenPayload);
  const refreshToken = generateRefreshToken(tokenPayload);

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
