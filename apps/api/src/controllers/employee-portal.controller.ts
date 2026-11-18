import { Request, Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { sendSuccess, sendError } from '../utils/response';

const prisma = new PrismaClient();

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
      where: { id: assetId, assignedToId: employee.id },
    });

    if (!asset) {
      return sendError(res, 'FORBIDDEN', 'You do not own this asset', 403);
    }

    // Wrap in transaction
console.log('🔧 reportIssue - Asset before update:', asset);
    const [maintenance, updatedAsset] = await prisma.$transaction([
      prisma.maintenanceRecord.create({
        data: {
          assetId,
          problemDesc: description,
          status: 'IN_PROGRESS',
          maintenanceDate: new Date(),
          createdBy: user.userId,
        },
      }),
      prisma.asset.update({
        where: { id: assetId },
        data: { status: 'UNDER_MAINTENANCE' },
      }),
    ]);

    console.log('🔧 reportIssue - Asset after update:', updatedAsset);
return sendSuccess(res, { maintenance, updatedAsset }, 'Issue reported successfully', undefined, 201);
  } catch (error) {
    return next(error);
  }
};
