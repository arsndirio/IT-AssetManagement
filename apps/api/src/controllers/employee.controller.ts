import { Request, Response } from 'express';
import { sendSuccess } from '../utils/response';
import { asyncHandler } from '../utils/async-handler';
import * as employeeService from '../services/employee.service';
import { getAuditContext } from '../services/audit.service';

export const getEmployees = asyncHandler(async (_req: Request, res: Response) => {
  const data = await employeeService.getAllEmployees();
  return sendSuccess(res, data);
});

export const createEmployee = asyncHandler(async (req: Request, res: Response) => {
  const data = await employeeService.createEmployee(req.body, getAuditContext(req));
  return sendSuccess(res, data, 'Employee created successfully', undefined, 201);
});

export const updateEmployee = asyncHandler(async (req: Request, res: Response) => {
  const data = await employeeService.updateEmployee(req.params.id, req.body, getAuditContext(req));
  return sendSuccess(res, data, 'Employee updated successfully');
});

export const deleteEmployee = asyncHandler(async (req: Request, res: Response) => {
  await employeeService.deleteEmployee(req.params.id, getAuditContext(req));
  return sendSuccess(res, null, 'Employee deleted successfully');
});
