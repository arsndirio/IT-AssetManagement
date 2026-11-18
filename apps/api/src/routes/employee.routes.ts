import { Router } from 'express';
import { authenticate } from '../middlewares/auth.middleware';
import { authorize } from '../middlewares/rbac.middleware';
import { validate } from '../middlewares/validation.middleware';
import { createEmployeeSchema, updateEmployeeSchema } from '../validators/employee.validator';
import * as employeeCtrl from '../controllers/employee.controller';

const router = Router();

router.use(authenticate);

router.get('/', employeeCtrl.getEmployees);
router.post('/', authorize('ADMIN', 'IT_STAFF'), validate(createEmployeeSchema), employeeCtrl.createEmployee);
router.put('/:id', authorize('ADMIN', 'IT_STAFF'), validate(updateEmployeeSchema), employeeCtrl.updateEmployee);
router.delete('/:id', authorize('ADMIN'), employeeCtrl.deleteEmployee);

export default router;
