import { Router } from 'express';
import { authenticate } from '../middlewares/auth.middleware';
import { requireRole } from '../middlewares/role.guard';
import { validateQuery } from '../middlewares/validation.middleware';
import { reportPreviewQuerySchema, reportQuerySchema } from '../validators/report.validator';
import * as reportCtrl from '../controllers/report.controller';

const router = Router();

router.use(authenticate);

router.get(
  '/assets/preview',
  requireRole(['ADMIN', 'IT_STAFF']),
  validateQuery(reportPreviewQuerySchema),
  reportCtrl.previewAssetsReport
);

router.get(
  '/assets',
  requireRole(['ADMIN', 'IT_STAFF']),
  validateQuery(reportQuerySchema),
  reportCtrl.exportAssetsReport
);

export default router;
