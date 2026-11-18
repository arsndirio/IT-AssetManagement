import { Request, Response, NextFunction } from 'express';
import prisma from '../prisma/client';
import { sendSuccess, sendError } from '../utils/response';
import * as maintenanceService from '../services/maintenance.service';

export const getMyAssets = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = (req as any).user;
    console.log('🔧 getMyAssets - user:', user);

    if (!user) {
      return sendError(res, 'UNAUTHORIZED', 'User not authenticated', 401);
    }

    const employee = await prisma.employee.findUnique({
      where: { userId: user.userId },
    });

    if (!employee) {
      return sendError(res, 'NOT_FOUND', 'Employee record not found for this user', 404);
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
    console.log('🔧 getMyAssets - fetched assets:', assets.map(a => ({ id: a.id, status: a.status })));
    return sendSuccess(res, assets, 'Assets retrieved successfully');
  } catch (error) {
    return next(error);
  }
};

export const reportIssue = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = (req as any).user;
    if (!user) {
      return sendError(res, 'UNAUTHORIZED', 'User not authenticated', 401);
    }

    const { assetId, description } = req.body;
    if (!assetId || !description) {
      return sendError(res, 'BAD_REQUEST', 'assetId and description are required', 400);
    }

    const employee = await prisma.employee.findUnique({
      where: { userId: user.userId },
    });

    if (!employee) {
      return sendError(res, 'NOT_FOUND', 'Employee record not found', 404);
    }

    const asset = await prisma.asset.findFirst({
      where: { id: assetId, assignedToId: employee.id, deletedAt: null },
    });

    if (!asset) {
      return sendError(res, 'FORBIDDEN', 'You do not own this asset', 403);
    }

    // Delegasi ke maintenanceService.startMaintenance (keputusan arsitektur "detach at start":
    // melepas pemegang aset, menutup assignment aktif, dan mencatat AssetHistory MAINTENANCE_STARTED).
    const maintenance = await maintenanceService.startMaintenance(
      assetId,
      { notes: description },
      user.userId
    );
    const updatedAsset = await prisma.asset.findUnique({ where: { id: assetId } });

    return sendSuccess(res, { maintenance, updatedAsset }, 'Issue reported successfully', undefined, 201);
  } catch (error: any) {
    if (error.message?.startsWith('CONFLICT:')) return sendError(res, 'CONFLICT', error.message.replace('CONFLICT: ', ''), 409);
    if (error.message?.startsWith('NOT_FOUND:')) return sendError(res, 'NOT_FOUND', error.message.replace('NOT_FOUND: ', ''), 404);
    if (error.message?.startsWith('BAD_REQUEST:')) return sendError(res, 'BAD_REQUEST', error.message.replace('BAD_REQUEST: ', ''), 400);
    return next(error);
  }
};
