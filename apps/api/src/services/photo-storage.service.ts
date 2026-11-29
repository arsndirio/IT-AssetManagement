import fs from 'fs';
import path from 'path';
import { env } from '../config/env';
import { AppError } from '../utils/app-error';
import logger from '../utils/logger';

const SUPABASE_PHOTO_PREFIX = 'supabase://';
const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png']);

export type LoadedAssetPhoto =
  | { kind: 'file'; filePath: string }
  | { kind: 'buffer'; buffer: Buffer; contentType: string };

/**
 * Returns true when both Supabase project URL and Service Role Key are configured.
 */
export const isSupabaseStorageEnabled = (): boolean =>
  Boolean(env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY);

/**
 * Validates and extracts a relative object path under `assets/` from a `supabase://` URI.
 */
export const validateSupabaseObjectPath = (photoUrl: string): string => {
  if (!photoUrl || !photoUrl.startsWith(SUPABASE_PHOTO_PREFIX)) {
    throw new AppError(400, 'BAD_REQUEST', 'Path foto tidak valid');
  }

  const objectPath = photoUrl.slice(SUPABASE_PHOTO_PREFIX.length);
  if (
    !objectPath ||
    objectPath.includes('\0') ||
    objectPath.includes('..') ||
    objectPath.includes('\\') ||
    objectPath.startsWith('/') ||
    !objectPath.startsWith('assets/')
  ) {
    throw new AppError(400, 'BAD_REQUEST', 'Path foto tidak valid');
  }

  return objectPath;
};

const resolvePhotoExtension = (file: Express.Multer.File): string => {
  const rawExt = path.extname(file.originalname || '').toLowerCase();
  if (ALLOWED_EXTENSIONS.has(rawExt)) {
    return rawExt;
  }
  return file.mimetype === 'image/png' ? '.png' : '.jpg';
};

/**
 * Persists an uploaded asset photo either to Supabase Storage (when enabled) or local disk.
 */
export const saveAssetPhoto = async (
  file: Express.Multer.File,
  uploadRoot: string
): Promise<string> => {
  const ext = resolvePhotoExtension(file);
  const filename = `asset-${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;

  if (isSupabaseStorageEnabled()) {
    const objectPath = `assets/${filename}`;
    const bucket = encodeURIComponent(env.SUPABASE_STORAGE_BUCKET);
    const targetUrl = `${env.SUPABASE_URL}/storage/v1/object/${bucket}/${objectPath}`;

    let response: Response;
    try {
      response = await fetch(targetUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
          apikey: env.SUPABASE_SERVICE_ROLE_KEY!,
          'Content-Type': file.mimetype,
          'x-upsert': 'true',
        },
        body: new Uint8Array(file.buffer),
      });
    } catch (err: any) {
      logger.error('Failed to connect to Supabase Storage while uploading photo', {
        message: err?.message,
      });
      throw new AppError(502, 'INTERNAL_ERROR', 'Gagal mengunggah foto ke storage');
    }

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      logger.error('Supabase Storage upload returned non-OK status', {
        status: response.status,
        body: errorText.slice(0, 300),
      });
      throw new AppError(502, 'INTERNAL_ERROR', 'Gagal mengunggah foto ke storage');
    }

    return `${SUPABASE_PHOTO_PREFIX}${objectPath}`;
  }

  const assetsDir = path.join(uploadRoot, 'assets');
  await fs.promises.mkdir(assetsDir, { recursive: true });
  await fs.promises.writeFile(path.join(assetsDir, filename), file.buffer);
  return `/uploads/assets/${filename}`;
};

/**
 * Loads an asset photo either from Supabase Storage or from a validated local disk path.
 */
export const loadAssetPhoto = async (
  photoUrl: string,
  resolveLocalSafePath: (p: string) => string
): Promise<LoadedAssetPhoto> => {
  if (photoUrl.startsWith(SUPABASE_PHOTO_PREFIX)) {
    const objectPath = validateSupabaseObjectPath(photoUrl);
    if (!isSupabaseStorageEnabled()) {
      throw new AppError(404, 'NOT_FOUND', 'File foto aset tidak ditemukan');
    }

    const bucket = encodeURIComponent(env.SUPABASE_STORAGE_BUCKET);
    const targetUrl = `${env.SUPABASE_URL}/storage/v1/object/authenticated/${bucket}/${objectPath}`;

    let response: Response;
    try {
      response = await fetch(targetUrl, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
          apikey: env.SUPABASE_SERVICE_ROLE_KEY!,
        },
      });
    } catch (err: any) {
      logger.error('Failed to connect to Supabase Storage while fetching photo', {
        message: err?.message,
      });
      throw new AppError(502, 'INTERNAL_ERROR', 'Gagal memuat foto aset dari storage');
    }

    if (response.status === 400 || response.status === 404) {
      throw new AppError(404, 'NOT_FOUND', 'File foto aset tidak ditemukan');
    }

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      logger.error('Supabase Storage fetch returned non-OK status', {
        status: response.status,
        body: errorText.slice(0, 300),
      });
      throw new AppError(502, 'INTERNAL_ERROR', 'Gagal memuat foto aset dari storage');
    }

    const arrayBuffer = await response.arrayBuffer();
    return {
      kind: 'buffer',
      buffer: Buffer.from(arrayBuffer),
      contentType: response.headers.get('content-type') || 'application/octet-stream',
    };
  }

  const resolvedPath = resolveLocalSafePath(photoUrl);
  try {
    await fs.promises.access(resolvedPath, fs.constants.R_OK);
  } catch {
    throw new AppError(404, 'NOT_FOUND', 'File foto aset tidak ditemukan');
  }

  return { kind: 'file', filePath: resolvedPath };
};
