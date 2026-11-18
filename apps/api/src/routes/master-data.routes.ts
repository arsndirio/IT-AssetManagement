import { Router } from 'express';
import { authenticate } from '../middlewares/auth.middleware';
import { requireRole } from '../middlewares/role.guard';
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
router.get('/departments', authenticate, requireRole(['ADMIN', 'IT_STAFF']), masterDataCtrl.getDepartments);
router.post('/departments', authenticate, requireRole(['ADMIN']), validate(createDepartmentSchema), masterDataCtrl.createDepartment);
router.put('/departments/:id', authenticate, requireRole(['ADMIN']), validate(updateDepartmentSchema), masterDataCtrl.updateDepartment);
router.delete('/departments/:id', authenticate, requireRole(['ADMIN']), masterDataCtrl.deleteDepartment);

// Locations
router.get('/locations', authenticate, requireRole(['ADMIN', 'IT_STAFF']), masterDataCtrl.getLocations);
router.post('/locations', authenticate, requireRole(['ADMIN']), validate(createLocationSchema), masterDataCtrl.createLocation);
router.put('/locations/:id', authenticate, requireRole(['ADMIN']), validate(updateLocationSchema), masterDataCtrl.updateLocation);
router.delete('/locations/:id', authenticate, requireRole(['ADMIN']), masterDataCtrl.deleteLocation);

// Categories
router.get('/categories', authenticate, requireRole(['ADMIN', 'IT_STAFF']), masterDataCtrl.getCategories);
router.post('/categories', authenticate, requireRole(['ADMIN']), validate(createCategorySchema), masterDataCtrl.createCategory);
router.put('/categories/:id', authenticate, requireRole(['ADMIN']), validate(updateCategorySchema), masterDataCtrl.updateCategory);
router.delete('/categories/:id', authenticate, requireRole(['ADMIN']), masterDataCtrl.deleteCategory);

// Brands
router.get('/brands', authenticate, requireRole(['ADMIN', 'IT_STAFF']), masterDataCtrl.getBrands);
router.post('/brands', authenticate, requireRole(['ADMIN']), validate(createBrandSchema), masterDataCtrl.createBrand);
router.put('/brands/:id', authenticate, requireRole(['ADMIN']), validate(updateBrandSchema), masterDataCtrl.updateBrand);
router.delete('/brands/:id', authenticate, requireRole(['ADMIN']), masterDataCtrl.deleteBrand);

// Vendors
router.get('/vendors', authenticate, requireRole(['ADMIN', 'IT_STAFF']), masterDataCtrl.getVendors);
router.post('/vendors', authenticate, requireRole(['ADMIN']), validate(createVendorSchema), masterDataCtrl.createVendor);
router.put('/vendors/:id', authenticate, requireRole(['ADMIN']), validate(updateVendorSchema), masterDataCtrl.updateVendor);
router.delete('/vendors/:id', authenticate, requireRole(['ADMIN']), masterDataCtrl.deleteVendor);

export default router;
