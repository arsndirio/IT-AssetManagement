import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import multer from 'multer';
import cookieParser from 'cookie-parser';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { env } from './config/env';
import logger from './utils/logger';
import routes from './routes';
import { AppError } from './utils/app-error';
import { sendError } from './utils/response';
import './prisma/client';

const app = express();
app.set('trust proxy', 1);

const allowedOrigins = (env.FRONTEND_URL || 'http://localhost:3000')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

// Security middlewares
app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-origin' } }));
app.use(cors({
  origin: allowedOrigins.length > 0 ? allowedOrigins : ['http://localhost:3000'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
  exposedHeaders: ['X-Row-Count', 'Content-Disposition'],
}));

// Body & Cookie parsers
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Routes
app.get('/', (_req, res) => {
  res.json({
    status: 'OK',
    service: 'IT Asset Management API',
    health: '/api/health',
  });
});

app.use('/api', routes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: 'Endpoint tidak ditemukan',
    },
  });
});

// Error handler
app.use((err: any, req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (err instanceof AppError) {
    return sendError(res, err.code, err.message, err.statusCode, err.details);
  }

  if (err instanceof ZodError) {
    return sendError(res, 'VALIDATION_ERROR', 'Data input tidak valid', 400, err.flatten().fieldErrors);
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      return sendError(res, 'CONFLICT', 'Data sudah ada', 409);
    }
    if (err.code === 'P2003') {
      return sendError(res, 'CONFLICT', 'Data masih direferensikan oleh record lain dan tidak dapat dihapus', 409);
    }
    if (err.code === 'P2025') {
      return sendError(res, 'NOT_FOUND', 'Data tidak ditemukan', 404);
    }
  }

  if (err instanceof multer.MulterError) {
    const multerMsg =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Ukuran file melebihi batas maksimum yang diizinkan'
        : `Gagal mengunggah file: ${err.message}`;
    return sendError(res, 'BAD_REQUEST', multerMsg, 400);
  }

  logger.error('Unhandled server error', {
    message: err?.message,
    code: err?.code,
    stack: err?.stack,
    method: req.method,
    path: req.originalUrl,
  });

  return sendError(res, 'INTERNAL_ERROR', 'Terjadi kesalahan pada server.', 500);
});

export { app };
export default app;
