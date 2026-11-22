import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { AssetStatus, HistoryActionType, MaintenanceStatus } from '@prisma/client';
import { app, loginViaApi, prisma, resetIntegrationDatabase } from '../helpers/integration';
import { createAsset, createEmployee, createUser } from '../helpers/factories';

describe('Integration: Asset Lifecycle & Invariants', () => {
  let adminToken = '';
  let staffToken = '';
  let empId = '';
  let adminId = '';

  beforeEach(async () => {
    await resetIntegrationDatabase();
    const admin = await createUser({ email: 'lc-admin@test.local', roleName: 'ADMIN' });
    const staff = await createUser({ email: 'lc-staff@test.local', roleName: 'IT_STAFF' });
    const emp = await createEmployee({ email: 'lc-emp@test.local' });
    adminId = admin.user.id;
    empId = emp.employee.id;
    adminToken = (await loginViaApi(admin.user.email, admin.plainPassword)).accessToken!;
    staffToken = (await loginViaApi(staff.user.email, staff.plainPassword)).accessToken!;
  });

  it('assigns and returns asset atomically while preserving ownership invariants and histories', async () => {
    const asset = await createAsset({ createdBy: adminId });

    const assignRes = await request(app)
      .post(`/api/assets/${asset.id}/assign`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ employeeId: empId, notes: 'Unit test assign' });

    expect(assignRes.status).toBe(200);
    expect(assignRes.body.data.status).toBe(AssetStatus.ASSIGNED);
    expect(assignRes.body.data.assignedToId).toBe(empId);

    const activeAssignments = await prisma.assetAssignment.findMany({
      where: { assetId: asset.id, returnedDate: null },
    });
    expect(activeAssignments).toHaveLength(1);
    expect(activeAssignments[0].employeeId).toBe(empId);

    // Forbidden second assign while already ASSIGNED
    const doubleAssign = await request(app)
      .post(`/api/assets/${asset.id}/assign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ employeeId: empId });
    expect(doubleAssign.status).toBe(409);

    const returnRes = await request(app)
      .post(`/api/assets/${asset.id}/return`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ notes: 'Returned intact' });
    expect(returnRes.status).toBe(200);
    expect(returnRes.body.data.status).toBe(AssetStatus.AVAILABLE);
    expect(returnRes.body.data.assignedToId).toBeNull();

    const remainingActive = await prisma.assetAssignment.findMany({
      where: { assetId: asset.id, returnedDate: null },
    });
    expect(remainingActive).toHaveLength(0);

    const histories = await prisma.assetHistory.findMany({
      where: { assetId: asset.id },
      orderBy: { createdAt: 'asc' },
    });
    expect(histories.map((h) => h.actionType)).toEqual([
      HistoryActionType.ASSIGNED,
      HistoryActionType.UNASSIGNED,
    ]);
  });

  it('auto-returns active assignment when mark-damaged or mark-lost is called on ASSIGNED asset', async () => {
    const assetDamaged = await createAsset({ createdBy: adminId });
    await request(app)
      .post(`/api/assets/${assetDamaged.id}/assign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ employeeId: empId });

    const dmgRes = await request(app)
      .post(`/api/assets/${assetDamaged.id}/mark-damaged`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ reason: 'Screen cracked during commute' });
    expect(dmgRes.status).toBe(200);
    expect(dmgRes.body.data.status).toBe(AssetStatus.DAMAGED);
    expect(dmgRes.body.data.assignedToId).toBeNull();

    const closedDmgAssign = await prisma.assetAssignment.findFirst({
      where: { assetId: assetDamaged.id },
    });
    expect(closedDmgAssign?.returnedDate).not.toBeNull();
    expect(closedDmgAssign?.notes).toContain('[Auto-Return]');

    const assetLost = await createAsset({ createdBy: adminId });
    await request(app)
      .post(`/api/assets/${assetLost.id}/assign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ employeeId: empId });

    const lostRes = await request(app)
      .post(`/api/assets/${assetLost.id}/mark-lost`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ reason: 'Missing after branch audit' });
    expect(lostRes.status).toBe(200);
    expect(lostRes.body.data.status).toBe(AssetStatus.LOST);
    expect(lostRes.body.data.assignedToId).toBeNull();

    const closedLostAssign = await prisma.assetAssignment.findFirst({
      where: { assetId: assetLost.id },
    });
    expect(closedLostAssign?.returnedDate).not.toBeNull();
    expect(closedLostAssign?.notes).toContain('[Auto-Return]');
  });

  it('starts and cancels maintenance cleanly, and blocks forbidden transitions during maintenance', async () => {
    const asset = await createAsset({ createdBy: adminId });
    const startRes = await request(app)
      .post(`/api/assets/${asset.id}/maintenance/start`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        startDate: new Date().toISOString(),
        notes: 'Keyboard replacement',
        technician: 'Tech One',
      });
    expect(startRes.status).toBe(200);
    expect(startRes.body.data.status).toBe(MaintenanceStatus.IN_PROGRESS);

    const assetDuringMaint = await prisma.asset.findUnique({ where: { id: asset.id } });
    expect(assetDuringMaint?.status).toBe(AssetStatus.UNDER_MAINTENANCE);

    const maint = await prisma.maintenanceRecord.findFirst({
      where: { assetId: asset.id, status: MaintenanceStatus.IN_PROGRESS },
    });
    expect(maint).not.toBeNull();

    // Forbidden transitions while UNDER_MAINTENANCE
    const dmgWhileMaint = await request(app)
      .post(`/api/assets/${asset.id}/mark-damaged`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Should fail while in maintenance' });
    expect(dmgWhileMaint.status).toBe(409);

    const retireWhileMaint = await request(app)
      .post(`/api/assets/${asset.id}/retire`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Should fail while in maintenance' });
    expect(retireWhileMaint.status).toBe(409);

    // Cancel maintenance via maintenance route
    const cancelRes = await request(app)
      .post(`/api/maintenance/${maint!.id}/cancel`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ reason: 'False alarm, user cancelled repair' });
    expect(cancelRes.status).toBe(200);

    const refreshedAsset = await prisma.asset.findUnique({ where: { id: asset.id } });
    const refreshedMaint = await prisma.maintenanceRecord.findUnique({ where: { id: maint!.id } });
    expect(refreshedAsset?.status).toBe(AssetStatus.AVAILABLE);
    expect(refreshedMaint?.status).toBe(MaintenanceStatus.CANCELLED);
  });

  it('allows retire only for ADMIN (IT_STAFF gets 403) and keeps RETIRED strictly terminal', async () => {
    const asset = await createAsset({ createdBy: adminId });

    const staffRetire = await request(app)
      .post(`/api/assets/${asset.id}/retire`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ reason: 'Attempting retire as IT_STAFF' });
    expect(staffRetire.status).toBe(403);

    const adminRetire = await request(app)
      .post(`/api/assets/${asset.id}/retire`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'End of hardware lifecycle' });
    expect(adminRetire.status).toBe(200);
    expect(adminRetire.body.data.status).toBe(AssetStatus.RETIRED);

    const assignAfterRetire = await request(app)
      .post(`/api/assets/${asset.id}/assign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ employeeId: empId });
    expect(assignAfterRetire.status).toBe(409);

    const restoreAfterRetire = await request(app)
      .post(`/api/assets/${asset.id}/restore`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Trying to undo terminal retire' });
    expect(restoreAfterRetire.status).toBe(409);
  });
});
