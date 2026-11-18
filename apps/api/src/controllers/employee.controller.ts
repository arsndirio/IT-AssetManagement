import { Request, Response, NextFunction } from 'express';
import { sendSuccess, sendError } from '../utils/response';
import * as employeeService from '../services/employee.service';

export const getEmployees = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await employeeService.getAllEmployees();
    return sendSuccess(res, data);
  } catch (error: any) {
    return sendError(res, 'INTERNAL_ERROR', error.message, 500);
  }
};

export const createEmployee = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await employeeService.createEmployee(req.body);
    return sendSuccess(res, data, 'Employee created successfully', undefined, 201);
  } catch (error: any) {
    return sendError(res, 'BAD_REQUEST', error.message, 400);
  }
};

export const updateEmployee = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await employeeService.updateEmployee(req.params.id, req.body);
    return sendSuccess(res, data, 'Employee updated successfully');
  } catch (error: any) {
    return sendError(res, 'BAD_REQUEST', error.message, 400);
  }
};

export const deleteEmployee = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await employeeService.deleteEmployee(req.params.id);
    return sendSuccess(res, null, 'Employee deleted successfully');
  } catch (error: any) {
    return sendError(res, 'BAD_REQUEST', error.message, 400);
  }
};
