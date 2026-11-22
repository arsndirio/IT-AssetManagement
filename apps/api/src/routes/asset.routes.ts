import { NextFunction, Request, Response, Router } from 'express';
import * as assetController from '../controllers/asset.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { requireRole } from '../middlewares/role.guard';
import { validate, validateQuery } from '../middlewares/validation.middleware';
import { assetQuerySchema, createAssetSchema, updateAssetSchema, lifecycleReasonSchema, assignAssetSchema, returnAssetSchema, startMaintenanceSchema, completeMaintenanceSchema, transferAssetSchema } from '../validators/asset.validator';

const router = Router();

const captureSubmittedAssetTag = (req: Request, res: Response, next: NextFunction) => {
  if (req.body && Object.prototype.hasOwnProperty.call(req.body, 'assetTag')) {
    res.locals.submittedAssetTag = req.body.assetTag;
  }
  next();
};

router.use(authenticate);

router.get('/', requireRole(['ADMIN', 'IT_STAFF']), validateQuery(assetQuerySchema), assetController.getAll);
router.get('/:id/qr.png', requireRole(['ADMIN', 'IT_STAFF']), assetController.getQrPng);
router.get('/:id/photo', requireRole(['ADMIN', 'IT_STAFF', 'EMPLOYEE']), assetController.getPhoto);
router.get('/:id', requireRole(['ADMIN', 'IT_STAFF']), assetController.getById);

router.post('/', requireRole(['ADMIN', 'IT_STAFF']), validate(createAssetSchema), assetController.create);
router.put('/:id', requireRole(['ADMIN', 'IT_STAFF']), captureSubmittedAssetTag, validate(updateAssetSchema), assetController.update);
router.delete('/:id', requireRole(['ADMIN']), assetController.remove);

router.post('/:id/photo', requireRole(['ADMIN', 'IT_STAFF']), assetController.upload.single('photo'), assetController.uploadPhoto);

router.post('/:id/assign', requireRole(['ADMIN', 'IT_STAFF']), validate(assignAssetSchema), assetController.assignAssetHandler);
router.post('/:id/return', requireRole(['ADMIN', 'IT_STAFF']), validate(returnAssetSchema), assetController.returnAssetHandler);
router.post('/:id/mark-damaged', requireRole(['ADMIN', 'IT_STAFF']), validate(lifecycleReasonSchema), assetController.markDamagedHandler);
router.post('/:id/mark-lost', requireRole(['ADMIN', 'IT_STAFF']), validate(lifecycleReasonSchema), assetController.markLostHandler);
router.post('/:id/restore', requireRole(['ADMIN', 'IT_STAFF']), validate(lifecycleReasonSchema), assetController.restoreAssetHandler);
router.post('/:id/retire', requireRole(['ADMIN']), validate(lifecycleReasonSchema), assetController.retireAssetHandler);

router.post('/:id/maintenance/start', requireRole(['ADMIN', 'IT_STAFF']), validate(startMaintenanceSchema), assetController.startMaintenance);
router.post('/:id/maintenance/complete', requireRole(['ADMIN', 'IT_STAFF']), validate(completeMaintenanceSchema), assetController.completeMaintenance);

router.post('/:id/transfer', requireRole(['ADMIN', 'IT_STAFF']), validate(transferAssetSchema), assetController.transferAssetHandler);

export default router;
