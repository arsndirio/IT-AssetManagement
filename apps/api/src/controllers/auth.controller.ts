import { CookieOptions, Request, Response } from 'express';
import { login, refreshAuth, logoutAuth, getProfile } from '../services/auth.service';
import { getRefreshTtlMs, SessionClientMeta } from '../services/refresh-session.service';
import { env } from '../config/env';
import { sendSuccess } from '../utils/response';
import { asyncHandler } from '../utils/async-handler';
import { AppError } from '../utils/app-error';
import { LoginInput } from '../validators/auth.validator';
import { getAuditContext } from '../services/audit.service';

const REFRESH_COOKIE_NAME = 'refresh_token';

const getRefreshCookieBaseOptions = (): CookieOptions => ({
  httpOnly: true,
  sameSite: 'strict',
  secure: env.NODE_ENV === 'production',
  path: '/api/auth',
});

const getClientMeta = (req: Request): SessionClientMeta => ({
  userAgent: req.get('user-agent') || undefined,
  ipAddress: req.ip || req.socket?.remoteAddress || undefined,
});

export const loginController = asyncHandler(async (req: Request, res: Response) => {
  const { email, password } = req.body as LoginInput;
  const meta = getClientMeta(req);
  const result = await login(email, password, meta, getAuditContext(req));

  res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, {
    ...getRefreshCookieBaseOptions(),
    maxAge: getRefreshTtlMs(),
  });

  return sendSuccess(
    res,
    { user: result.user, accessToken: result.accessToken },
    'Login successful'
  );
});

export const refreshController = asyncHandler(async (req: Request, res: Response) => {
  const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];
  if (!rawToken || typeof rawToken !== 'string') {
    throw new AppError(401, 'AUTH_ERROR', 'Refresh token tidak ditemukan');
  }

  const result = await refreshAuth(rawToken, getClientMeta(req));

  res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, {
    ...getRefreshCookieBaseOptions(),
    maxAge: getRefreshTtlMs(),
  });

  return sendSuccess(
    res,
    { user: result.user, accessToken: result.accessToken },
    'Token refreshed successfully'
  );
});

export const logoutController = asyncHandler(async (req: Request, res: Response) => {
  const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];
  await logoutAuth(
    rawToken && typeof rawToken === 'string' ? rawToken : undefined,
    getAuditContext(req)
  );

  res.clearCookie(REFRESH_COOKIE_NAME, getRefreshCookieBaseOptions());
  return sendSuccess(res, null, 'Logout successful');
});

export const getMeController = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user?.userId;
  if (!userId) {
    throw new AppError(401, 'UNAUTHORIZED', 'ID pengguna tidak ditemukan pada token');
  }

  const user = await getProfile(userId);
  return sendSuccess(res, user);
});
