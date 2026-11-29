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

  it('creates PENDING maintenance on employee damage report without detaching asset until IT Staff/Admin starts or cancels it', async () => {
    const emp2 = await createEmployee({ email: 'lc-emp2@test.local' });
    const emp2Token = (await loginViaApi(emp2.user.email, emp2.plainPassword)).accessToken!;

    const asset1 = await createAsset({ createdBy: adminId });
    const asset2 = await createAsset({ createdBy: adminId });

    await request(app)
      .post(`/api/assets/${asset1.id}/assign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ employeeId: emp2.employee.id });

    await request(app)
      .post(`/api/assets/${asset2.id}/assign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ employeeId: emp2.employee.id });

    // 1. Employee reports issue on asset1 -> stays ASSIGNED with PENDING maintenance
    const report1 = await request(app)
      .post('/api/portal/report-issue')
      .set('Authorization', `Bearer ${emp2Token}`)
      .send({ assetId: asset1.id, description: 'Layar berkedip parah' });

    expect(report1.status).toBe(201);
    expect(report1.body.data.maintenance.status).toBe(MaintenanceStatus.PENDING);
    expect(report1.body.data.updatedAsset.status).toBe(AssetStatus.ASSIGNED);

    const asset1AfterReport = await prisma.asset.findUnique({ where: { id: asset1.id } });
    expect(asset1AfterReport?.status).toBe(AssetStatus.ASSIGNED);
    expect(asset1AfterReport?.assignedToId).toBe(emp2.employee.id);

    // Duplicate PENDING report rejected
    const dupReport = await request(app)
      .post('/api/portal/report-issue')
      .set('Authorization', `Bearer ${emp2Token}`)
      .send({ assetId: asset1.id, description: 'Lapor ulang kedua kali' });
    expect(dupReport.status).toBe(409);

    // Stats show pending count
    const statsRes = await request(app)
      .get('/api/maintenance/stats')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(statsRes.status).toBe(200);
    expect(statsRes.body.data.pending).toBe(1);

    // 2. IT Staff approves & starts maintenance -> now UNDER_MAINTENANCE and detached
    const pendingId = report1.body.data.maintenance.id;
    const startRes = await request(app)
      .post(`/api/maintenance/${pendingId}/start`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ technician: 'Teknisi Internal', notes: 'Dicek panel LCD' });
    expect(startRes.status).toBe(200);
    expect(startRes.body.data.status).toBe(MaintenanceStatus.IN_PROGRESS);

    const asset1InMaint = await prisma.asset.findUnique({ where: { id: asset1.id } });
    expect(asset1InMaint?.status).toBe(AssetStatus.UNDER_MAINTENANCE);
    expect(asset1InMaint?.assignedToId).toBeNull();

    // 3. Employee reports issue on asset2, IT Staff cancels report -> asset2 remains ASSIGNED
    const report2 = await request(app)
      .post('/api/portal/report-issue')
      .set('Authorization', `Bearer ${emp2Token}`)
      .send({ assetId: asset2.id, description: 'Keyboard sempat macet' });
    expect(report2.status).toBe(201);

    const cancelPending = await request(app)
      .post(`/api/maintenance/${report2.body.data.maintenance.id}/cancel`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ reason: 'Ternyata hanya debu, perangkat tetap aman dipakai' });
    expect(cancelPending.status).toBe(200);
    expect(cancelPending.body.data.status).toBe(MaintenanceStatus.CANCELLED);

    const asset2AfterCancel = await prisma.asset.findUnique({ where: { id: asset2.id } });
    expect(asset2AfterCancel?.status).toBe(AssetStatus.ASSIGNED);
    expect(asset2AfterCancel?.assignedToId).toBe(emp2.employee.id);

    // 4. Stage 3 ITSM: Finish asset1 IN_PROGRESS maintenance as DAMAGED (unrepairable), then ADMIN retires it
    const completeDamagedRes = await request(app)
      .post(`/api/maintenance/${pendingId}/complete`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        endDate: new Date().toISOString(),
        cost: 50000,
        notes: 'Panel & mainboard mati total, biaya melebihi unit baru',
        outcome: 'DAMAGED',
      });
    expect(completeDamagedRes.status).toBe(200);
    expect(completeDamagedRes.body.data.status).toBe(MaintenanceStatus.COMPLETED);

    const asset1AfterCompleteDmg = await prisma.asset.findUnique({ where: { id: asset1.id } });
    expect(asset1AfterCompleteDmg?.status).toBe(AssetStatus.DAMAGED);
    expect(asset1AfterCompleteDmg?.assignedToId).toBeNull();

    // IT_STAFF cannot retire DAMAGED asset (403); ADMIN can retire it (Stage 4)
    const staffRetireDmg = await request(app)
      .post(`/api/assets/${asset1.id}/retire`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ reason: 'IT Staff tidak boleh retire' });
    expect(staffRetireDmg.status).toBe(403);

    const adminRetireDmg = await request(app)
      .post(`/api/assets/${asset1.id}/retire`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Dihapusbukukan setelah gagal maintenance' });
    expect(adminRetireDmg.status).toBe(200);
    expect(adminRetireDmg.body.data.status).toBe(AssetStatus.RETIRED);

    // 5. Stage 2 ITSM: Employee reports issue again on asset2; IT Staff marks directly unrepairable (DAMAGED)
    const report3 = await request(app)
      .post('/api/portal/report-issue')
      .set('Authorization', `Bearer ${emp2Token}`)
      .send({ assetId: asset2.id, description: 'Laptop jatuh, casing & board retak' });
    expect(report3.status).toBe(201);

    const triageDmgRes = await request(app)
      .post(`/api/maintenance/${report3.body.data.maintenance.id}/mark-damaged`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ reason: 'Kerusakan fisik parah, tidak dapat diperbaiki' });
    expect(triageDmgRes.status).toBe(200);
    expect(triageDmgRes.body.data.status).toBe(MaintenanceStatus.CANCELLED);

    const asset2Damaged = await prisma.asset.findUnique({ where: { id: asset2.id } });
    expect(asset2Damaged?.status).toBe(AssetStatus.DAMAGED);
    expect(asset2Damaged?.assignedToId).toBeNull();

    const activeAssignAfterTriage = await prisma.assetAssignment.count({
      where: { assetId: asset2.id, returnedDate: null },
    });
    expect(activeAssignAfterTriage).toBe(0);

    const statsAfterTriage = await request(app)
      .get('/api/maintenance/stats')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(statsAfterTriage.body.data.pending).toBe(0);

    // 6. Employee Portal notifications show clear outcomes & reasons, isolated per employee
    const emp2NotifsRes = await request(app)
      .get('/api/portal/notifications')
      .set('Authorization', `Bearer ${emp2Token}`);
    expect(emp2NotifsRes.status).toBe(200);
    const notifs = emp2NotifsRes.body.data as Array<any>;
    expect(notifs.some((n) => n.assetId === asset1.id && n.assetStatus === AssetStatus.RETIRED)).toBe(true);
    expect(
      notifs.some(
        (n) =>
          n.assetId === asset2.id &&
          n.ticketStatus === MaintenanceStatus.CANCELLED &&
          String(n.resolutionNote || '').includes('Kerusakan fisik parah')
      )
    ).toBe(true);

    // Employee 3 does NOT see Employee 2's portal notifications
    const emp3 = await createEmployee({ email: 'lc-emp3@test.local' });
    const emp3Token = (await loginViaApi(emp3.user.email, emp3.plainPassword)).accessToken!;
    const emp3NotifsRes = await request(app)
      .get('/api/portal/notifications')
      .set('Authorization', `Bearer ${emp3Token}`);
    expect(emp3NotifsRes.status).toBe(200);
    expect(emp3NotifsRes.body.data).toHaveLength(0);
  });
});
