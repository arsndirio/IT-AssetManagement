import { PrismaClient } from '@prisma/client';
import logger from '../utils/logger';

const globalForPrisma = globalThis as unknown as {
  __prisma?: PrismaClient;
};

const createPrismaClient = () => {
  const client = new PrismaClient({
    log: [
      { level: 'query', emit: 'event' },
      { level: 'error', emit: 'stdout' },
      { level: 'warn', emit: 'stdout' },
    ],
  });

  if (process.env.NODE_ENV === 'development') {
    client.$on('query' as any, (e: any) => {
      logger.debug(`Query: ${e.query} | Duration: ${e.duration}ms`);
    });
  }

  if (!process.env.VERCEL) {
    client
      .$connect()
      .then(() => {
        logger.info('Database connected successfully');
      })
      .catch((error) => {
        logger.error('Database connection failed', error);
        // Removed process.exit(1) so healthcheck can still respond
      });
  }

  return client;
};

const prisma = globalForPrisma.__prisma ?? createPrismaClient();

if (!globalForPrisma.__prisma) {
  globalForPrisma.__prisma = prisma;
}

export default prisma;
