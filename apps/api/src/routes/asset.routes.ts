import { Router } from 'express';
import * as assetController from '../controllers/asset.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { requireRole } from '../middlewares/role.guard';
import { validate } from '../middlewares/validation.middleware';
import { createAssetSchema, updateAssetSchema, updateAssetStatusSchema, assignAssetSchema, returnAssetSchema, startMaintenanceSchema, completeMaintenanceSchema, transferAssetSchema } from '../validators/asset.validator';

const router = Router();

router.use(authenticate);

router.get('/', requireRole(['ADMIN', 'IT_STAFF']), assetController.getAll);
router.get('/:id', requireRole(['ADMIN', 'IT_STAFF']), assetController.getById);

router.post('/', requireRole(['ADMIN', 'IT_STAFF']), validate(createAssetSchema), assetController.create);
router.put('/:id', requireRole(['ADMIN', 'IT_STAFF']), validate(updateAssetSchema), assetController.update);
router.delete('/:id', requireRole(['ADMIN']), assetController.remove);

router.post('/:id/photo', requireRole(['ADMIN', 'IT_STAFF']), assetController.upload.single('photo'), assetController.uploadPhoto);
router.patch('/:id/status', requireRole(['ADMIN', 'IT_STAFF']), validate(updateAssetStatusSchema), assetController.updateStatus);

router.post('/:id/assign', requireRole(['ADMIN', 'IT_STAFF']), validate(assignAssetSchema), assetController.assignAssetHandler);
router.post('/:id/return', requireRole(['ADMIN', 'IT_STAFF']), validate(returnAssetSchema), assetController.returnAssetHandler);

router.post('/:id/maintenance/start', requireRole(['ADMIN', 'IT_STAFF']), validate(startMaintenanceSchema), assetController.startMaintenance);
router.post('/:id/maintenance/complete', requireRole(['ADMIN', 'IT_STAFF']), validate(completeMaintenanceSchema), assetController.completeMaintenance);

router.post('/:id/transfer', requireRole(['ADMIN', 'IT_STAFF']), validate(transferAssetSchema), assetController.transferAssetHandler);

export default router;
