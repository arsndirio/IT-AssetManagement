import fs from 'fs';
import path from 'path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app, loginViaApi, prisma, resetIntegrationDatabase } from '../helpers/integration';
import { createAsset, createEmployee, createUser } from '../helpers/factories';
import { resolveUploadRoot } from '../../src/services/asset.service';

const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64'
);

describe('Integration: Authenticated Asset Photo Serving & CORP', () => {
  let adminToken = '';
  let staffToken = '';
  let empAToken = '';
  let empBToken = '';
  let adminId = '';
  let empAId = '';
  let empBId = '';
  let existingFilesBefore = new Set<string>();
  const assetsUploadDir = path.join(resolveUploadRoot(), 'assets');

  beforeAll(() => {
    if (fs.existsSync(assetsUploadDir)) {
      existingFilesBefore = new Set(fs.readdirSync(assetsUploadDir));
    }
  });

  afterAll(() => {
    if (fs.existsSync(assetsUploadDir)) {
      for (const file of fs.readdirSync(assetsUploadDir)) {
        if (!existingFilesBefore.has(file)) {
          fs.unlinkSync(path.join(assetsUploadDir, file));
        }
      }
    }
  });

  beforeEach(async () => {
    await resetIntegrationDatabase();
    const admin = await createUser({ email: 'ph-admin@test.local', roleName: 'ADMIN' });
    const staff = await createUser({ email: 'ph-staff@test.local', roleName: 'IT_STAFF' });
    const empA = await createEmployee({ email: 'ph-empa@test.local' });
    const empB = await createEmployee({ email: 'ph-empb@test.local' });

    adminId = admin.user.id;
    empAId = empA.employee.id;
    empBId = empB.employee.id;

    adminToken = (await loginViaApi(admin.user.email, admin.plainPassword)).accessToken!;
    staffToken = (await loginViaApi(staff.user.email, staff.plainPassword)).accessToken!;
    empAToken = (await loginViaApi(empA.user.email, empA.plainPassword)).accessToken!;
    empBToken = (await loginViaApi(empB.user.email, empB.plainPassword)).accessToken!;
  });

  it('disables public /uploads static route, enforces same-origin CORP, and authorizes /api/assets/:id/photo', async () => {
    const assetA = await createAsset({ createdBy: adminId });
    await request(app)
      .post(`/api/assets/${assetA.id}/assign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ employeeId: empAId });

    const uploadRes = await request(app)
      .post(`/api/assets/${assetA.id}/photo`)
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('photo', TINY_PNG, 'asset-a.png');
    expect(uploadRes.status).toBe(200);
    const savedPhotoUrl = uploadRes.body.data.photoUrl as string;
    expect(savedPhotoUrl).toMatch(/^\/uploads\/assets\/.+\.png$/);

    // 1. Old public /uploads/... route must return 404
    const publicRes = await request(app).get(savedPhotoUrl);
    expect(publicRes.status).toBe(404);

    // 2. Unauthenticated GET /api/assets/:id/photo -> 401
    const unauthRes = await request(app).get(`/api/assets/${assetA.id}/photo`);
    expect(unauthRes.status).toBe(401);

    // 3. ADMIN & IT_STAFF -> 200 PNG with Cross-Origin-Resource-Policy: same-origin
    const adminPhoto = await request(app)
      .get(`/api/assets/${assetA.id}/photo`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminPhoto.status).toBe(200);
    expect(adminPhoto.headers['content-type']).toContain('image/png');
    expect(adminPhoto.headers['cross-origin-resource-policy']).toBe('same-origin');
    expect(adminPhoto.headers['cache-control']).toContain('no-store');

    const staffPhoto = await request(app)
      .get(`/api/assets/${assetA.id}/photo`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(staffPhoto.status).toBe(200);
    expect(staffPhoto.headers['content-type']).toContain('image/png');

    // 4. EMPLOYEE assigned to asset -> 200; other EMPLOYEE -> 403
    const ownEmpPhoto = await request(app)
      .get(`/api/assets/${assetA.id}/photo`)
      .set('Authorization', `Bearer ${empAToken}`);
    expect(ownEmpPhoto.status).toBe(200);
    expect(ownEmpPhoto.headers['content-type']).toContain('image/png');

    const otherEmpPhoto = await request(app)
      .get(`/api/assets/${assetA.id}/photo`)
      .set('Authorization', `Bearer ${empBToken}`);
    expect(otherEmpPhoto.status).toBe(403);

    // Assign spare asset B to empB without photo -> no photo 404 for empB, 403 for empA
    const assetB = await createAsset({ createdBy: adminId });
    await request(app)
      .post(`/api/assets/${assetB.id}/assign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ employeeId: empBId });

    expect(
      (
        await request(app)
          .get(`/api/assets/${assetB.id}/photo`)
          .set('Authorization', `Bearer ${empBToken}`)
      ).status
    ).toBe(404);
    expect(
      (
        await request(app)
          .get(`/api/assets/${assetB.id}/photo`)
          .set('Authorization', `Bearer ${empAToken}`)
      ).status
    ).toBe(403);
  });

  it('rejects path-traversal attempts and returns 404 for soft-deleted assets', async () => {
    // 1. Path traversal via URL param -> 400
    const paramTraversal = await request(app)
      .get('/api/assets/..%2F..%2F.env/photo')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(paramTraversal.status).toBe(400);

    // 2. Path traversal via tampered photoUrl stored in DB -> 400
    const tamperedAsset = await createAsset({ createdBy: adminId });
    await prisma.asset.update({
      where: { id: tamperedAsset.id },
      data: { photoUrl: '/uploads/../../.env' },
    });
    const dbTraversal = await request(app)
      .get(`/api/assets/${tamperedAsset.id}/photo`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(dbTraversal.status).toBe(400);

    // 3. Soft-deleted asset -> 404
    const deletedAsset = await createAsset({ createdBy: adminId, deletedAt: new Date() });
    await prisma.asset.update({
      where: { id: deletedAsset.id },
      data: { photoUrl: '/uploads/assets/missing.png' },
    });
    const deletedRes = await request(app)
      .get(`/api/assets/${deletedAsset.id}/photo`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deletedRes.status).toBe(404);
  });
});
