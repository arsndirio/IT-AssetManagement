import { Request, Response, NextFunction } from 'express';
import * as dashboardService from '../services/dashboard.service';
import { sendSuccess, sendError } from '../utils/response';

export const getStats = async (_req: Request, res: Response, _next: NextFunction) => {
  try {
    const data = await dashboardService.getDashboardStats();
    return sendSuccess(res, data, 'Dashboard statistics retrieved successfully');
  } catch (error: any) {
    return sendError(res, 'INTERNAL_SERVER_ERROR', error.message, 500);
  }
};
