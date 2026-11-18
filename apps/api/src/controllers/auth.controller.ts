import { Request, Response } from 'express';
import { login, getProfile } from '../services/auth.service';
import { sendSuccess, sendError } from '../utils/response';
import { LoginInput } from '../validators/auth.validator';

export const loginController = async (req: Request, res: Response) => {
  try {
    console.log('[DEBUG] Login request received for email:', req.body.email);
    const { email, password } = req.body as LoginInput;
    const result = await login(email, password);
    
    return sendSuccess(res, result, 'Login successful');
  } catch (error: any) {
    return sendError(res, 'AUTH_ERROR', error.message, 401);
  }
};

export const getMeController = async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      return sendError(res, 'UNAUTHORIZED', 'User ID not found in token', 401);
    }

    const user = await getProfile(userId);
    return sendSuccess(res, user);
  } catch (error: any) {
    return sendError(res, 'INTERNAL_ERROR', error.message, 500);
  }
};
