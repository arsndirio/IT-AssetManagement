import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app, loginViaApi, resetIntegrationDatabase } from '../helpers/integration';
import { createAsset, createEmployee, createUser } from '../helpers/factories';

describe('Integration: Canonical Indonesian Error Messages & EN Error Codes', () => {
  let adminToken = '';
  let empToken = '';
  let adminId = '';
  let empId = '';

  beforeEach(async () => {
    await resetIntegrationDatabase();
    const admin = await createUser({ email: 'i18n-admin@test.local', roleName: 'ADMIN' });
    const emp = await createEmployee({ email: 'i18n-emp@test.local' });
    adminId = admin.user.id;
    empId = emp.employee.id;
    adminToken = (await loginViaApi(admin.user.email, admin.plainPassword)).accessToken!;
    empToken = (await loginViaApi(emp.user.email, emp.plainPassword)).accessToken!;
  });

  it('returns EN error codes paired with consistent Indonesian messages across endpoints', async () => {
    const asset = await createAsset({ createdBy: adminId });

    // 1. UNAUTHORIZED (missing token)
    const unauth = await request(app).get('/api/assets');
    expect(unauth.status).toBe(401);
    expect(unauth.body.error.code).toBe('UNAUTHORIZED');
    expect(unauth.body.error.message).toMatch(/Token akses tidak ditemukan/i);

    // 2. AUTH_ERROR (wrong login credentials)
    const badLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'i18n-admin@test.local', password: 'WrongPassword!' });
    expect(badLogin.status).toBe(401);
    expect(badLogin.body.error.code).toBe('AUTH_ERROR');
    expect(badLogin.body.error.message).toMatch(/Email atau kata sandi salah/i);

    // 3. FORBIDDEN (EMPLOYEE accessing ADMIN/IT_STAFF route)
    const forbidden = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${empToken}`);
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error.code).toBe('FORBIDDEN');
    expect(forbidden.body.error.message).toMatch(/Akses ditolak/i);

    // 4. NOT_FOUND (unknown asset UUID & unknown route)
    const notFoundAsset = await request(app)
      .get('/api/assets/00000000-0000-0000-0000-000000000000')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(notFoundAsset.status).toBe(404);
    expect(notFoundAsset.body.error.code).toBe('NOT_FOUND');
    expect(notFoundAsset.body.error.message).toMatch(/Aset tidak ditemukan/i);

    const notFoundRoute = await request(app).get('/api/tidak-ada');
    expect(notFoundRoute.status).toBe(404);
    expect(notFoundRoute.body.error.code).toBe('NOT_FOUND');
    expect(notFoundRoute.body.error.message).toMatch(/Endpoint tidak ditemukan/i);

    // 5. VALIDATION_ERROR (Zod validation wrapper)
    const invalidPayload = await request(app)
      .post('/api/assets')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: '' });
    expect(invalidPayload.status).toBe(400);
    expect(invalidPayload.body.error.code).toBe('VALIDATION_ERROR');
    expect(invalidPayload.body.error.message).toMatch(/Data input tidak valid/i);

    // 6. CONFLICT (duplicate serialNumber / double assign)
    await request(app)
      .post(`/api/assets/${asset.id}/assign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ employeeId: empId });
    const doubleAssign = await request(app)
      .post(`/api/assets/${asset.id}/assign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ employeeId: empId });
    expect(doubleAssign.status).toBe(409);
    expect(doubleAssign.body.error.code).toBe('CONFLICT');
    expect(doubleAssign.body.error.message).toMatch(/dipinjam|assign|tersedia/i);
  });
});
