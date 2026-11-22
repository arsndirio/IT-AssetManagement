import { Request, Response } from 'express';
import { asyncHandler } from '../utils/async-handler';
import { getAuditContext } from '../services/audit.service';
import * as reportService from '../services/report.service';
import { ReportQueryInput } from '../validators/report.validator';

export const exportAssetsReport = asyncHandler(async (req: Request, res: Response) => {
  const result = await reportService.exportAssetsReport(
    req.query as unknown as ReportQueryInput,
    getAuditContext(req)
  );

  res.setHeader('Content-Type', result.mimeType);
  res.setHeader('Content-Disposition', `attachment; filename="${result.fileName}"`);
  res.setHeader('X-Row-Count', String(result.rowCount));

  return res.status(200).send(result.buffer);
});
