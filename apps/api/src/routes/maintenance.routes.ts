import { Router } from 'express';
import * as maintenanceController from '../controllers/maintenance.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { requireRole } from '../middlewares/role.guard';

const router = Router();

router.use(authenticate);

router.get('/', requireRole(['ADMIN', 'IT_STAFF']), maintenanceController.getAll);
router.get('/stats', requireRole(['ADMIN', 'IT_STAFF']), maintenanceController.getStats);
router.post('/:id/complete', requireRole(['ADMIN', 'IT_STAFF']), maintenanceController.completeMaintenance);
router.delete('/:id', requireRole(['ADMIN']), maintenanceController.remove);

export default router;
