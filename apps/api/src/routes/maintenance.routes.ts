import { Router } from 'express';
import * as maintenanceController from '../controllers/maintenance.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { requireRole } from '../middlewares/role.guard';
import { validate } from '../middlewares/validation.middleware';
import { completeMaintenanceSchema, lifecycleReasonSchema, processPendingMaintenanceSchema } from '../validators/asset.validator';

const router = Router();

router.use(authenticate);

router.get('/', requireRole(['ADMIN', 'IT_STAFF']), maintenanceController.getAll);
router.get('/stats', requireRole(['ADMIN', 'IT_STAFF']), maintenanceController.getStats);
router.post('/:id/start', requireRole(['ADMIN', 'IT_STAFF']), validate(processPendingMaintenanceSchema), maintenanceController.startPendingMaintenance);
router.post('/:id/mark-damaged', requireRole(['ADMIN', 'IT_STAFF']), validate(lifecycleReasonSchema), maintenanceController.markPendingDamaged);
router.post('/:id/complete', requireRole(['ADMIN', 'IT_STAFF']), validate(completeMaintenanceSchema), maintenanceController.completeMaintenance);
router.post('/:id/cancel', requireRole(['ADMIN', 'IT_STAFF']), validate(lifecycleReasonSchema), maintenanceController.cancelMaintenance);
router.delete('/:id', requireRole(['ADMIN']), maintenanceController.remove);

export default router;
