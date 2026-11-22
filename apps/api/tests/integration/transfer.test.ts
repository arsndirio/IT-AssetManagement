import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { AssetStatus } from '@prisma/client';
import { app, loginViaApi, prisma, resetIntegrationDatabase } from '../helpers/integration';
import { createAsset, createEmployee, createLocation, createUser } from '../helpers/factories';

describe('Integration: Asset Transfer (Custody & Relocation)', () => {
  let token = '';
  let adminId = '';
  let empAId = '';
  let empBId = '';
  let loc1Id = '';
  let loc2Id = '';

  beforeEach(async () => {
    await resetIntegrationDatabase();
    const admin = await createUser({ email: 'tr-admin@test.local', roleName: 'ADMIN' });
    const empA = await createEmployee({ email: 'tr-emp-a@test.local' });
    const empB = await createEmployee({ email: 'tr-emp-b@test.local' });
    const loc1 = await createLocation('HQ Floor 1');
    const loc2 = await createLocation('Branch Office B');

    adminId = admin.user.id;
    empAId = empA.employee.id;
    empBId = empB.employee.id;
    loc1Id = loc1.id;
    loc2Id = loc2.id;
    token = (await loginViaApi(admin.user.email, admin.plainPassword)).accessToken!;
  });

  it('supports custody-only transfer, relocation-only preserving assignment ID, and combined transfer on ASSIGNED', async () => {
    const asset = await createAsset({ locationId: loc1Id, createdBy: adminId });
    await request(app)
      .post(`/api/assets/${asset.id}/assign`)
      .set('Authorization', `Bearer ${token}`)
      .send({ employeeId: empAId });

    const initialAssignment = await prisma.assetAssignment.findFirst({
      where: { assetId: asset.id, returnedDate: null },
    });
    expect(initialAssignment?.employeeId).toBe(empAId);

    // 1. Relocation-only on ASSIGNED -> MUST preserve active assignment ID!
    const relocOnlyRes = await request(app)
      .post(`/api/assets/${asset.id}/transfer`)
      .set('Authorization', `Bearer ${token}`)
      .send({ toLocationId: loc2Id, reason: 'Employee relocated to branch' });
    expect(relocOnlyRes.status).toBe(200);
    expect(relocOnlyRes.body.data.locationId).toBe(loc2Id);
    expect(relocOnlyRes.body.data.assignedToId).toBe(empAId);

    const assignmentAfterReloc = await prisma.assetAssignment.findFirst({
      where: { assetId: asset.id, returnedDate: null },
    });
    expect(assignmentAfterReloc?.id).toBe(initialAssignment!.id);

    // 2. Custody-only transfer (empA -> empB)
    const custodyRes = await request(app)
      .post(`/api/assets/${asset.id}/transfer`)
      .set('Authorization', `Bearer ${token}`)
      .send({ toEmployeeId: empBId, reason: 'Handover between engineers' });
    expect(custodyRes.status).toBe(200);
    expect(custodyRes.body.data.assignedToId).toBe(empBId);
    expect(custodyRes.body.data.locationId).toBe(loc2Id);

    const closedOld = await prisma.assetAssignment.findUnique({ where: { id: initialAssignment!.id } });
    expect(closedOld?.returnedDate).not.toBeNull();

    // 3. Combined custody + relocation (empB -> empA, loc2 -> loc1)
    const bothRes = await request(app)
      .post(`/api/assets/${asset.id}/transfer`)
      .set('Authorization', `Bearer ${token}`)
      .send({ toEmployeeId: empAId, toLocationId: loc1Id, reason: 'Return to HQ and reassign' });
    expect(bothRes.status).toBe(200);
    expect(bothRes.body.data.assignedToId).toBe(empAId);
    expect(bothRes.body.data.locationId).toBe(loc1Id);

    const transfers = await prisma.assetTransfer.findMany({ where: { assetId: asset.id } });
    expect(transfers).toHaveLength(3);
  });

  it('supports relocation on AVAILABLE and rejects no-op (409) or invalid statuses (409)', async () => {
    const availAsset = await createAsset({ locationId: loc1Id, createdBy: adminId });

    // No-op relocation (same location) -> 409
    const noopReloc = await request(app)
      .post(`/api/assets/${availAsset.id}/transfer`)
      .set('Authorization', `Bearer ${token}`)
      .send({ toLocationId: loc1Id, reason: 'No-op same location' });
    expect(noopReloc.status).toBe(409);

    // Valid relocation on AVAILABLE
    const validAvailReloc = await request(app)
      .post(`/api/assets/${availAsset.id}/transfer`)
      .set('Authorization', `Bearer ${token}`)
      .send({ toLocationId: loc2Id, reason: 'Move spare device to Branch B' });
    expect(validAvailReloc.status).toBe(200);
    expect(validAvailReloc.body.data.status).toBe(AssetStatus.AVAILABLE);
    expect(validAvailReloc.body.data.locationId).toBe(loc2Id);

    // Custody transfer on AVAILABLE -> 409
    const custodyOnAvail = await request(app)
      .post(`/api/assets/${availAsset.id}/transfer`)
      .set('Authorization', `Bearer ${token}`)
      .send({ toEmployeeId: empAId, reason: 'Cannot transfer custody on AVAILABLE' });
    expect(custodyOnAvail.status).toBe(409);

    // Transfer on UNDER_MAINTENANCE -> 409
    const maintAsset = await createAsset({
      status: AssetStatus.UNDER_MAINTENANCE,
      locationId: loc1Id,
      createdBy: adminId,
    });
    const transferMaint = await request(app)
      .post(`/api/assets/${maintAsset.id}/transfer`)
      .set('Authorization', `Bearer ${token}`)
      .send({ toLocationId: loc2Id, reason: 'Invalid during maintenance' });
    expect(transferMaint.status).toBe(409);
  });
});
