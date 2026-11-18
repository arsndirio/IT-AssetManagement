import { Request, Response, NextFunction } from 'express';
import { sendSuccess, sendError } from '../utils/response';
import * as assetService from '../services/asset.service';
import multer from 'multer';
import path from 'path';
import fs from 'fs';

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '../../uploads/assets');
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, `asset-${uniqueSuffix}${path.extname(file.originalname)}`);
  }
});

export const upload = multer({ 
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.match(/^image\/(jpg|jpeg|png)$/)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, JPEG, and PNG images are allowed'));
    }
  }
});

export const getAll = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await assetService.getAll(req.query);
    return sendSuccess(res, result.data, 'Assets retrieved successfully', result.meta);
  } catch (error) {
    return next(error);
  }
};

export const getById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await assetService.getById(req.params.id);
    return sendSuccess(res, data);
  } catch (error: any) {
    return sendError(res, 'NOT_FOUND', error.message, 404);
  }
};

export const create = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const createdBy = (req as any).user?.userId || 'SYSTEM';
    const data = await assetService.create(req.body, createdBy);
    return sendSuccess(res, data, 'Asset created successfully', undefined, 201);
  } catch (error: any) {
    return sendError(res, 'BAD_REQUEST', error.message, 400);
  }
};

export const update = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await assetService.update(req.params.id, req.body);
    return sendSuccess(res, data, 'Asset updated successfully');
  } catch (error: any) {
    return sendError(res, 'BAD_REQUEST', error.message, 400);
  }
};

export const remove = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await assetService.remove(req.params.id);
    return sendSuccess(res, null, 'Asset deleted successfully');
  } catch (error: any) {
    if (error.message?.startsWith('CONFLICT:')) return sendError(res, 'CONFLICT', error.message.replace('CONFLICT: ', ''), 409);
    if (error.message?.startsWith('NOT_FOUND:')) return sendError(res, 'NOT_FOUND', error.message.replace('NOT_FOUND: ', ''), 404);
    return sendError(res, 'BAD_REQUEST', error.message, 400);
  }
};

export const uploadPhoto = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.file) {
      return sendError(res, 'BAD_REQUEST', 'No photo uploaded', 400);
    }
    const photoUrl = `/uploads/assets/${req.file.filename}`;
    const data = await assetService.updatePhoto(req.params.id, photoUrl);
    return sendSuccess(res, data, 'Photo uploaded successfully');
  } catch (error: any) {
    return sendError(res, 'BAD_REQUEST', error.message, 400);
  }
};

export const updateStatus = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await assetService.updateStatus(req.params.id, req.body.status);
    return sendSuccess(res, data, 'Status updated successfully');
  } catch (error: any) {
    return sendError(res, 'BAD_REQUEST', error.message, 400);
  }
};

export const assignAssetHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const assignedBy = (req as any).user?.userId || 'SYSTEM';
    const { employeeId, notes } = req.body;
    const data = await assetService.assignAsset(req.params.id, employeeId, assignedBy, notes);
    return sendSuccess(res, data, 'Asset assigned successfully');
  } catch (error: any) {
    if (error.message?.startsWith('CONFLICT:')) return sendError(res, 'CONFLICT', error.message.replace('CONFLICT: ', ''), 409);
    if (error.message?.startsWith('NOT_FOUND:')) return sendError(res, 'NOT_FOUND', error.message.replace('NOT_FOUND: ', ''), 404);
    return sendError(res, 'BAD_REQUEST', error.message, 400);
  }
};

export const returnAssetHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { notes } = req.body;
    const data = await assetService.returnAsset(req.params.id, notes);
    return sendSuccess(res, data, 'Asset returned successfully');
  } catch (error: any) {
    if (error.message?.startsWith('CONFLICT:')) return sendError(res, 'CONFLICT', error.message.replace('CONFLICT: ', ''), 409);
    if (error.message?.startsWith('NOT_FOUND:')) return sendError(res, 'NOT_FOUND', error.message.replace('NOT_FOUND: ', ''), 404);
    return sendError(res, 'BAD_REQUEST', error.message, 400);
  }
};

export const startMaintenance = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await assetService.startMaintenance(req.params.id, req.body, (req as any).user?.userId || 'SYSTEM');
    return sendSuccess(res, data, 'Asset maintenance started successfully');
  } catch (error: any) {
    if (error.message?.startsWith('CONFLICT:')) return sendError(res, 'CONFLICT', error.message.replace('CONFLICT: ', ''), 409);
    if (error.message?.startsWith('NOT_FOUND:')) return sendError(res, 'NOT_FOUND', error.message.replace('NOT_FOUND: ', ''), 404);
    return sendError(res, 'BAD_REQUEST', error.message, 400);
  }
};

export const completeMaintenance = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const assetId = req.params.id;
    const data = req.body;
    const actor = (req as any).user?.userId || 'SYSTEM';
    const result = await assetService.completeMaintenance(assetId, data, actor);
    return sendSuccess(res, result, 'Asset maintenance completed successfully');
  } catch (error: any) {
    if (error.message?.startsWith('CONFLICT:')) return sendError(res, 'CONFLICT', error.message.replace('CONFLICT: ', ''), 409);
    if (error.message?.startsWith('NOT_FOUND:')) return sendError(res, 'NOT_FOUND', error.message.replace('NOT_FOUND: ', ''), 404);
    if (error.message?.startsWith('BAD_REQUEST:')) return sendError(res, 'BAD_REQUEST', error.message.replace('BAD_REQUEST: ', ''), 400);
    return sendError(res, 'BAD_REQUEST', error.message ?? 'Error completing maintenance', 400);
  }
};

export const transferAssetHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actorId = (req as any).user?.userId || 'SYSTEM';
    const { newEmployeeId, reason } = req.body;
    if (!newEmployeeId) {
      return sendError(res, 'BAD_REQUEST', 'newEmployeeId is required', 400);
    }
    const data = await assetService.transferAsset(req.params.id, newEmployeeId, actorId, reason);
    return sendSuccess(res, data, 'Asset transferred successfully');
  } catch (error: any) {
    if (error.message?.startsWith('CONFLICT:')) return sendError(res, 'CONFLICT', error.message.replace('CONFLICT: ', ''), 409);
    if (error.message?.startsWith('NOT_FOUND:')) return sendError(res, 'NOT_FOUND', error.message.replace('NOT_FOUND: ', ''), 404);
    return sendError(res, 'BAD_REQUEST', error.message, 400);
  }
};
