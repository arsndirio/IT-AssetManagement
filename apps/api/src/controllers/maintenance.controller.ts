import { Request, Response, NextFunction } from 'express';
import * as maintenanceService from '../services/maintenance.service';
import { sendSuccess } from '../utils/response';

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
    const data = await maintenanceService.completeMaintenance(req.params.id, req.body, user?.email || 'System');
    return sendSuccess(res, data, 'Maintenance completed successfully');
  } catch (error) {
    return next(error);
  }
};

export const remove = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await maintenanceService.deleteMaintenance(req.params.id);
    return sendSuccess(res, null, 'Maintenance record deleted successfully');
  } catch (error) {
    return next(error);
  }
};
