import rateLimit from 'express-rate-limit';
import { env } from '../config/env';
import { sendError } from '../utils/response';

export interface AuthRateLimitOptions {
  max: number;
  windowMs?: number;
  message?: string;
  bypassInTest?: boolean;
}

export const createAuthRateLimiter = ({
  max,
  windowMs = env.RATE_LIMIT_WINDOW_MS,
  message = 'Terlalu banyak percobaan. Silakan coba lagi beberapa saat lagi.',
  bypassInTest = true,
}: AuthRateLimitOptions) => {
  const shouldBypass = () =>
    bypassInTest && env.NODE_ENV === 'test' && process.env.FORCE_RATE_LIMIT_TEST !== '1';

  return rateLimit({
    windowMs,
    limit: max,
    standardHeaders: true,
    legacyHeaders: false,
    skip: shouldBypass,
    handler: (_req, res, _next, optionsUsed) => {
      if (!res.getHeader('Retry-After')) {
        const retryAfterSec = Math.max(1, Math.ceil(optionsUsed.windowMs / 1000));
        res.setHeader('Retry-After', String(retryAfterSec));
      }
      return sendError(res, 'RATE_LIMITED', message, 429);
    },
  });
};

export const loginRateLimiter = createAuthRateLimiter({
  max: env.RATE_LIMIT_LOGIN_MAX,
  message: 'Terlalu banyak percobaan login. Silakan coba lagi dalam 1 menit.',
});

export const refreshRateLimiter = createAuthRateLimiter({
  max: env.RATE_LIMIT_REFRESH_MAX,
  message: 'Terlalu banyak permintaan pembaruan sesi. Silakan coba lagi sebentar lagi.',
});

export const logoutRateLimiter = createAuthRateLimiter({
  max: env.RATE_LIMIT_LOGOUT_MAX,
  message: 'Terlalu banyak permintaan logout. Silakan coba lagi sebentar lagi.',
});
