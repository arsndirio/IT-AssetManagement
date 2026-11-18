import { Request, Response, NextFunction } from 'express';
import { sendError } from '../utils/response';

// Fungsi ini menerima daftar role yang diizinkan, misal: authorize('ADMIN', 'IT_STAFF')
export const authorize = (...allowedRoles: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return sendError(res, 'UNAUTHORIZED', 'User not authenticated', 401);
    }

    // Ambil roleName dari data user yang sudah disimpan di auth.middleware
    const userRole = (req.user as any).roleName;

    if (!allowedRoles.includes(userRole)) {
      return sendError(res, 'FORBIDDEN', 'You do not have permission to perform this action', 403);
    }

    return next();
  };
};
