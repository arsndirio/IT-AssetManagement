import { Request, Response } from 'express';
import { sendSuccess } from '../utils/response';
import { asyncHandler } from '../utils/async-handler';
import * as masterDataService from '../services/master-data.service';
import { AuditContext, getAuditContext } from '../services/audit.service';

const getAll = (serviceFn: () => Promise<any>) =>
  asyncHandler(async (_req: Request, res: Response) => {
    const data = await serviceFn();
    return sendSuccess(res, data);
  });

const create = (serviceFn: (data: any, auditCtx?: AuditContext) => Promise<any>) =>
  asyncHandler(async (req: Request, res: Response) => {
    const result = await serviceFn(req.body, getAuditContext(req));
    return sendSuccess(res, result, 'Data created successfully', undefined, 201);
  });

const update = (serviceFn: (id: string, data: any, auditCtx?: AuditContext) => Promise<any>) =>
  asyncHandler(async (req: Request, res: Response) => {
    const result = await serviceFn(req.params.id, req.body, getAuditContext(req));
    return sendSuccess(res, result, 'Data updated successfully');
  });

const remove = (serviceFn: (id: string, auditCtx?: AuditContext) => Promise<any>) =>
  asyncHandler(async (req: Request, res: Response) => {
    await serviceFn(req.params.id, getAuditContext(req));
    return sendSuccess(res, null, 'Data deleted successfully');
  });

// Department Controllers
export const getDepartments = getAll(masterDataService.getDepartments);
export const createDepartment = create(masterDataService.createDepartment);
export const updateDepartment = update(masterDataService.updateDepartment);
export const deleteDepartment = remove(masterDataService.deleteDepartment);

// Location Controllers
export const getLocations = getAll(masterDataService.getLocations);
export const createLocation = create(masterDataService.createLocation);
export const updateLocation = update(masterDataService.updateLocation);
export const deleteLocation = remove(masterDataService.deleteLocation);

// Category Controllers
export const getCategories = getAll(masterDataService.getCategories);
export const createCategory = create(masterDataService.createCategory);
export const updateCategory = update(masterDataService.updateCategory);
export const deleteCategory = remove(masterDataService.deleteCategory);

// Brand Controllers
export const getBrands = getAll(masterDataService.getBrands);
export const createBrand = create(masterDataService.createBrand);
export const updateBrand = update(masterDataService.updateBrand);
export const deleteBrand = remove(masterDataService.deleteBrand);

// Vendor Controllers
export const getVendors = getAll(masterDataService.getVendors);
export const createVendor = create(masterDataService.createVendor);
export const updateVendor = update(masterDataService.updateVendor);
export const deleteVendor = remove(masterDataService.deleteVendor);
