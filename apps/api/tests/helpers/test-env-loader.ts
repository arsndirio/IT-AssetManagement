import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

const API_DIR = path.resolve(__dirname, '../..');

export function extractDatabaseName(dbUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(dbUrl);
  } catch {
    throw new Error('REFUSING TO RUN TESTS: Invalid database URL format.');
  }
  const dbName = parsed.pathname.replace(/^\/+/, '').split('/')[0];
  if (!dbName) {
    throw new Error('REFUSING TO RUN TESTS: Database name is missing in URL.');
  }
  return dbName;
}

/**
 * GUARD WAJIB: Tolak berjalan bila nama database tidak mengandung 'test'.
 */
export function assertSafeTestDatabaseUrl(dbUrl?: string): string {
  if (!dbUrl || !dbUrl.trim()) {
    throw new Error(
      'REFUSING TO RUN TESTS: DATABASE_URL_TEST or .env.test database URL is not configured.'
    );
  }

  const trimmed = dbUrl.trim();
  const dbName = extractDatabaseName(trimmed);

  if (!dbName.toLowerCase().includes('test')) {
    throw new Error(
      `REFUSING TO RUN TESTS: Database name "${dbName}" does not contain "test". Refusing to touch potential development/production database.`
    );
  }

  if (!/^[a-zA-Z0-9_-]+$/.test(dbName)) {
    throw new Error(
      `REFUSING TO RUN TESTS: Database name "${dbName}" contains unsupported characters.`
    );
  }

  return trimmed;
}

export function loadEnvTestFile(): Record<string, string> {
  const envTestPath = path.join(API_DIR, '.env.test');
  if (!fs.existsSync(envTestPath)) {
    return {};
  }
  const raw = fs.readFileSync(envTestPath, 'utf8');
  return dotenv.parse(raw);
}

/**
 * Harus dijalankan SEBELUM @prisma/client atau src/config/env di-import.
 * Menjamin dev .env tidak pernah membajak DATABASE_URL, dan setiap override
 * ke DB non-test ditolak seketika.
 */
export function resolveTestDatabaseUrl(): { url: string; envVars: Record<string, string> } {
  const fromTestFile = loadEnvTestFile();

  if (process.env.DATABASE_URL) {
    assertSafeTestDatabaseUrl(process.env.DATABASE_URL);
  }

  if (process.env.DATABASE_URL_TEST) {
    return {
      url: assertSafeTestDatabaseUrl(process.env.DATABASE_URL_TEST),
      envVars: fromTestFile,
    };
  }

  if (process.env.DATABASE_URL) {
    return {
      url: assertSafeTestDatabaseUrl(process.env.DATABASE_URL),
      envVars: fromTestFile,
    };
  }

  const fallback = fromTestFile.DATABASE_URL_TEST || fromTestFile.DATABASE_URL;
  return {
    url: assertSafeTestDatabaseUrl(fallback),
    envVars: fromTestFile,
  };
}
