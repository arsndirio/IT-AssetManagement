import { Router } from 'express';
import { authenticate } from '../middlewares/auth.middleware';
import { requireRole } from '../middlewares/role.guard';
import { validate } from '../middlewares/validation.middleware';
import { createUserSchema, updateUserSchema, resetPasswordSchema } from '../validators/user.validator';
import * as userCtrl from '../controllers/user.controller';

const router = Router();

router.get('/', authenticate, requireRole(['ADMIN']), userCtrl.getUsers);
router.get('/roles', authenticate, requireRole(['ADMIN']), userCtrl.getRoles);
router.post('/', authenticate, requireRole(['ADMIN']), validate(createUserSchema), userCtrl.createUser);
router.put('/:id', authenticate, requireRole(['ADMIN']), validate(updateUserSchema), userCtrl.updateUser);
router.delete('/:id', authenticate, requireRole(['ADMIN']), userCtrl.deleteUser);
router.patch('/:id/reset-password', authenticate, requireRole(['ADMIN']), validate(resetPasswordSchema), userCtrl.resetPassword);

export default router;
