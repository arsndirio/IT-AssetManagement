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
      maintenance: {
        where: { status: 'PENDING' },
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: {
          id: true,
          problemDesc: true,
          createdAt: true,
        },
      },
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

  const actorRole = user.roleName || '';
  const { maintenance, updatedAsset } = await maintenanceService.reportPendingMaintenance(
    assetId,
    description,
    user.userId,
    actorRole,
    getAuditContext(req)
  );

  return sendSuccess(
    res,
    { maintenance, updatedAsset },
    'Laporan kerusakan berhasil dikirim dan menunggu tindakan tim IT',
    undefined,
    201
  );
});

export interface PortalNotificationItem {
  id: string;
  assetId: string;
  assetTag: string;
  assetModel: string;
  assetStatus: string;
  source: 'REPORT' | 'DIRECT_ACTION';
  ticketStatus: string;
  problemDesc: string | null;
  resolutionNote: string | null;
  technician: string | null;
  vendorName: string | null;
  updatedAt: Date;
  createdAt: Date;
}

export const getMyNotifications = asyncHandler(async (req: Request, res: Response) => {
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

  const [reports, autoReturnedAssignments] = await Promise.all([
    prisma.maintenanceRecord.findMany({
      where: {
        createdBy: user.userId,
        asset: { deletedAt: null },
      },
      include: {
        asset: {
          select: {
            id: true,
            assetTag: true,
            model: true,
            status: true,
            assignedToId: true,
            histories: {
              where: {
                actionType: { in: ['RETIRED', 'STATUS_CHANGED', 'MAINTENANCE_COMPLETED'] },
              },
              orderBy: { createdAt: 'desc' },
              take: 1,
              select: {
                actionType: true,
                description: true,
                metadata: true,
                createdAt: true,
              },
            },
          },
        },
        vendor: { select: { name: true } },
      },
      orderBy: { updatedAt: 'desc' },
      take: 12,
    }),
    prisma.assetAssignment.findMany({
      where: {
        employeeId: employee.id,
        returnedDate: { not: null },
        notes: { contains: '[Auto-Return]' },
        asset: { deletedAt: null },
      },
      include: {
        asset: {
          select: {
            id: true,
            assetTag: true,
            model: true,
            status: true,
            assignedToId: true,
            histories: {
              orderBy: { createdAt: 'desc' },
              take: 1,
              select: {
                description: true,
                metadata: true,
                createdAt: true,
              },
            },
          },
        },
      },
      orderBy: { returnedDate: 'desc' },
      take: 6,
    }),
  ]);

  const latestReportTimeByAsset = new Map<string, number>();
  for (const r of reports) {
    const t = new Date(r.updatedAt).getTime();
    const prev = latestReportTimeByAsset.get(r.assetId) ?? 0;
    if (t > prev) latestReportTimeByAsset.set(r.assetId, t);
  }

  const items: PortalNotificationItem[] = reports.map((r) => {
    const latestHistory = r.asset.histories?.[0];
    const historyMeta = (latestHistory?.metadata ?? {}) as Record<string, any>;
    const retireReason =
      r.asset.status === 'RETIRED' && latestHistory?.actionType === 'RETIRED'
        ? historyMeta.reason || latestHistory.description
        : null;

    return {
      id: `report-${r.id}`,
      assetId: r.assetId,
      assetTag: r.asset.assetTag,
      assetModel: r.asset.model,
      assetStatus: r.asset.status,
      source: 'REPORT',
      ticketStatus: r.status,
      problemDesc: r.problemDesc,
      resolutionNote: retireReason || r.actionTaken || null,
      technician: r.technician || null,
      vendorName: r.vendor?.name || null,
      updatedAt: r.updatedAt,
      createdAt: r.createdAt,
    };
  });

  for (const asg of autoReturnedAssignments) {
    const returnedMs = asg.returnedDate ? new Date(asg.returnedDate).getTime() : 0;
    const latestReportMs = latestReportTimeByAsset.get(asg.assetId) ?? 0;
    if (latestReportMs > 0 && returnedMs <= latestReportMs + 60000) continue;
    const latestHistory = asg.asset.histories?.[0];
    const historyMeta = (latestHistory?.metadata ?? {}) as Record<string, any>;
    const reason =
      (typeof historyMeta.reason === 'string' && historyMeta.reason) ||
      latestHistory?.description ||
      asg.notes ||
      null;

    items.push({
      id: `assign-${asg.id}`,
      assetId: asg.assetId,
      assetTag: asg.asset.assetTag,
      assetModel: asg.asset.model,
      assetStatus: asg.asset.status,
      source: 'DIRECT_ACTION',
      ticketStatus: asg.asset.status,
      problemDesc: null,
      resolutionNote: reason,
      technician: null,
      vendorName: null,
      updatedAt: asg.returnedDate || asg.createdAt,
      createdAt: asg.returnedDate || asg.assignedDate,
    });
  }

  items.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

  return sendSuccess(res, items, 'Portal notifications retrieved successfully');
});
