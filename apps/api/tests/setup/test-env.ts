import { resolveTestDatabaseUrl } from '../helpers/test-env-loader';

const { url, envVars } = resolveTestDatabaseUrl();

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = url;
process.env.DATABASE_URL_TEST = url;

if (!process.env.JWT_SECRET) {
  process.env.JWT_SECRET =
    envVars.JWT_SECRET || 'vitest-super-secret-jwt-key-for-it-asset-management-2026-test';
}
if (!process.env.JWT_ACCESS_EXPIRY) {
  process.env.JWT_ACCESS_EXPIRY = envVars.JWT_ACCESS_EXPIRY || '15m';
}
if (!process.env.REFRESH_TTL_DAYS) {
  process.env.REFRESH_TTL_DAYS = envVars.REFRESH_TTL_DAYS || '7';
}
if (!process.env.FRONTEND_URL) {
  process.env.FRONTEND_URL = envVars.FRONTEND_URL || 'http://localhost:3000';
}
if (!process.env.APP_PUBLIC_URL) {
  process.env.APP_PUBLIC_URL = envVars.APP_PUBLIC_URL || 'http://localhost:3000';
}
if (!process.env.UPLOAD_DIR) {
  process.env.UPLOAD_DIR = envVars.UPLOAD_DIR || './uploads';
}
if (!process.env.MAX_FILE_SIZE) {
  process.env.MAX_FILE_SIZE = envVars.MAX_FILE_SIZE || '5242880';
}
