import { Router } from 'express';
import { loginController, getMeController } from '../controllers/auth.controller';
import { validate } from '../middlewares/validation.middleware';
import { loginSchema } from '../validators/auth.validator';
import { authenticate } from '../middlewares/auth.middleware';

const router = Router();

// Public routes
router.post('/login', validate(loginSchema), loginController);

// Protected routes
router.get('/me', authenticate, getMeController);

export default router;
