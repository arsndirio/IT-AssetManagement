import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app, loginViaApi, prisma, resetIntegrationDatabase } from '../helpers/integration';
import {
  createAsset,
  createEmployee,
  createMasterDataBundle,
  createUser,
} from '../helpers/factories';

describe('Integration: Concurrency Safety', () => {
  let adminToken = '';
  let adminId = '';

  beforeEach(async () => {
    await resetIntegrationDatabase();
    const admin = await createUser({ email: 'cc-admin@test.local', roleName: 'ADMIN' });
    adminId = admin.user.id;
    adminToken = (await loginViaApi(admin.user.email, admin.plainPassword)).accessToken!;
  });

  it('prevents double assignment under parallel assign requests (one 200, one 409, single active assignment)', async () => {
    const asset = await createAsset({ createdBy: adminId });
    const emp1 = await createEmployee({ email: 'cc-emp1@test.local' });
    const emp2 = await createEmployee({ email: 'cc-emp2@test.local' });

    const [res1, res2] = await Promise.all([
      request(app)
        .post(`/api/assets/${asset.id}/assign`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ employeeId: emp1.employee.id, notes: 'Parallel A' }),
      request(app)
        .post(`/api/assets/${asset.id}/assign`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ employeeId: emp2.employee.id, notes: 'Parallel B' }),
    ]);

    const statuses = [res1.status, res2.status].sort();
    expect(statuses).toEqual([200, 409]);

    const activeAssignments = await prisma.assetAssignment.findMany({
      where: { assetId: asset.id, returnedDate: null },
    });
    expect(activeAssignments).toHaveLength(1);

    const dbAsset = await prisma.asset.findUnique({ where: { id: asset.id } });
    expect(dbAsset?.assignedToId).toBe(activeAssignments[0].employeeId);
  });

  it('generates unique sequential yearly AST-YYYY-NNN tags under parallel asset creates', async () => {
    const master = await createMasterDataBundle();

    const parallelResponses = await Promise.all(
      [1, 2, 3, 4, 5].map((n) =>
        request(app)
          .post('/api/assets')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            name: `Parallel Asset #${n}`,
            serialNumber: `SN-CC-PAR-${n}`,
            condition: 'GOOD',
            categoryId: master.category.id,
            brandId: master.brand.id,
            locationId: master.location.id,
          })
      )
    );

    expect(parallelResponses.every((r) => r.status === 201)).toBe(true);
    const tags = parallelResponses.map((r) => r.body.data.assetTag as string).sort();
    const year = new Date().getFullYear();

    expect(new Set(tags).size).toBe(5);
    expect(tags).toEqual([
      `AST-${year}-001`,
      `AST-${year}-002`,
      `AST-${year}-003`,
      `AST-${year}-004`,
      `AST-${year}-005`,
    ]);
  });
});
