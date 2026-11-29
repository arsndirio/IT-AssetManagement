import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  DATABASE_URL: z.string().url(),
  JWT_SECRET: z.string().min(32),
  JWT_ACCESS_EXPIRY: z.string().default('15m'),
  REFRESH_TTL_DAYS: z.coerce.number().int().min(1).max(365).default(7),
  PORT: z.string().default('3003'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  UPLOAD_DIR: z.string().default('./uploads'),
  MAX_FILE_SIZE: z.string().default('5242880'),
  FRONTEND_URL: z.string().default('http://localhost:3000'),
  APP_PUBLIC_URL: z.string().url().default('http://localhost:3000'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(60000),
  RATE_LIMIT_LOGIN_MAX: z.coerce.number().int().min(1).default(10),
  RATE_LIMIT_REFRESH_MAX: z.coerce.number().int().min(1).default(30),
  RATE_LIMIT_LOGOUT_MAX: z.coerce.number().int().min(1).default(60),
  SUPABASE_URL: z
    .string()
    .url()
    .optional()
    .or(z.literal(''))
    .transform((v) => (v ? v.replace(/\/+$/, '') : undefined)),
  SUPABASE_SERVICE_ROLE_KEY: z
    .string()
    .min(1)
    .optional()
    .or(z.literal(''))
    .transform((v) => v || undefined),
  SUPABASE_STORAGE_BUCKET: z.string().min(1).default('asset-photos'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
