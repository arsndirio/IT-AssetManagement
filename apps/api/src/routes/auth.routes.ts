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
import {
  loginRateLimiter,
  logoutRateLimiter,
  refreshRateLimiter,
} from '../middlewares/rate-limit.middleware';

const router = Router();

// Public routes (protected by per-IP rate limiting)
router.post('/login', loginRateLimiter, validate(loginSchema), loginController);
router.post('/refresh', refreshRateLimiter, refreshController);
router.post('/logout', logoutRateLimiter, logoutController);

// Protected routes
router.get('/me', authenticate, getMeController);

export default router;
