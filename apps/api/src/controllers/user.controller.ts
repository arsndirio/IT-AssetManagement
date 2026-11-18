import { Request, Response } from 'express';
import { sendSuccess, sendError } from '../utils/response';
import * as userService from '../services/user.service';

export const getUsers = async (_req: Request, res: Response) => {
  try {
    const data = await userService.getUsers();
    return sendSuccess(res, data);
  } catch (error: any) {
    return sendError(res, 'INTERNAL_ERROR', error.message, 500);
  }
};

export const getRoles = async (_req: Request, res: Response) => {
  try {
    const data = await userService.getRoles();
    return sendSuccess(res, data);
  } catch (error: any) {
    return sendError(res, 'INTERNAL_ERROR', error.message, 500);
  }
};

export const createUser = async (req: Request, res: Response) => {
  try {
    const result = await userService.createUser(req.body);
    return sendSuccess(res, result, 'User created successfully', undefined, 201);
  } catch (error: any) {
    if (error.code === 'P2002') return sendError(res, 'CONFLICT', 'Email already exists', 409);
    return sendError(res, 'INTERNAL_ERROR', error.message, 500);
  }
};

export const updateUser = async (req: Request, res: Response) => {
  try {
    const result = await userService.updateUser(req.params.id, req.body);
    return sendSuccess(res, result, 'User updated successfully');
  } catch (error: any) {
    if (error.code === 'P2025') return sendError(res, 'NOT_FOUND', 'User not found', 404);
    return sendError(res, 'INTERNAL_ERROR', error.message, 500);
  }
};

export const deleteUser = async (req: Request, res: Response) => {
  try {
    await userService.deleteUser(req.params.id);
    return sendSuccess(res, null, 'User deleted successfully');
  } catch (error: any) {
    if (error.code === 'P2025') return sendError(res, 'NOT_FOUND', 'User not found', 404);
    return sendError(res, 'INTERNAL_ERROR', error.message, 500);
  }
};

export const resetPassword = async (req: Request, res: Response) => {
  try {
    await userService.resetPassword(req.params.id, req.body.password);
    return sendSuccess(res, null, 'Password reset successfully');
  } catch (error: any) {
    if (error.code === 'P2025') return sendError(res, 'NOT_FOUND', 'User not found', 404);
    return sendError(res, 'INTERNAL_ERROR', error.message, 500);
  }
};
