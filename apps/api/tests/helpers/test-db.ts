import { execFileSync } from 'child_process';
import path from 'path';
import type { PrismaClient } from '@prisma/client';
import {
  assertSafeTestDatabaseUrl,
  extractDatabaseName,
  resolveTestDatabaseUrl,
} from './test-env-loader';

export { assertSafeTestDatabaseUrl, extractDatabaseName, resolveTestDatabaseUrl };

const API_DIR = path.resolve(__dirname, '../..');
const REPO_ROOT = path.resolve(API_DIR, '../..');

let migratedReady = false;

export async function ensureTestDatabaseAndMigrate(): Promise<void> {
  const { url } = resolveTestDatabaseUrl();
  process.env.DATABASE_URL = url;
  if (migratedReady) return;

  const { PrismaClient: PrismaClientCtor } = await import('@prisma/client');
  const dbName = extractDatabaseName(url);
  const adminUrlObj = new URL(url);
  adminUrlObj.pathname = '/postgres';
  adminUrlObj.searchParams.delete('schema');

  const adminPrisma = new PrismaClientCtor({
    datasources: { db: { url: adminUrlObj.toString() } },
  });

  try {
    const exists = await adminPrisma.$queryRawUnsafe<Array<{ '?column?': number }>>(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      dbName
    );
    if (!Array.isArray(exists) || exists.length === 0) {
      await adminPrisma.$executeRawUnsafe(`CREATE DATABASE "${dbName}"`);
    }
  } finally {
    await adminPrisma.$disconnect();
  }

  const prismaCliJs = path.join(REPO_ROOT, 'node_modules/prisma/build/index.js');
  execFileSync(process.execPath, [prismaCliJs, 'migrate', 'deploy'], {
    cwd: API_DIR,
    env: {
      ...process.env,
      DATABASE_URL: url,
    },
    stdio: 'pipe',
  });

  migratedReady = true;
}

export async function assertConnectedToTestDb(prismaClient: PrismaClient): Promise<string> {
  const rows = await prismaClient.$queryRawUnsafe<Array<{ db: string }>>(
    'SELECT current_database() AS db'
  );
  const currentDb = rows?.[0]?.db || '';
  if (!currentDb.toLowerCase().includes('test')) {
    throw new Error(
      `REFUSING TO TRUNCATE: Active PostgreSQL database "${currentDb}" does not contain "test".`
    );
  }
  return currentDb;
}

export async function truncateAllTestTables(prismaClient: PrismaClient): Promise<void> {
  assertSafeTestDatabaseUrl(process.env.DATABASE_URL);
  await assertConnectedToTestDb(prismaClient);

  const tables = await prismaClient.$queryRawUnsafe<Array<{ tablename: string }>>(
    `SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`
  );
  if (tables.length > 0) {
    const quoted = tables.map((t) => `"public"."${t.tablename}"`).join(', ');
    await prismaClient.$executeRawUnsafe(`TRUNCATE TABLE ${quoted} RESTART IDENTITY CASCADE`);
  }
}
