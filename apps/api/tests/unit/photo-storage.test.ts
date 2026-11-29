import { describe, expect, it } from 'vitest';
import { loadAssetPhoto, validateSupabaseObjectPath } from '../../src/services/photo-storage.service';
import { resolveSafePhotoAbsolutePath } from '../../src/services/asset.service';
import { AppError } from '../../src/utils/app-error';

describe('Unit: photo-storage.service', () => {
  it('accepts valid supabase://assets/... paths and strips scheme cleanly', () => {
    expect(validateSupabaseObjectPath('supabase://assets/asset-123.png')).toBe('assets/asset-123.png');
    expect(validateSupabaseObjectPath('supabase://assets/sub/asset-456.jpg')).toBe('assets/sub/asset-456.jpg');
  });

  it('rejects traversal, wrong prefix, backslash, and null-byte supabase paths with 400 BAD_REQUEST', () => {
    const invalidPaths = [
      'supabase://assets/../.env',
      'supabase://other/asset-123.png',
      'supabase:///assets/asset-123.png',
      'supabase://assets/foo\\bar.png',
      'supabase://assets/evil\0.png',
      '/uploads/assets/local.png',
    ];

    for (const p of invalidPaths) {
      expect(() => validateSupabaseObjectPath(p)).toThrowError(AppError);
      try {
        validateSupabaseObjectPath(p);
      } catch (err: any) {
        expect(err.statusCode).toBe(400);
        expect(err.code).toBe('BAD_REQUEST');
      }
    }
  });

  it('rejects invalid local traversal paths inside loadAssetPhoto', async () => {
    await expect(loadAssetPhoto('/uploads/../../.env', resolveSafePhotoAbsolutePath)).rejects.toMatchObject({
      statusCode: 400,
      code: 'BAD_REQUEST',
    });
  });
});
