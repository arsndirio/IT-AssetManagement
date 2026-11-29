import { AssetStatus, HistoryActionType, Prisma } from '@prisma/client';
import { AppError } from '../utils/app-error';

export type LifecycleAction =
  | 'assign'
  | 'return'
  | 'transfer'
  | 'maintenance/start'
  | 'portal/report-issue'
  | 'maintenance/complete'
  | 'maintenance/complete-damaged'
  | 'maintenance/cancel'
  | 'mark-damaged'
  | 'mark-lost'
  | 'restore'
  | 'retire';

export interface TransitionRule {
  from: AssetStatus;
  to: AssetStatus;
  action: LifecycleAction;
  roles: readonly string[];
  historyActionType: HistoryActionType;
}

/**
 * Single source of truth for asset lifecycle state transitions and allowed roles.
 */
export const ASSET_TRANSITIONS: readonly TransitionRule[] = [
  {
    from: AssetStatus.AVAILABLE,
    to: AssetStatus.AVAILABLE,
    action: 'transfer',
    roles: ['ADMIN', 'IT_STAFF'],
    historyActionType: HistoryActionType.TRANSFERRED,
  },
  {
    from: AssetStatus.ASSIGNED,
    to: AssetStatus.ASSIGNED,
    action: 'transfer',
    roles: ['ADMIN', 'IT_STAFF'],
    historyActionType: HistoryActionType.TRANSFERRED,
  },
  {
    from: AssetStatus.AVAILABLE,
    to: AssetStatus.ASSIGNED,
    action: 'assign',
    roles: ['ADMIN', 'IT_STAFF'],
    historyActionType: HistoryActionType.ASSIGNED,
  },
  {
    from: AssetStatus.AVAILABLE,
    to: AssetStatus.UNDER_MAINTENANCE,
    action: 'maintenance/start',
    roles: ['ADMIN', 'IT_STAFF'],
    historyActionType: HistoryActionType.MAINTENANCE_STARTED,
  },
  {
    from: AssetStatus.AVAILABLE,
    to: AssetStatus.DAMAGED,
    action: 'mark-damaged',
    roles: ['ADMIN', 'IT_STAFF'],
    historyActionType: HistoryActionType.STATUS_CHANGED,
  },
  {
    from: AssetStatus.AVAILABLE,
    to: AssetStatus.LOST,
    action: 'mark-lost',
    roles: ['ADMIN', 'IT_STAFF'],
    historyActionType: HistoryActionType.STATUS_CHANGED,
  },
  {
    from: AssetStatus.AVAILABLE,
    to: AssetStatus.RETIRED,
    action: 'retire',
    roles: ['ADMIN'],
    historyActionType: HistoryActionType.RETIRED,
  },
  {
    from: AssetStatus.ASSIGNED,
    to: AssetStatus.AVAILABLE,
    action: 'return',
    roles: ['ADMIN', 'IT_STAFF'],
    historyActionType: HistoryActionType.UNASSIGNED,
  },
  {
    from: AssetStatus.ASSIGNED,
    to: AssetStatus.UNDER_MAINTENANCE,
    action: 'maintenance/start',
    roles: ['ADMIN', 'IT_STAFF'],
    historyActionType: HistoryActionType.MAINTENANCE_STARTED,
  },
  {
    from: AssetStatus.ASSIGNED,
    to: AssetStatus.ASSIGNED,
    action: 'portal/report-issue',
    roles: ['EMPLOYEE'],
    historyActionType: HistoryActionType.STATUS_CHANGED,
  },
  {
    from: AssetStatus.ASSIGNED,
    to: AssetStatus.DAMAGED,
    action: 'mark-damaged',
    roles: ['ADMIN', 'IT_STAFF'],
    historyActionType: HistoryActionType.STATUS_CHANGED,
  },
  {
    from: AssetStatus.ASSIGNED,
    to: AssetStatus.LOST,
    action: 'mark-lost',
    roles: ['ADMIN', 'IT_STAFF'],
    historyActionType: HistoryActionType.STATUS_CHANGED,
  },
  {
    from: AssetStatus.UNDER_MAINTENANCE,
    to: AssetStatus.AVAILABLE,
    action: 'maintenance/complete',
    roles: ['ADMIN', 'IT_STAFF'],
    historyActionType: HistoryActionType.MAINTENANCE_COMPLETED,
  },
  {
    from: AssetStatus.UNDER_MAINTENANCE,
    to: AssetStatus.DAMAGED,
    action: 'maintenance/complete-damaged',
    roles: ['ADMIN', 'IT_STAFF'],
    historyActionType: HistoryActionType.MAINTENANCE_COMPLETED,
  },
  {
    from: AssetStatus.UNDER_MAINTENANCE,
    to: AssetStatus.AVAILABLE,
    action: 'maintenance/cancel',
    roles: ['ADMIN', 'IT_STAFF'],
    historyActionType: HistoryActionType.STATUS_CHANGED,
  },
  {
    from: AssetStatus.DAMAGED,
    to: AssetStatus.UNDER_MAINTENANCE,
    action: 'maintenance/start',
    roles: ['ADMIN', 'IT_STAFF'],
    historyActionType: HistoryActionType.MAINTENANCE_STARTED,
  },
  {
    from: AssetStatus.DAMAGED,
    to: AssetStatus.AVAILABLE,
    action: 'restore',
    roles: ['ADMIN', 'IT_STAFF'],
    historyActionType: HistoryActionType.STATUS_CHANGED,
  },
  {
    from: AssetStatus.DAMAGED,
    to: AssetStatus.RETIRED,
    action: 'retire',
    roles: ['ADMIN'],
    historyActionType: HistoryActionType.RETIRED,
  },
  {
    from: AssetStatus.LOST,
    to: AssetStatus.AVAILABLE,
    action: 'restore',
    roles: ['ADMIN', 'IT_STAFF'],
    historyActionType: HistoryActionType.RESTORED,
  },
  {
    from: AssetStatus.LOST,
    to: AssetStatus.RETIRED,
    action: 'retire',
    roles: ['ADMIN'],
    historyActionType: HistoryActionType.RETIRED,
  },
] as const;

const buildConflictMessage = (action: LifecycleAction, currentStatus: AssetStatus): string => {
  if (currentStatus === AssetStatus.RETIRED) {
    return 'Aset berstatus RETIRED tidak dapat diubah ke status lain (terminal).';
  }
  if (currentStatus === AssetStatus.ASSIGNED && action === 'retire') {
    return 'Return aset terlebih dahulu sebelum melakukan retire.';
  }
  if (
    currentStatus === AssetStatus.UNDER_MAINTENANCE &&
    (action === 'mark-damaged' || action === 'mark-lost' || action === 'retire')
  ) {
    return 'Selesaikan atau batalkan maintenance terlebih dahulu.';
  }

  switch (action) {
    case 'assign':
      return `Aset tidak tersedia (status: ${currentStatus})`;
    case 'return':
      return 'Aset tidak dalam status dipinjam, tidak dapat di-return.';
    case 'transfer':
      return `Transfer tidak dapat dilakukan pada aset berstatus ${currentStatus}.`;
    case 'maintenance/start':
    case 'portal/report-issue':
      return 'Aset tidak dalam kondisi yang valid untuk memulai maintenance.';
    case 'maintenance/complete':
    case 'maintenance/complete-damaged':
    case 'maintenance/cancel':
      return 'Aset tidak dalam status UNDER_MAINTENANCE';
    case 'mark-damaged':
      return `Aset berstatus ${currentStatus} tidak dapat ditandai rusak.`;
    case 'mark-lost':
      return `Aset berstatus ${currentStatus} tidak dapat ditandai hilang.`;
    case 'restore':
      return 'Hanya aset berstatus DAMAGED atau LOST yang dapat di-restore.';
    case 'retire':
      return `Aset berstatus ${currentStatus} tidak dapat di-retire.`;
  }
};

/**
 * Validate whether `role` can execute `action` from `currentStatus`.
 * Throws AppError 403 for unauthorized roles and 409 for invalid state transitions.
 */
export const assertTransition = (
  action: LifecycleAction,
  currentStatus: AssetStatus,
  role: string
): TransitionRule => {
  const rulesForAction = ASSET_TRANSITIONS.filter((t) => t.action === action);
  const roleAllowedForAction = rulesForAction.some((t) => t.roles.includes(role));

  if (!role || !roleAllowedForAction) {
    throw new AppError(403, 'FORBIDDEN', 'Akses ditolak: Izin tidak cukup.');
  }

  const matchedRule = rulesForAction.find(
    (t) => t.from === currentStatus && t.roles.includes(role)
  );

  if (!matchedRule) {
    throw new AppError(409, 'CONFLICT', buildConflictMessage(action, currentStatus));
  }

  return matchedRule;
};

export interface TransferGuardInput {
  currentStatus: AssetStatus;
  currentEmployeeId: string | null;
  currentLocationId: string;
  toEmployeeId?: string;
  toLocationId?: string;
  role: string;
}

/**
 * Domain guard for full asset transfer (custody transfer and/or location relocation).
 */
export const assertTransferTransition = (input: TransferGuardInput) => {
  const rule = assertTransition('transfer', input.currentStatus, input.role);
  const { currentStatus, currentEmployeeId, currentLocationId, toEmployeeId, toLocationId } = input;

  if (!toEmployeeId && !toLocationId) {
    throw new AppError(400, 'BAD_REQUEST', 'Minimal salah satu tujuan (karyawan atau lokasi) harus diisi.');
  }

  if (toEmployeeId && currentStatus !== AssetStatus.ASSIGNED) {
    throw new AppError(
      409,
      'CONFLICT',
      'Transfer pemegang (custody) hanya dapat dilakukan pada aset berstatus ASSIGNED.'
    );
  }

  if (toEmployeeId && toEmployeeId === currentEmployeeId) {
    if (!toLocationId || toLocationId === currentLocationId) {
      throw new AppError(409, 'CONFLICT', 'Tidak ada perubahan pemegang maupun lokasi tujuan (no-op).');
    }
    throw new AppError(
      409,
      'CONFLICT',
      'Aset sudah di-assign ke karyawan tersebut; kosongkan karyawan tujuan bila hanya ingin memindahkan lokasi.'
    );
  }

  if (!toEmployeeId && toLocationId && toLocationId === currentLocationId) {
    throw new AppError(409, 'CONFLICT', 'Tidak ada perubahan lokasi tujuan (aset sudah berada di lokasi tersebut).');
  }

  return {
    rule,
    hasCustodyTransfer: Boolean(toEmployeeId),
    hasLocationTransfer: Boolean(toLocationId && toLocationId !== currentLocationId),
  };
};

/**
 * Build standard AssetHistory metadata containing `{ from, to, reason?, actor }` plus action-specific keys.
 */
export const buildHistoryMetadata = (params: {
  from: AssetStatus;
  to: AssetStatus;
  actor: string;
  reason?: string | null;
  extra?: Prisma.InputJsonObject;
}): Prisma.InputJsonObject => {
  return {
    from: params.from,
    to: params.to,
    ...(params.reason ? { reason: params.reason } : {}),
    actor: params.actor,
    ...(params.extra || {}),
  };
};
