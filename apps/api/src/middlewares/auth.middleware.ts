import { Request, Response, NextFunction } from 'express';
import { verifyAccessToken } from '../utils/jwt';
import { sendError } from '../utils/response';

export const authenticate = (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return sendError(res, 'UNAUTHORIZED', 'Token akses tidak ditemukan atau tidak valid', 401);
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = verifyAccessToken(token);
    // Simpan data user dari token ke dalam request
    req.user = decoded; 
    return next();
  } catch (error) {
    return sendError(res, 'UNAUTHORIZED', 'Token tidak valid atau sudah kedaluwarsa', 401);
  }
};
