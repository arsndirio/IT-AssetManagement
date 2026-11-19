import { AssetStatus, HistoryActionType, Prisma } from '@prisma/client';
import { AppError } from '../utils/app-error';

export type LifecycleAction =
  | 'assign'
  | 'return'
  | 'maintenance/start'
  | 'portal/report-issue'
  | 'maintenance/complete'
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
    to: AssetStatus.UNDER_MAINTENANCE,
    action: 'portal/report-issue',
    roles: ['EMPLOYEE'],
    historyActionType: HistoryActionType.MAINTENANCE_STARTED,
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
    case 'maintenance/start':
    case 'portal/report-issue':
      return 'Aset tidak dalam kondisi yang valid untuk memulai maintenance.';
    case 'maintenance/complete':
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
