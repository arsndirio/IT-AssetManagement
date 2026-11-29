import { Request, Response } from 'express';
import * as maintenanceService from '../services/maintenance.service';
import { sendSuccess } from '../utils/response';
import { asyncHandler } from '../utils/async-handler';
import { getAuditContext } from '../services/audit.service';

export const getAll = asyncHandler(async (req: Request, res: Response) => {
  const result = await maintenanceService.getAll(req.query);
  return sendSuccess(res, result.data, 'Maintenance records retrieved successfully', result.meta);
});

export const getStats = asyncHandler(async (_req: Request, res: Response) => {
  const stats = await maintenanceService.getStats();
  return sendSuccess(res, stats, 'Maintenance stats retrieved successfully');
});

export const startPendingMaintenance = asyncHandler(async (req: Request, res: Response) => {
  const user = req.user;
  const actor = user?.userId || user?.email || 'SYSTEM';
  const actorRole = user?.roleName || '';
  const data = await maintenanceService.approveAndStartPendingMaintenance(
    req.params.id,
    req.body,
    actor,
    actorRole,
    getAuditContext(req)
  );
  return sendSuccess(res, data, 'Maintenance started from pending report');
});

export const markPendingDamaged = asyncHandler(async (req: Request, res: Response) => {
  const user = req.user;
  const actor = user?.userId || user?.email || 'SYSTEM';
  const actorRole = user?.roleName || '';
  const data = await maintenanceService.markPendingAsDamaged(
    req.params.id,
    req.body.reason,
    actor,
    actorRole,
    getAuditContext(req)
  );
  return sendSuccess(res, data, 'Asset marked damaged from pending report');
});

export const completeMaintenance = asyncHandler(async (req: Request, res: Response) => {
  const user = req.user;
  const actor = user?.userId || user?.email || 'SYSTEM';
  const actorRole = user?.roleName || '';
  const data = await maintenanceService.completeMaintenance(
    req.params.id,
    req.body,
    actor,
    actorRole,
    getAuditContext(req)
  );
  return sendSuccess(res, data, 'Maintenance completed successfully');
});

export const cancelMaintenance = asyncHandler(async (req: Request, res: Response) => {
  const user = req.user;
  const actor = user?.userId || user?.email || 'SYSTEM';
  const actorRole = user?.roleName || '';
  const data = await maintenanceService.cancelMaintenance(
    req.params.id,
    req.body.reason,
    actor,
    actorRole,
    getAuditContext(req)
  );
  return sendSuccess(res, data, 'Maintenance cancelled successfully');
});

export const remove = asyncHandler(async (req: Request, res: Response) => {
  await maintenanceService.deleteMaintenance(req.params.id, getAuditContext(req));
  return sendSuccess(res, null, 'Maintenance record deleted successfully');
});
