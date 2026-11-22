import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app, loginViaApi, resetIntegrationDatabase } from '../helpers/integration';
import { createAsset, createMasterDataBundle, createUser } from '../helpers/factories';

function localDateOffset(days: number, hour = 12, minute = 0): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, hour, minute, 0, 0);
}

describe('Integration: Warranty Filtering, Summary & Export', () => {
  let token = '';
  let adminId = '';

  beforeEach(async () => {
    await resetIntegrationDatabase();
    const admin = await createUser({ email: 'war-admin@test.local', roleName: 'ADMIN' });
    adminId = admin.user.id;
    token = (await loginViaApi(admin.user.email, admin.plainPassword)).accessToken!;

    const master = await createMasterDataBundle();
    const shared = {
      categoryId: master.category.id,
      brandId: master.brand.id,
      locationId: master.location.id,
      vendorId: master.vendor.id,
      createdBy: adminId,
    };

    await createAsset({ ...shared, assetTag: 'WAR-NULL', warrantyExpiry: null });
    await createAsset({ ...shared, assetTag: 'WAR-EXP', warrantyExpiry: localDateOffset(-1, 23, 55) });
    await createAsset({ ...shared, assetTag: 'WAR-TODAY', warrantyExpiry: localDateOffset(0, 0, 5) });
    await createAsset({ ...shared, assetTag: 'WAR-D30', warrantyExpiry: localDateOffset(30, 23, 55) });
    await createAsset({ ...shared, assetTag: 'WAR-D31', warrantyExpiry: localDateOffset(31, 0, 5) });
    await createAsset({
      ...shared,
      assetTag: 'WAR-DEL',
      warrantyExpiry: localDateOffset(5),
      deletedAt: new Date(),
    });
  });

  it('filters all 4 warrantyStatus values accurately and injects derived fields', async () => {
    const cases = [
      { status: 'NO_WARRANTY', expectedTags: ['WAR-NULL'], expectedDays: [null] },
      { status: 'EXPIRED', expectedTags: ['WAR-EXP'], expectedDays: [-1] },
      { status: 'EXPIRING_SOON', expectedTags: ['WAR-TODAY', 'WAR-D30'], expectedDays: [0, 30] },
      { status: 'ACTIVE', expectedTags: ['WAR-D31'], expectedDays: [31] },
    ];

    for (const c of cases) {
      const res = await request(app)
        .get(`/api/assets?warrantyStatus=${c.status}&sortBy=warrantyExpiry&sortOrder=asc`)
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.meta.total).toBe(c.expectedTags.length);
      expect(res.body.data.map((a: any) => a.assetTag)).toEqual(c.expectedTags);
      expect(res.body.data.map((a: any) => a.warrantyStatus)).toEqual(
        c.expectedTags.map(() => c.status)
      );
      expect(res.body.data.map((a: any) => a.daysLeft)).toEqual(c.expectedDays);
    }

    // Detail endpoint includes derived warrantyStatus & daysLeft
    const todayAsset = (
      await request(app)
        .get('/api/assets?search=WAR-TODAY')
        .set('Authorization', `Bearer ${token}`)
    ).body.data[0];

    const detail = await request(app)
      .get(`/api/assets/${todayAsset.id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(detail.status).toBe(200);
    expect(detail.body.data.warrantyStatus).toBe('EXPIRING_SOON');
    expect(detail.body.data.daysLeft).toBe(0);
  });

  it('exposes accurate warrantySummary in dashboard stats and filters 14-column report export', async () => {
    const dash = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${token}`);

    expect(dash.status).toBe(200);
    expect(dash.body.data.warrantySummary).toEqual({
      expiringSoon: 2,
      expired: 1,
      active: 1,
      noWarranty: 1,
    });

    const csv = await request(app)
      .get('/api/reports/assets?format=csv&warrantyStatus=EXPIRING_SOON')
      .set('Authorization', `Bearer ${token}`);

    expect(csv.status).toBe(200);
    expect(csv.headers['x-row-count']).toBe('2');
    const lines = csv.text.trim().split(/\r?\n/);
    expect(lines[0]).toContain('Warranty Status');
    expect(lines[0].split(',')).toHaveLength(14);
    expect(lines.slice(1).every((line) => line.includes('EXPIRING_SOON'))).toBe(true);
  });
});
