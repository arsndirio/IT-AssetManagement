import { Router } from 'express';
import {
  loginController,
  refreshController,
  logoutController,
  getMeController,
} from '../controllers/auth.controller';
import { validate } from '../middlewares/validation.middleware';
import { loginSchema } from '../validators/auth.validator';
import { authenticate } from '../middlewares/auth.middleware';

const router = Router();

// Public routes
router.post('/login', validate(loginSchema), loginController);
router.post('/refresh', refreshController);
router.post('/logout', logoutController);

// Protected routes
router.get('/me', authenticate, getMeController);

export default router;
