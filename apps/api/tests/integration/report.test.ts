import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { AssetStatus } from '@prisma/client';
import { app, loginViaApi, prisma, resetIntegrationDatabase } from '../helpers/integration';
import {
  createAsset,
  createCategory,
  createMasterDataBundle,
  createUser,
} from '../helpers/factories';
import { MAX_EXPORT_ROWS } from '../../src/services/report.service';

describe('Integration: Server-Side Reports Export', () => {
  let adminToken = '';
  let adminId = '';

  beforeEach(async () => {
    await resetIntegrationDatabase();
    const admin = await createUser({ email: 'rep-admin@test.local', roleName: 'ADMIN' });
    adminId = admin.user.id;
    adminToken = (await loginViaApi(admin.user.email, admin.plainPassword)).accessToken!;
  });

  it('exports full filtered dataset across pagination limits and excludes soft-deleted assets', async () => {
    const master = await createMasterDataBundle();
    const otherCat = await createCategory('Other Category');

    // Buat 15 aset aktif (> default pagination 10), plus 2 soft-deleted
    for (let i = 1; i <= 12; i++) {
      await createAsset({
        model: `Export Laptop ${i}`,
        status: i <= 8 ? AssetStatus.AVAILABLE : AssetStatus.ASSIGNED,
        categoryId: master.category.id,
        brandId: master.brand.id,
        locationId: master.location.id,
        createdBy: adminId,
      });
    }
    for (let i = 1; i <= 3; i++) {
      await createAsset({
        model: `Export Monitor ${i}`,
        status: AssetStatus.AVAILABLE,
        categoryId: otherCat.id,
        brandId: master.brand.id,
        locationId: master.location.id,
        createdBy: adminId,
      });
    }
    await createAsset({
      model: 'Soft Deleted Should Exclude',
      categoryId: master.category.id,
      brandId: master.brand.id,
      locationId: master.location.id,
      createdBy: adminId,
      deletedAt: new Date(),
    });

    // Full CSV export -> 15 baris (bukan 10 halaman) + Cache-Control no-store
    const fullCsv = await request(app)
      .get('/api/reports/assets?format=csv')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(fullCsv.status).toBe(200);
    expect(fullCsv.headers['x-row-count']).toBe('15');
    expect(fullCsv.headers['cache-control']).toContain('no-store');
    expect(fullCsv.headers['etag']).toBeUndefined();
    const csvLines = fullCsv.text.trim().split(/\r?\n/);
    expect(csvLines).toHaveLength(16); // header + 15 data rows
    expect(fullCsv.text).not.toContain('Soft Deleted Should Exclude');

    // Filter by categoryId & status -> subset tepat
    const filteredCsv = await request(app)
      .get(`/api/reports/assets?format=csv&categoryId=${master.category.id}&status=ASSIGNED`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(filteredCsv.status).toBe(200);
    expect(filteredCsv.headers['x-row-count']).toBe('4');

    // Format PDF -> valid binary header %PDF-
    const pdfRes = await request(app)
      .get('/api/reports/assets?format=pdf')
      .set('Authorization', `Bearer ${adminToken}`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');
    expect((pdfRes.body as Buffer).subarray(0, 5).toString('utf8')).toBe('%PDF-');
  });

  it('rejects export with 400 when filtered count exceeds MAX_EXPORT_ROWS', async () => {
    const countSpy = vi
      .spyOn(prisma.asset, 'count')
      .mockResolvedValueOnce(MAX_EXPORT_ROWS + 1);

    try {
      const res = await request(app)
        .get('/api/reports/assets?format=csv')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toContain(String(MAX_EXPORT_ROWS));
    } finally {
      countSpy.mockRestore();
    }
  });
});
