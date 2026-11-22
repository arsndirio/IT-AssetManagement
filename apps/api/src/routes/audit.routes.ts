import { Router } from 'express';
import { authenticate } from '../middlewares/auth.middleware';
import { requireRole } from '../middlewares/role.guard';
import { validateQuery } from '../middlewares/validation.middleware';
import { auditQuerySchema } from '../validators/audit.validator';
import * as auditCtrl from '../controllers/audit.controller';

const router = Router();

// Append-only read endpoint (khusus ADMIN; tidak ada POST/PUT/PATCH/DELETE)
router.get(
  '/',
  authenticate,
  requireRole(['ADMIN']),
  validateQuery(auditQuerySchema),
  auditCtrl.getAuditLogs
);

export default router;
