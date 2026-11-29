import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app, loginViaApi, resetIntegrationDatabase } from '../helpers/integration';
import {
  createAsset,
  createEmployee,
  createMasterDataBundle,
  createUser,
} from '../helpers/factories';

describe('Integration: RBAC Enforcement Matrix', () => {
  let adminToken = '';
  let staffToken = '';
  let empToken = '';
  let adminId = '';
  let staffId = '';
  let rolesMap: Awaited<ReturnType<typeof resetIntegrationDatabase>>;

  beforeEach(async () => {
    rolesMap = await resetIntegrationDatabase();
    const admin = await createUser({ email: 'rbac-admin@test.local', roleName: 'ADMIN' });
    const staff = await createUser({ email: 'rbac-staff@test.local', roleName: 'IT_STAFF' });
    const emp = await createEmployee({ email: 'rbac-emp@test.local' });

    adminId = admin.user.id;
    staffId = staff.user.id;
    adminToken = (await loginViaApi(admin.user.email, admin.plainPassword)).accessToken!;
    staffToken = (await loginViaApi(staff.user.email, staff.plainPassword)).accessToken!;
    empToken = (await loginViaApi(emp.user.email, emp.plainPassword)).accessToken!;
  });

  it('rejects unauthenticated requests with 401 across protected resources', async () => {
    const endpoints = [
      { method: 'get' as const, path: '/api/assets' },
      { method: 'get' as const, path: '/api/users' },
      { method: 'get' as const, path: '/api/audit-logs' },
      { method: 'get' as const, path: '/api/reports/assets?format=csv' },
      { method: 'get' as const, path: '/api/dashboard/stats' },
      { method: 'get' as const, path: '/api/portal/my-assets' },
    ];

    for (const ep of endpoints) {
      const res = await request(app)[ep.method](ep.path);
      expect(res.status).toBe(401);
    }
  });

  it('blocks EMPLOYEE with 403 on all admin/staff endpoints while allowing portal access', async () => {
    const asset = await createAsset({ createdBy: adminId });

    const forbiddenForEmployee = [
      request(app).get('/api/assets').set('Authorization', `Bearer ${empToken}`),
      request(app).get(`/api/assets/${asset.id}`).set('Authorization', `Bearer ${empToken}`),
      request(app).get(`/api/assets/${asset.id}/qr.png`).set('Authorization', `Bearer ${empToken}`),
      request(app).post('/api/assets').set('Authorization', `Bearer ${empToken}`).send({}),
      request(app).get('/api/users').set('Authorization', `Bearer ${empToken}`),
      request(app).get('/api/audit-logs').set('Authorization', `Bearer ${empToken}`),
      request(app).get('/api/employees').set('Authorization', `Bearer ${empToken}`),
      request(app).get('/api/maintenance').set('Authorization', `Bearer ${empToken}`),
      request(app).get('/api/reports/assets?format=csv').set('Authorization', `Bearer ${empToken}`),
    ];

    const responses = await Promise.all(forbiddenForEmployee);
    for (const res of responses) {
      expect(res.status).toBe(403);
    }

    const portalRes = await request(app)
      .get('/api/portal/my-assets')
      .set('Authorization', `Bearer ${empToken}`);
    expect(portalRes.status).toBe(200);
  });

  it('enforces IT_STAFF permissions accurately (allowed operational endpoints, 403 on ADMIN-only)', async () => {
    const master = await createMasterDataBundle();
    const asset = await createAsset({
      categoryId: master.category.id,
      brandId: master.brand.id,
      locationId: master.location.id,
      createdBy: adminId,
    });
    const emp = await createEmployee({ email: 'rbac-target-emp@test.local' });

    // Allowed for IT_STAFF
    expect((await request(app).get('/api/assets').set('Authorization', `Bearer ${staffToken}`)).status).toBe(200);
    expect(
      (await request(app).get(`/api/assets/${asset.id}/qr.png`).set('Authorization', `Bearer ${staffToken}`)).status
    ).toBe(200);
    expect(
      (await request(app).get('/api/employees').set('Authorization', `Bearer ${staffToken}`)).status
    ).toBe(200);
    const empUpdateRes = await request(app)
      .put(`/api/employees/${emp.employee.id}`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ position: 'Updated Position', email: 'hijacked-email@test.local' });
    expect(empUpdateRes.status).toBe(200);
    expect(empUpdateRes.body.data.position).toBe('Updated Position');
    expect(empUpdateRes.body.data.user.email).toBe('rbac-target-emp@test.local');
    expect(
      (
        await request(app)
          .get('/api/reports/assets?format=csv')
          .set('Authorization', `Bearer ${staffToken}`)
      ).status
    ).toBe(200);
    expect(
      (
        await request(app)
          .put(`/api/assets/${asset.id}`)
          .set('Authorization', `Bearer ${staffToken}`)
          .send({ notes: 'Updated by IT_STAFF' })
      ).status
    ).toBe(200);

    // Forbidden 403 ADMIN-only endpoints for IT_STAFF
    const adminOnlyRequests = [
      request(app).get('/api/users').set('Authorization', `Bearer ${staffToken}`),
      request(app)
        .post('/api/users')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          email: 'illegal@test.local',
          fullName: 'Illegal',
          password: 'Password123!',
          roleId: rolesMap!.IT_STAFF.id,
        }),
      request(app).delete(`/api/users/${staffId}`).set('Authorization', `Bearer ${staffToken}`),
      request(app).get('/api/audit-logs').set('Authorization', `Bearer ${staffToken}`),
      request(app).delete(`/api/assets/${asset.id}`).set('Authorization', `Bearer ${staffToken}`),
      request(app)
        .post(`/api/assets/${asset.id}/retire`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ reason: 'IT_STAFF cannot retire' }),
      request(app)
        .delete(`/api/employees/${emp.employee.id}`)
        .set('Authorization', `Bearer ${staffToken}`),
    ];

    const forbiddenResponses = await Promise.all(adminOnlyRequests);
    for (const res of forbiddenResponses) {
      expect(res.status).toBe(403);
    }

    // Sanity check: ADMIN can read users & audit-logs
    expect((await request(app).get('/api/users').set('Authorization', `Bearer ${adminToken}`)).status).toBe(200);
    expect((await request(app).get('/api/audit-logs').set('Authorization', `Bearer ${adminToken}`)).status).toBe(200);
  });
});
