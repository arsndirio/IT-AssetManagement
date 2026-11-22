import { Router } from 'express';
import authRoutes from './auth.routes';
import masterDataRoutes from './master-data.routes';
import userRoutes from './user.routes';
import assetRoutes from './asset.routes';
import employeeRoutes from './employee.routes';
import dashboardRoutes from './dashboard.routes';
import employeePortalRoutes from './employee-portal.routes';
import maintenanceRoutes from './maintenance.routes';
import auditRoutes from './audit.routes';
import reportRoutes from './report.routes';

const router = Router();

// Health check
router.get('/health', (_req, res) => {
  res.json({
    status: 'OK',
    message: 'Server is running',
    timestamp: new Date().toISOString(),
  });
});

// Register Routes
router.use('/auth', authRoutes);
router.use('/master-data', masterDataRoutes);
router.use('/users', userRoutes);
router.use('/assets', assetRoutes);
router.use('/employees', employeeRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/portal', employeePortalRoutes);
router.use('/maintenance', maintenanceRoutes);
router.use('/audit-logs', auditRoutes);
router.use('/reports', reportRoutes);

export default router;
