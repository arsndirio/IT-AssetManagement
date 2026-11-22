import { Request, Response } from 'express';
import prisma from '../prisma/client';
import { sendSuccess } from '../utils/response';
import { asyncHandler } from '../utils/async-handler';
import { AppError } from '../utils/app-error';
import * as maintenanceService from '../services/maintenance.service';
import { getAuditContext } from '../services/audit.service';

export const getMyAssets = asyncHandler(async (req: Request, res: Response) => {
  const user = (req as any).user;

  if (!user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Pengguna belum terautentikasi');
  }

  const employee = await prisma.employee.findUnique({
    where: { userId: user.userId },
  });

  if (!employee) {
    throw new AppError(404, 'NOT_FOUND', 'Data karyawan untuk akun ini tidak ditemukan');
  }

  const assets = await prisma.asset.findMany({
    where: {
      assignedToId: employee.id,
      deletedAt: null,
    },
    include: {
      category: true,
      brand: true,
    },
    orderBy: {
      updatedAt: 'desc',
    },
  });

  return sendSuccess(res, assets, 'Assets retrieved successfully');
});

export const reportIssue = asyncHandler(async (req: Request, res: Response) => {
  const user = (req as any).user;
  if (!user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Pengguna belum terautentikasi');
  }

  const { assetId, description } = req.body;
  if (!assetId || !description) {
    throw new AppError(400, 'BAD_REQUEST', 'assetId dan deskripsi kerusakan wajib diisi');
  }

  const employee = await prisma.employee.findUnique({
    where: { userId: user.userId },
  });

  if (!employee) {
    throw new AppError(404, 'NOT_FOUND', 'Data karyawan tidak ditemukan');
  }

  const asset = await prisma.asset.findFirst({
    where: { id: assetId, assignedToId: employee.id, deletedAt: null },
  });

  if (!asset) {
    throw new AppError(403, 'FORBIDDEN', 'Anda tidak memiliki izin atas aset ini');
  }

  // Delegasi ke maintenanceService.startMaintenance (keputusan arsitektur "detach at start":
  // melepas pemegang aset, menutup assignment aktif, dan mencatat AssetHistory MAINTENANCE_STARTED).
  const actorRole = user.roleName || '';
  const action = actorRole === 'EMPLOYEE' ? 'portal/report-issue' : 'maintenance/start';
  const maintenance = await maintenanceService.startMaintenance(
    assetId,
    { notes: description },
    user.userId,
    actorRole,
    action,
    getAuditContext(req)
  );
  const updatedAsset = await prisma.asset.findUnique({ where: { id: assetId } });

  return sendSuccess(res, { maintenance, updatedAsset }, 'Issue reported successfully', undefined, 201);
});
