import { Request, Response, NextFunction } from 'express';
import * as maintenanceService from '../services/maintenance.service';
import { sendSuccess, sendError } from '../utils/response';

export const getAll = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await maintenanceService.getAll(req.query);
    return sendSuccess(res, result, 'Maintenance records retrieved successfully');
  } catch (error) {
    return next(error);
  }
};

export const getStats = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const stats = await maintenanceService.getStats();
    return sendSuccess(res, stats, 'Maintenance stats retrieved successfully');
  } catch (error) {
    return next(error);
  }
};

export const completeMaintenance = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = (req as any).user;
    const actor = user?.userId || user?.email || 'SYSTEM';
    const data = await maintenanceService.completeMaintenance(req.params.id, req.body, actor);
    return sendSuccess(res, data, 'Maintenance completed successfully');
  } catch (error: any) {
    if (error.message?.startsWith('CONFLICT:')) return sendError(res, 'CONFLICT', error.message.replace('CONFLICT: ', ''), 409);
    if (error.message?.startsWith('NOT_FOUND:')) return sendError(res, 'NOT_FOUND', error.message.replace('NOT_FOUND: ', ''), 404);
    if (error.message?.startsWith('BAD_REQUEST:')) return sendError(res, 'BAD_REQUEST', error.message.replace('BAD_REQUEST: ', ''), 400);
    return next(error);
  }
};

export const remove = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await maintenanceService.deleteMaintenance(req.params.id);
    return sendSuccess(res, null, 'Maintenance record deleted successfully');
  } catch (error: any) {
    if (error.message?.startsWith('CONFLICT:')) return sendError(res, 'CONFLICT', error.message.replace('CONFLICT: ', ''), 409);
    if (error.message?.startsWith('NOT_FOUND:')) return sendError(res, 'NOT_FOUND', error.message.replace('NOT_FOUND: ', ''), 404);
    return next(error);
  }
};
