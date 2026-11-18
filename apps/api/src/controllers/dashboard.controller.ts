import { Request, Response } from 'express';
import * as dashboardService from '../services/dashboard.service';
import { sendSuccess } from '../utils/response';
import { asyncHandler } from '../utils/async-handler';

export const getStats = asyncHandler(async (_req: Request, res: Response) => {
  const data = await dashboardService.getDashboardStats();
  return sendSuccess(res, data, 'Dashboard statistics retrieved successfully');
});
