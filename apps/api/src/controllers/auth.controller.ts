import { Request, Response } from 'express';
import { login, getProfile } from '../services/auth.service';
import { sendSuccess } from '../utils/response';
import { asyncHandler } from '../utils/async-handler';
import { AppError } from '../utils/app-error';
import { LoginInput } from '../validators/auth.validator';

export const loginController = asyncHandler(async (req: Request, res: Response) => {
  console.log('[DEBUG] Login request received for email:', req.body.email);
  const { email, password } = req.body as LoginInput;
  const result = await login(email, password);

  return sendSuccess(res, result, 'Login successful');
});

export const getMeController = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user?.userId;
  if (!userId) {
    throw new AppError(401, 'UNAUTHORIZED', 'User ID not found in token');
  }

  const user = await getProfile(userId);
  return sendSuccess(res, user);
});
