import { Request, Response } from 'express';
import { sendSuccess } from '../utils/response';
import { asyncHandler } from '../utils/async-handler';
import { AppError } from '../utils/app-error';
import * as assetService from '../services/asset.service';
import { getAuditContext } from '../services/audit.service';
import { saveAssetPhoto } from '../services/photo-storage.service';
import multer from 'multer';

export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.match(/^image\/(jpg|jpeg|png)$/)) {
      cb(null, true);
    } else {
      cb(new AppError(400, 'BAD_REQUEST', 'Hanya file gambar JPG, JPEG, dan PNG yang diizinkan') as any);
    }
  }
});

export const getAll = asyncHandler(async (req: Request, res: Response) => {
  const result = await assetService.getAll(req.query);
  return sendSuccess(res, result.data, 'Assets retrieved successfully', result.meta);
});

export const getById = asyncHandler(async (req: Request, res: Response) => {
  const data = await assetService.getById(req.params.id);
  return sendSuccess(res, data);
});

export const getQrPng = asyncHandler(async (req: Request, res: Response) => {
  const buffer = await assetService.generateAssetQrPng(req.params.id);
  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Length', String(buffer.length));
  return res.status(200).end(buffer);
});

export const getPhoto = asyncHandler(async (req: Request, res: Response) => {
  const photo = await assetService.getAssetPhotoResource(req.params.id, {
    userId: req.user?.userId,
    roleName: req.user?.roleName,
  });
  res.setHeader('Cache-Control', 'no-store');
  if (photo.kind === 'file') {
    return res.sendFile(photo.filePath);
  }
  res.setHeader('Content-Type', photo.contentType);
  return res.status(200).end(photo.buffer);
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  const createdBy = (req as any).user?.userId || 'SYSTEM';
  const data = await assetService.create(req.body, createdBy, getAuditContext(req));
  return sendSuccess(res, data, 'Asset created successfully', undefined, 201);
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  const data = await assetService.update(
    req.params.id,
    req.body,
    getAuditContext(req),
    res.locals.submittedAssetTag
  );
  return sendSuccess(res, data, 'Asset updated successfully');
});

export const remove = asyncHandler(async (req: Request, res: Response) => {
  await assetService.remove(req.params.id, getAuditContext(req));
  return sendSuccess(res, null, 'Asset deleted successfully');
});

export const uploadPhoto = asyncHandler(async (req: Request, res: Response) => {
  if (!req.file) {
    throw new AppError(400, 'BAD_REQUEST', 'Tidak ada foto yang diunggah');
  }
  const photoUrl = await saveAssetPhoto(req.file, assetService.resolveUploadRoot());
  const data = await assetService.updatePhoto(req.params.id, photoUrl, getAuditContext(req));
  return sendSuccess(res, data, 'Photo uploaded successfully');
});

export const markDamagedHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = req.user?.userId || 'SYSTEM';
  const actorRole = req.user?.roleName || '';
  const data = await assetService.markDamaged(
    req.params.id,
    req.body.reason,
    actor,
    actorRole,
    getAuditContext(req)
  );
  return sendSuccess(res, data, 'Asset marked as damaged');
});

export const markLostHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = req.user?.userId || 'SYSTEM';
  const actorRole = req.user?.roleName || '';
  const data = await assetService.markLost(
    req.params.id,
    req.body.reason,
    actor,
    actorRole,
    getAuditContext(req)
  );
  return sendSuccess(res, data, 'Asset marked as lost');
});

export const restoreAssetHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = req.user?.userId || 'SYSTEM';
  const actorRole = req.user?.roleName || '';
  const data = await assetService.restoreAsset(
    req.params.id,
    req.body.reason,
    actor,
    actorRole,
    getAuditContext(req)
  );
  return sendSuccess(res, data, 'Asset restored to available');
});

export const retireAssetHandler = asyncHandler(async (req: Request, res: Response) => {
  const actor = req.user?.userId || 'SYSTEM';
  const actorRole = req.user?.roleName || '';
  const data = await assetService.retireAsset(
    req.params.id,
    req.body.reason,
    actor,
    actorRole,
    getAuditContext(req)
  );
  return sendSuccess(res, data, 'Asset retired successfully');
});

export const assignAssetHandler = asyncHandler(async (req: Request, res: Response) => {
  const assignedBy = req.user?.userId || 'SYSTEM';
  const actorRole = req.user?.roleName || '';
  const { employeeId, notes } = req.body;
  const data = await assetService.assignAsset(
    req.params.id,
    employeeId,
    assignedBy,
    notes,
    actorRole,
    getAuditContext(req)
  );
  return sendSuccess(res, data, 'Asset assigned successfully');
});

export const returnAssetHandler = asyncHandler(async (req: Request, res: Response) => {
  const actorId = req.user?.userId || 'SYSTEM';
  const actorRole = req.user?.roleName || '';
  const { notes } = req.body;
  const data = await assetService.returnAsset(
    req.params.id,
    notes,
    actorId,
    actorRole,
    getAuditContext(req)
  );
  return sendSuccess(res, data, 'Asset returned successfully');
});

export const startMaintenance = asyncHandler(async (req: Request, res: Response) => {
  const actorId = req.user?.userId || 'SYSTEM';
  const actorRole = req.user?.roleName || '';
  const data = await assetService.startMaintenance(
    req.params.id,
    req.body,
    actorId,
    actorRole,
    getAuditContext(req)
  );
  return sendSuccess(res, data, 'Asset maintenance started successfully');
});

export const completeMaintenance = asyncHandler(async (req: Request, res: Response) => {
  const assetId = req.params.id;
  const actor = req.user?.userId || 'SYSTEM';
  const actorRole = req.user?.roleName || '';
  const result = await assetService.completeMaintenance(
    assetId,
    req.body,
    actor,
    actorRole,
    getAuditContext(req)
  );
  return sendSuccess(res, result, 'Asset maintenance completed successfully');
});

export const transferAssetHandler = asyncHandler(async (req: Request, res: Response) => {
  const actorId = req.user?.userId || 'SYSTEM';
  const actorRole = req.user?.roleName || '';
  const { toEmployeeId, toLocationId, reason } = req.body;
  const data = await assetService.transferAsset(
    req.params.id,
    { toEmployeeId, toLocationId, reason },
    actorId,
    actorRole,
    getAuditContext(req)
  );
  return sendSuccess(res, data, 'Asset transferred successfully');
});
