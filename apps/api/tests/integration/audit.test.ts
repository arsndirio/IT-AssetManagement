import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app, loginViaApi, prisma, resetIntegrationDatabase } from '../helpers/integration';
import {
  createAsset,
  createEmployee,
  createMasterDataBundle,
  createUser,
} from '../helpers/factories';
import { AUDIT_ACTIONS } from '../../src/domain/audit-actions';

describe('Integration: Audit Log (Append-Only, Rollback & Redaction)', () => {
  let adminToken = '';
  let staffToken = '';
  let adminId = '';
  let rolesMap: Awaited<ReturnType<typeof resetIntegrationDatabase>>;

  beforeEach(async () => {
    rolesMap = await resetIntegrationDatabase();
    const admin = await createUser({ email: 'aud-admin@test.local', roleName: 'ADMIN' });
    const staff = await createUser({ email: 'aud-staff@test.local', roleName: 'IT_STAFF' });
    adminId = admin.user.id;
    adminToken = (await loginViaApi(admin.user.email, admin.plainPassword)).accessToken!;
    staffToken = (await loginViaApi(staff.user.email, staff.plainPassword)).accessToken!;

    // Tunggu best-effort auth LOGIN audit selesai lalu bersihkan log setup agar assertion count murni per test
    await new Promise((r) => setTimeout(r, 40));
    await prisma.auditLog.deleteMany({});
  });

  it('records audit entries on successful mutations and rolls back / emits nothing on failed mutations', async () => {
    const master = await createMasterDataBundle();
    const emp = await createEmployee({ email: 'aud-emp@test.local' });

    const createRes = await request(app)
      .post('/api/assets')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Audit Test Laptop',
        serialNumber: 'SN-AUD-001',
        condition: 'GOOD',
        categoryId: master.category.id,
        brandId: master.brand.id,
        locationId: master.location.id,
      });
    expect(createRes.status).toBe(201);
    const assetId = createRes.body.data.id as string;

    const assignRes = await request(app)
      .post(`/api/assets/${assetId}/assign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ employeeId: emp.employee.id });
    expect(assignRes.status).toBe(200);

    const logsAfterSuccess = await prisma.auditLog.findMany({ orderBy: { createdAt: 'asc' } });
    expect(logsAfterSuccess).toHaveLength(2);
    expect(logsAfterSuccess[0].action).toBe(AUDIT_ACTIONS.CREATE);
    expect(logsAfterSuccess[0].resourceId).toBe(assetId);
    expect(logsAfterSuccess[1].action).toBe(AUDIT_ACTIONS.ASSIGN);
    expect(logsAfterSuccess[1].userId).toBe(adminId);

    const countBeforeFailures = await prisma.auditLog.count();

    // Failed mutations: double assign (409), invalid tag edit (400), forbidden retire (403)
    const failDoubleAssign = await request(app)
      .post(`/api/assets/${assetId}/assign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ employeeId: emp.employee.id });
    expect(failDoubleAssign.status).toBe(409);

    const failRenameTag = await request(app)
      .put(`/api/assets/${assetId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ assetTag: 'HACK-TAG-999', notes: 'Should roll back' });
    expect(failRenameTag.status).toBe(400);

    const failStaffRetire = await request(app)
      .post(`/api/assets/${assetId}/retire`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ reason: 'Unauthorized retire' });
    expect(failStaffRetire.status).toBe(403);

    const countAfterFailures = await prisma.auditLog.count();
    expect(countAfterFailures).toBe(countBeforeFailures);
  });

  it('never leaks password, hash, or token secrets into persisted audit oldValues/newValues', async () => {
    const plainSecret = 'SuperSecretUserPass#987';
    const resetSecret = 'AnotherSecretResetPass#654';

    const createUserRes = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        email: 'redacted-user@test.local',
        fullName: 'Redacted Target',
        password: plainSecret,
        roleId: rolesMap!.IT_STAFF.id,
      });
    expect(createUserRes.status).toBe(201);
    const createdUserId = createUserRes.body.data.id as string;

    const resetRes = await request(app)
      .patch(`/api/users/${createdUserId}/reset-password`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ password: resetSecret });
    expect(resetRes.status).toBe(200);

    const userAuditRows = await prisma.auditLog.findMany({
      where: { resourceId: createdUserId },
      orderBy: { createdAt: 'asc' },
    });
    expect(userAuditRows.length).toBeGreaterThanOrEqual(2);

    const serialized = JSON.stringify(userAuditRows);
    expect(serialized).not.toContain(plainSecret);
    expect(serialized).not.toContain(resetSecret);
    expect(serialized).not.toContain('$2b$');
    for (const row of userAuditRows) {
      const checkKeys = (obj: unknown) => {
        if (!obj || typeof obj !== 'object') return;
        for (const key of Object.keys(obj as Record<string, unknown>)) {
          expect(key).not.toMatch(/password|token|secret|hash/i);
        }
      };
      checkKeys(row.oldValues);
      checkKeys(row.newValues);
    }

    // Ensure append-only (no write/delete route exposed on /api/audit-logs)
    const mutateAuditRes = await request(app)
      .post('/api/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(mutateAuditRes.status).toBe(404);
  });
});
