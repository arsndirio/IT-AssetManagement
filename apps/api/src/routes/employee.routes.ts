import { Router } from 'express';
import { authenticate } from '../middlewares/auth.middleware';
import { requireRole } from '../middlewares/role.guard';
import { validate } from '../middlewares/validation.middleware';
import { createEmployeeSchema, updateEmployeeSchema } from '../validators/employee.validator';
import * as employeeCtrl from '../controllers/employee.controller';

const router = Router();

router.use(authenticate);

router.get('/', requireRole(['ADMIN', 'IT_STAFF']), employeeCtrl.getEmployees);
router.post('/', requireRole(['ADMIN', 'IT_STAFF']), validate(createEmployeeSchema), employeeCtrl.createEmployee);
router.put('/:id', requireRole(['ADMIN', 'IT_STAFF']), validate(updateEmployeeSchema), employeeCtrl.updateEmployee);
router.delete('/:id', requireRole(['ADMIN']), employeeCtrl.deleteEmployee);

export default router;
