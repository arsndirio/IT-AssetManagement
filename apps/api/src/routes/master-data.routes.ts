import { Router } from 'express';
import { authenticate } from '../middlewares/auth.middleware';
import { authorize } from '../middlewares/rbac.middleware';
import { validate } from '../middlewares/validation.middleware';
import { 
  createDepartmentSchema, updateDepartmentSchema,
  createLocationSchema, updateLocationSchema,
  createCategorySchema, updateCategorySchema,
  createBrandSchema, updateBrandSchema,
  createVendorSchema, updateVendorSchema
} from '../validators/master-data.validator';
import * as masterDataCtrl from '../controllers/master-data.controller';

const router = Router();

// Departments
router.get('/departments', authenticate, masterDataCtrl.getDepartments);
router.post('/departments', authenticate, authorize('ADMIN'), validate(createDepartmentSchema), masterDataCtrl.createDepartment);
router.put('/departments/:id', authenticate, authorize('ADMIN'), validate(updateDepartmentSchema), masterDataCtrl.updateDepartment);
router.delete('/departments/:id', authenticate, authorize('ADMIN'), masterDataCtrl.deleteDepartment);

// Locations
router.get('/locations', authenticate, masterDataCtrl.getLocations);
router.post('/locations', authenticate, authorize('ADMIN'), validate(createLocationSchema), masterDataCtrl.createLocation);
router.put('/locations/:id', authenticate, authorize('ADMIN'), validate(updateLocationSchema), masterDataCtrl.updateLocation);
router.delete('/locations/:id', authenticate, authorize('ADMIN'), masterDataCtrl.deleteLocation);

// Categories
router.get('/categories', authenticate, masterDataCtrl.getCategories);
router.post('/categories', authenticate, authorize('ADMIN'), validate(createCategorySchema), masterDataCtrl.createCategory);
router.put('/categories/:id', authenticate, authorize('ADMIN'), validate(updateCategorySchema), masterDataCtrl.updateCategory);
router.delete('/categories/:id', authenticate, authorize('ADMIN'), masterDataCtrl.deleteCategory);

// Brands
router.get('/brands', authenticate, masterDataCtrl.getBrands);
router.post('/brands', authenticate, authorize('ADMIN'), validate(createBrandSchema), masterDataCtrl.createBrand);
router.put('/brands/:id', authenticate, authorize('ADMIN'), validate(updateBrandSchema), masterDataCtrl.updateBrand);
router.delete('/brands/:id', authenticate, authorize('ADMIN'), masterDataCtrl.deleteBrand);

// Vendors
router.get('/vendors', authenticate, masterDataCtrl.getVendors);
router.post('/vendors', authenticate, authorize('ADMIN'), validate(createVendorSchema), masterDataCtrl.createVendor);
router.put('/vendors/:id', authenticate, authorize('ADMIN'), validate(updateVendorSchema), masterDataCtrl.updateVendor);
router.delete('/vendors/:id', authenticate, authorize('ADMIN'), masterDataCtrl.deleteVendor);

export default router;
