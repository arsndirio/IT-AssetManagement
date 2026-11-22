import { Request, Response } from 'express';
import { asyncHandler } from '../utils/async-handler';
import { sendSuccess } from '../utils/response';
import * as auditService from '../services/audit.service';

export const getAuditLogs = asyncHandler(async (req: Request, res: Response) => {
  const result = await auditService.getAuditLogs(req.query as any);
  return sendSuccess(
    res,
    result.data,
    'Audit logs retrieved successfully',
    result.meta
  );
});
