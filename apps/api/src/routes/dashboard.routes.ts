import { Router } from 'express';
import * as dashboardController from '../controllers/dashboard.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { requireRole } from '../middlewares/role.guard';

const router = Router();

router.use(authenticate);
router.get('/stats', requireRole(['ADMIN', 'IT_STAFF']), dashboardController.getStats);

export default router;
