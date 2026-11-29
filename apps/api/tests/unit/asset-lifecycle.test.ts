import { describe, expect, it } from 'vitest';
import { AssetStatus, HistoryActionType } from '@prisma/client';
import {
  ASSET_TRANSITIONS,
  LifecycleAction,
  assertTransferTransition,
  assertTransition,
  buildHistoryMetadata,
} from '../../src/domain/asset-lifecycle';
import { AppError } from '../../src/utils/app-error';

const ALL_STATUSES: AssetStatus[] = [
  AssetStatus.AVAILABLE,
  AssetStatus.ASSIGNED,
  AssetStatus.UNDER_MAINTENANCE,
  AssetStatus.DAMAGED,
  AssetStatus.LOST,
  AssetStatus.RETIRED,
];

const ALL_ACTIONS: LifecycleAction[] = [
  'assign',
  'return',
  'transfer',
  'maintenance/start',
  'portal/report-issue',
  'maintenance/complete',
  'maintenance/complete-damaged',
  'maintenance/cancel',
  'mark-damaged',
  'mark-lost',
  'restore',
  'retire',
];

const TEST_ROLES = ['ADMIN', 'IT_STAFF', 'EMPLOYEE', 'GUEST', ''] as const;

describe('Domain: asset-lifecycle', () => {
  it('evaluates full transition matrix (status x action x role) against ASSET_TRANSITIONS', () => {
    for (const status of ALL_STATUSES) {
      for (const action of ALL_ACTIONS) {
        for (const role of TEST_ROLES) {
          const matchingRule = ASSET_TRANSITIONS.find(
            (r) => r.action === action && r.from === status && r.roles.includes(role)
          );

          if (matchingRule) {
            const rule = assertTransition(action, status, role);
            expect(rule.from).toBe(status);
            expect(rule.to).toBe(matchingRule.to);
            expect(rule.historyActionType).toBe(matchingRule.historyActionType);
            continue;
          }

          const roleHasActionAnywhere = ASSET_TRANSITIONS.some(
            (r) => r.action === action && r.roles.includes(role)
          );

          let caught: unknown;
          try {
            assertTransition(action, status, role);
          } catch (err) {
            caught = err;
          }

          expect(caught).toBeInstanceOf(AppError);
          const appErr = caught as AppError;
          if (!role || !roleHasActionAnywhere) {
            expect(appErr.statusCode).toBe(403);
            expect(appErr.code).toBe('FORBIDDEN');
          } else {
            expect(appErr.statusCode).toBe(409);
            expect(appErr.code).toBe('CONFLICT');
          }
        }
      }
    }
  });

  it('forbids ASSIGNED -> retire with 409 CONFLICT', () => {
    expect(() => assertTransition('retire', AssetStatus.ASSIGNED, 'ADMIN')).toThrowError(
      'Return aset terlebih dahulu sebelum melakukan retire.'
    );
    try {
      assertTransition('retire', AssetStatus.ASSIGNED, 'ADMIN');
    } catch (err: any) {
      expect(err.statusCode).toBe(409);
    }
  });

  it('restricts retire exclusively to ADMIN (IT_STAFF receives 403)', () => {
    for (const status of [AssetStatus.AVAILABLE, AssetStatus.DAMAGED, AssetStatus.LOST]) {
      expect(assertTransition('retire', status, 'ADMIN').to).toBe(AssetStatus.RETIRED);
      try {
        assertTransition('retire', status, 'IT_STAFF');
        throw new Error('Expected 403');
      } catch (err: any) {
        expect(err).toBeInstanceOf(AppError);
        expect(err.statusCode).toBe(403);
      }
    }
  });

  it('blocks mark-damaged, mark-lost, and retire from UNDER_MAINTENANCE with 409', () => {
    for (const action of ['mark-damaged', 'mark-lost', 'retire'] as LifecycleAction[]) {
      try {
        assertTransition(action, AssetStatus.UNDER_MAINTENANCE, 'ADMIN');
        throw new Error(`Expected 409 for UNDER_MAINTENANCE -> ${action}`);
      } catch (err: any) {
        expect(err).toBeInstanceOf(AppError);
        expect(err.statusCode).toBe(409);
        expect(err.message).toBe('Selesaikan atau batalkan maintenance terlebih dahulu.');
      }
    }
  });

  it('treats RETIRED as strictly terminal across every lifecycle action', () => {
    for (const action of ALL_ACTIONS) {
      const role = action === 'portal/report-issue' ? 'EMPLOYEE' : 'ADMIN';
      try {
        assertTransition(action, AssetStatus.RETIRED, role);
        throw new Error(`Expected RETIRED -> ${action} to fail`);
      } catch (err: any) {
        expect(err).toBeInstanceOf(AppError);
        expect(err.statusCode).toBe(409);
        expect(err.message).toContain('terminal');
      }
    }
  });

  it('validates portal/report-issue role and state boundaries', () => {
    const ok = assertTransition('portal/report-issue', AssetStatus.ASSIGNED, 'EMPLOYEE');
    expect(ok.to).toBe(AssetStatus.ASSIGNED);
    expect(ok.historyActionType).toBe(HistoryActionType.STATUS_CHANGED);

    for (const nonAssigned of [
      AssetStatus.AVAILABLE,
      AssetStatus.UNDER_MAINTENANCE,
      AssetStatus.DAMAGED,
      AssetStatus.LOST,
      AssetStatus.RETIRED,
    ]) {
      try {
        assertTransition('portal/report-issue', nonAssigned, 'EMPLOYEE');
        throw new Error('Expected 409');
      } catch (err: any) {
        expect(err.statusCode).toBe(409);
      }
    }

    for (const forbiddenRole of ['ADMIN', 'IT_STAFF']) {
      try {
        assertTransition('portal/report-issue', AssetStatus.ASSIGNED, forbiddenRole);
        throw new Error('Expected 403');
      } catch (err: any) {
        expect(err.statusCode).toBe(403);
      }
    }
  });

  describe('assertTransferTransition', () => {
    it('allows relocation on AVAILABLE and custody/relocation/both on ASSIGNED', () => {
      const availReloc = assertTransferTransition({
        currentStatus: AssetStatus.AVAILABLE,
        currentEmployeeId: null,
        currentLocationId: 'loc-1',
        toLocationId: 'loc-2',
        role: 'IT_STAFF',
      });
      expect(availReloc.hasCustodyTransfer).toBe(false);
      expect(availReloc.hasLocationTransfer).toBe(true);

      const custodyOnly = assertTransferTransition({
        currentStatus: AssetStatus.ASSIGNED,
        currentEmployeeId: 'emp-1',
        currentLocationId: 'loc-1',
        toEmployeeId: 'emp-2',
        role: 'ADMIN',
      });
      expect(custodyOnly.hasCustodyTransfer).toBe(true);
      expect(custodyOnly.hasLocationTransfer).toBe(false);

      const both = assertTransferTransition({
        currentStatus: AssetStatus.ASSIGNED,
        currentEmployeeId: 'emp-1',
        currentLocationId: 'loc-1',
        toEmployeeId: 'emp-2',
        toLocationId: 'loc-2',
        role: 'IT_STAFF',
      });
      expect(both.hasCustodyTransfer).toBe(true);
      expect(both.hasLocationTransfer).toBe(true);
    });

    it('rejects empty targets (400), custody on non-ASSIGNED (409), and no-op transfers (409)', () => {
      expect(() =>
        assertTransferTransition({
          currentStatus: AssetStatus.AVAILABLE,
          currentEmployeeId: null,
          currentLocationId: 'loc-1',
          role: 'ADMIN',
        })
      ).toThrowError();

      try {
        assertTransferTransition({
          currentStatus: AssetStatus.AVAILABLE,
          currentEmployeeId: null,
          currentLocationId: 'loc-1',
          toEmployeeId: 'emp-2',
          role: 'ADMIN',
        });
        throw new Error('Expected 409');
      } catch (err: any) {
        expect(err.statusCode).toBe(409);
      }

      try {
        assertTransferTransition({
          currentStatus: AssetStatus.ASSIGNED,
          currentEmployeeId: 'emp-1',
          currentLocationId: 'loc-1',
          toEmployeeId: 'emp-1',
          toLocationId: 'loc-1',
          role: 'ADMIN',
        });
        throw new Error('Expected 409');
      } catch (err: any) {
        expect(err.statusCode).toBe(409);
      }

      try {
        assertTransferTransition({
          currentStatus: AssetStatus.AVAILABLE,
          currentEmployeeId: null,
          currentLocationId: 'loc-1',
          toLocationId: 'loc-1',
          role: 'ADMIN',
        });
        throw new Error('Expected 409');
      } catch (err: any) {
        expect(err.statusCode).toBe(409);
      }
    });
  });

  it('builds consistent history metadata with optional reason and extra keys', () => {
    expect(
      buildHistoryMetadata({
        from: AssetStatus.AVAILABLE,
        to: AssetStatus.ASSIGNED,
        actor: 'user-1',
        extra: { employeeId: 'emp-1' },
      })
    ).toEqual({
      from: AssetStatus.AVAILABLE,
      to: AssetStatus.ASSIGNED,
      actor: 'user-1',
      employeeId: 'emp-1',
    });

    expect(
      buildHistoryMetadata({
        from: AssetStatus.DAMAGED,
        to: AssetStatus.RETIRED,
        reason: 'Hardware obsolete',
        actor: 'admin-1',
      })
    ).toEqual({
      from: AssetStatus.DAMAGED,
      to: AssetStatus.RETIRED,
      reason: 'Hardware obsolete',
      actor: 'admin-1',
    });
  });
});
