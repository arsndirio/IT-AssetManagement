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

const allowedOrigins = (env.FRONTEND_URL || 'http://localhost:3000')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

// Security middlewares (izinkan resource statis /uploads dimuat oleh frontend pada origin berbeda port)
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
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

// Static files for uploads
app.use('/uploads', express.static('uploads'));

// Routes
app.use('/api', routes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: 'Route not found',
    },
  });
});

// Error handler
app.use((err: any, req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (err instanceof AppError) {
    return sendError(res, err.code, err.message, err.statusCode, err.details);
  }

  if (err instanceof ZodError) {
    return sendError(res, 'VALIDATION_ERROR', 'Invalid input data', 400, err.flatten().fieldErrors);
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      return sendError(res, 'CONFLICT', 'Data already exists', 409);
    }
    if (err.code === 'P2003') {
      return sendError(res, 'CONFLICT', 'Data masih direferensikan oleh record lain dan tidak dapat dihapus', 409);
    }
    if (err.code === 'P2025') {
      return sendError(res, 'NOT_FOUND', 'Data not found', 404);
    }
  }

  if (err instanceof multer.MulterError) {
    return sendError(res, 'BAD_REQUEST', err.message, 400);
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

// Start server
const PORT = env.PORT;
app.listen(PORT, () => {
  logger.info(`Server is running on port ${PORT}`);
  logger.info(`Environment: ${env.NODE_ENV}`);
});

export default app;
