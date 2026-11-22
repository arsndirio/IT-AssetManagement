import { Request, Response } from 'express';
import { sendSuccess } from '../utils/response';
import { asyncHandler } from '../utils/async-handler';
import * as userService from '../services/user.service';
import { getAuditContext } from '../services/audit.service';

export const getUsers = asyncHandler(async (_req: Request, res: Response) => {
  const data = await userService.getUsers();
  return sendSuccess(res, data);
});

export const getRoles = asyncHandler(async (_req: Request, res: Response) => {
  const data = await userService.getRoles();
  return sendSuccess(res, data);
});

export const createUser = asyncHandler(async (req: Request, res: Response) => {
  const result = await userService.createUser(req.body, getAuditContext(req));
  return sendSuccess(res, result, 'User created successfully', undefined, 201);
});

export const updateUser = asyncHandler(async (req: Request, res: Response) => {
  const result = await userService.updateUser(req.params.id, req.body, getAuditContext(req));
  return sendSuccess(res, result, 'User updated successfully');
});

export const deleteUser = asyncHandler(async (req: Request, res: Response) => {
  await userService.deleteUser(req.params.id, getAuditContext(req));
  return sendSuccess(res, null, 'User deleted successfully');
});

export const resetPassword = asyncHandler(async (req: Request, res: Response) => {
  await userService.resetPassword(req.params.id, req.body.password, getAuditContext(req));
  return sendSuccess(res, null, 'Password reset successfully');
});
