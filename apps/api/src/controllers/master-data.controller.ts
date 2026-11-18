import { Request, Response } from 'express';
import { sendSuccess, sendError } from '../utils/response';
import * as masterDataService from '../services/master-data.service';

// Helper untuk GET ALL
const getAll = async (serviceFn: () => Promise<any>, res: Response) => {
  try {
    const data = await serviceFn();
    return sendSuccess(res, data);
  } catch (error: any) {
    return sendError(res, 'INTERNAL_ERROR', error.message, 500);
  }
};

// Helper untuk CREATE
const create = async (serviceFn: (data: any) => Promise<any>, data: any, res: Response) => {
  try {
    const result = await serviceFn(data);
    return sendSuccess(res, result, 'Data created successfully', undefined, 201);
  } catch (error: any) {
    return sendError(res, 'INTERNAL_ERROR', error.message, 500);
  }
};

// Helper untuk UPDATE
const update = async (serviceFn: (id: string, data: any) => Promise<any>, id: string, data: any, res: Response) => {
  try {
    const result = await serviceFn(id, data);
    return sendSuccess(res, result, 'Data updated successfully');
  } catch (error: any) {
    if (error.code === 'P2025') return sendError(res, 'NOT_FOUND', 'Data not found', 404);
    return sendError(res, 'INTERNAL_ERROR', error.message, 500);
  }
};

// Helper untuk DELETE
const remove = async (serviceFn: (id: string) => Promise<any>, id: string, res: Response) => {
  try {
    await serviceFn(id);
    return sendSuccess(res, null, 'Data deleted successfully');
  } catch (error: any) {
    if (error.code === 'P2025') return sendError(res, 'NOT_FOUND', 'Data not found', 404);
    return sendError(res, 'INTERNAL_ERROR', error.message, 500);
  }
};

// Department Controllers
export const getDepartments = (_req: Request, res: Response) => getAll(masterDataService.getDepartments, res);
export const createDepartment = (req: Request, res: Response) => create(masterDataService.createDepartment, req.body, res);
export const updateDepartment = (req: Request, res: Response) => update(masterDataService.updateDepartment, req.params.id, req.body, res);
export const deleteDepartment = (req: Request, res: Response) => remove(masterDataService.deleteDepartment, req.params.id, res);

// Location Controllers
export const getLocations = (_req: Request, res: Response) => getAll(masterDataService.getLocations, res);
export const createLocation = (req: Request, res: Response) => create(masterDataService.createLocation, req.body, res);
export const updateLocation = (req: Request, res: Response) => update(masterDataService.updateLocation, req.params.id, req.body, res);
export const deleteLocation = (req: Request, res: Response) => remove(masterDataService.deleteLocation, req.params.id, res);

// Category Controllers
export const getCategories = (_req: Request, res: Response) => getAll(masterDataService.getCategories, res);
export const createCategory = (req: Request, res: Response) => create(masterDataService.createCategory, req.body, res);
export const updateCategory = (req: Request, res: Response) => update(masterDataService.updateCategory, req.params.id, req.body, res);
export const deleteCategory = (req: Request, res: Response) => remove(masterDataService.deleteCategory, req.params.id, res);

// Brand Controllers
export const getBrands = (_req: Request, res: Response) => getAll(masterDataService.getBrands, res);
export const createBrand = (req: Request, res: Response) => create(masterDataService.createBrand, req.body, res);
export const updateBrand = (req: Request, res: Response) => update(masterDataService.updateBrand, req.params.id, req.body, res);
export const deleteBrand = (req: Request, res: Response) => remove(masterDataService.deleteBrand, req.params.id, res);

// Vendor Controllers
export const getVendors = (_req: Request, res: Response) => getAll(masterDataService.getVendors, res);
export const createVendor = (req: Request, res: Response) => create(masterDataService.createVendor, req.body, res);
export const updateVendor = (req: Request, res: Response) => update(masterDataService.updateVendor, req.params.id, req.body, res);
export const deleteVendor = (req: Request, res: Response) => remove(masterDataService.deleteVendor, req.params.id, res);
