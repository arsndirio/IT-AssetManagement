import fs from 'fs';
import path from 'path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app, loginViaApi, prisma, resetIntegrationDatabase } from '../helpers/integration';
import { createAsset, createEmployee, createUser } from '../helpers/factories';

const UPLOADS_ASSETS_DIR = path.resolve(__dirname, '../../uploads/assets');
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64'
);

describe('Integration: Soft Delete Consistency', () => {
  let adminToken = '';
  let adminId = '';
  let empId = '';
  let existingFilesBefore = new Set<string>();

  beforeAll(() => {
    if (fs.existsSync(UPLOADS_ASSETS_DIR)) {
      existingFilesBefore = new Set(fs.readdirSync(UPLOADS_ASSETS_DIR));
    }
  });

  afterAll(() => {
    if (fs.existsSync(UPLOADS_ASSETS_DIR)) {
      for (const file of fs.readdirSync(UPLOADS_ASSETS_DIR)) {
        if (!existingFilesBefore.has(file)) {
          fs.unlinkSync(path.join(UPLOADS_ASSETS_DIR, file));
        }
      }
    }
  });

  beforeEach(async () => {
    await resetIntegrationDatabase();
    const admin = await createUser({ email: 'sd-admin@test.local', roleName: 'ADMIN' });
    const emp = await createEmployee({ email: 'sd-emp@test.local' });
    adminId = admin.user.id;
    empId = emp.employee.id;
    adminToken = (await loginViaApi(admin.user.email, admin.plainPassword)).accessToken!;
  });

  it('excludes soft-deleted asset from list and returns 404 on detail, update, photo, qr, and all lifecycle actions', async () => {
    const asset = await createAsset({ assetTag: 'SD-TARGET-001', createdBy: adminId });
    const survivor = await createAsset({ assetTag: 'SD-SURVIVOR-002', createdBy: adminId });

    const deleteRes = await request(app)
      .delete(`/api/assets/${asset.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteRes.status).toBe(200);

    const dbDeleted = await prisma.asset.findUnique({ where: { id: asset.id } });
    expect(dbDeleted?.deletedAt).not.toBeNull();

    // Absent from list
    const listRes = await request(app)
      .get('/api/assets')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.meta.total).toBe(1);
    expect(listRes.body.data.map((a: any) => a.id)).toEqual([survivor.id]);

    // 404 across detail, QR, update, delete, photo
    expect(
      (await request(app).get(`/api/assets/${asset.id}`).set('Authorization', `Bearer ${adminToken}`)).status
    ).toBe(404);
    expect(
      (await request(app).get(`/api/assets/${asset.id}/qr.png`).set('Authorization', `Bearer ${adminToken}`)).status
    ).toBe(404);
    expect(
      (
        await request(app)
          .put(`/api/assets/${asset.id}`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ notes: 'Should 404' })
      ).status
    ).toBe(404);
    expect(
      (await request(app).delete(`/api/assets/${asset.id}`).set('Authorization', `Bearer ${adminToken}`)).status
    ).toBe(404);
    expect(
      (
        await request(app)
          .post(`/api/assets/${asset.id}/photo`)
          .set('Authorization', `Bearer ${adminToken}`)
          .attach('photo', TINY_PNG, 'deleted-test.png')
      ).status
    ).toBe(404);

    // 404 across every lifecycle endpoint
    const lifecycleAttempts = [
      request(app)
        .post(`/api/assets/${asset.id}/assign`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ employeeId: empId }),
      request(app)
        .post(`/api/assets/${asset.id}/return`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({}),
      request(app)
        .post(`/api/assets/${asset.id}/transfer`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ toEmployeeId: empId, reason: 'Transfer deleted' }),
      request(app)
        .post(`/api/assets/${asset.id}/maintenance/start`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ startDate: new Date().toISOString(), notes: 'Maint deleted' }),
      request(app)
        .post(`/api/assets/${asset.id}/mark-damaged`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ reason: 'Damage deleted' }),
      request(app)
        .post(`/api/assets/${asset.id}/mark-lost`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ reason: 'Lost deleted' }),
      request(app)
        .post(`/api/assets/${asset.id}/restore`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ reason: 'Restore deleted' }),
      request(app)
        .post(`/api/assets/${asset.id}/retire`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ reason: 'Retire deleted' }),
    ];

    const lifecycleResponses = await Promise.all(lifecycleAttempts);
    for (const r of lifecycleResponses) {
      expect(r.status).toBe(404);
    }
  });
});
