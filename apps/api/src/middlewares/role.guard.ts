import { Request, Response, NextFunction } from 'express';

export const requireRole = (allowedRoles: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Pengguna belum terautentikasi' }
      });
    }

    // Mengambil role dari req.user yang diset oleh auth.middleware.ts
    // Sesuai dengan instruksi, cek req.user.roleName atau req.user.role
    const userRole = (req.user as any).roleName || (req.user as any).role;

    if (!allowedRoles.includes(userRole)) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Akses ditolak: Izin tidak cukup.' }
      });
    }

    return next();
  };
};
