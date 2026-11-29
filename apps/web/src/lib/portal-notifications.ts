import type { PortalNotificationItem } from '@/hooks/use-portal';

export interface DescribedPortalNotice {
  tone: 'error' | 'warning' | 'success' | 'info';
  badge: string;
  title: string;
  description: string;
}

const cleanNote = (raw?: string | null): string | null => {
  if (!raw) return null;
  return raw
    .replace(/^\[(Tidak Bisa Diperbaiki -> DAMAGED|Tidak Bisa Diperbaiki -> Rusak Permanen|Ditutup Otomatis \([^)]+\)|Auto-Return[^\]]*)\]\s*/i, '')
    .trim() || null;
};

export function describePortalNotification(item: PortalNotificationItem): DescribedPortalNotice {
  const note = cleanNote(item.resolutionNote);

  if (item.assetStatus === 'RETIRED') {
    return {
      tone: 'error',
      badge: 'Dipensiunkan',
      title: 'Perangkat tidak dapat diperbaiki & telah dipensiunkan',
      description:
        note ||
        'Perangkat dinyatakan tidak layak operasional dan telah dipensiunkan oleh Admin IT.',
    };
  }

  if (item.assetStatus === 'DAMAGED') {
    return {
      tone: 'error',
      badge: 'Rusak / Tidak Bisa Diperbaiki',
      title: 'Perangkat dinyatakan rusak oleh Tim IT',
      description:
        note ||
        'Tim IT memeriksa perangkat ini dan menyatakan mengalami kerusakan sehingga ditarik dari pemakaian.',
    };
  }

  if (item.assetStatus === 'LOST') {
    return {
      tone: 'error',
      badge: 'Hilang',
      title: 'Status perangkat ditandai hilang',
      description: note || 'Status perangkat diubah menjadi hilang oleh Tim IT / Admin.',
    };
  }

  if (item.ticketStatus === 'IN_PROGRESS' || item.assetStatus === 'UNDER_MAINTENANCE') {
    const handler = item.vendorName || item.technician;
    const handlerNote = handler ? `Ditangani oleh ${handler}. ` : '';
    const issuePart = item.problemDesc ? `Keluhan: "${item.problemDesc}".` : '';
    return {
      tone: 'warning',
      badge: 'Sedang Maintenance',
      title: 'Perangkat sedang dalam perbaikan Tim IT',
      description: `${handlerNote}${issuePart || 'Unit sementara dilepas dari daftar perangkat aktif Anda selama servis berlangsung.'}`.trim(),
    };
  }

  if (item.ticketStatus === 'COMPLETED') {
    const isReassigned = item.assetStatus === 'ASSIGNED';
    return {
      tone: 'success',
      badge: 'Perbaikan Selesai',
      title: isReassigned
        ? 'Perbaikan selesai & perangkat sudah kembali ke Anda'
        : 'Perbaikan selesai — perangkat siap dipakai kembali',
      description:
        note ||
        (isReassigned
          ? 'Perangkat telah selesai diperbaiki dan aktif kembali di akun Anda.'
          : 'Perbaikan telah selesai. Silakan koordinasi dengan Tim IT untuk serah terima ulang.'),
    };
  }

  if (item.ticketStatus === 'CANCELLED') {
    return {
      tone: 'info',
      badge: 'Laporan Ditutup',
      title: 'Tidak ditemukan kerusakan — perangkat aman dipakai',
      description:
        note ||
        'Tim IT telah meninjau laporan Anda dan menutup tiket karena perangkat tetap aman digunakan.',
    };
  }

  return {
    tone: 'warning',
    badge: 'Menunggu IT',
    title: 'Laporan kerusakan menunggu tinjauan Tim IT',
    description: item.problemDesc ? `Keluhan: "${item.problemDesc}"` : 'Menunggu respons Tim IT.',
  };
}

export function getPortalNoticeKey(item: PortalNotificationItem): string {
  return `${item.id}:${item.updatedAt}:${item.assetStatus}:${item.ticketStatus}`;
}

const storageKey = (userId?: string) => `portal_dismissed_notices_${userId || 'anon'}`;

export function readDismissedNoticeKeys(userId?: string): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(storageKey(userId));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveDismissedNoticeKeys(userId: string | undefined, keys: string[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKey(userId), JSON.stringify(keys.slice(-50)));
    window.dispatchEvent(new Event('portal-notices-updated'));
  } catch {
    // Ignore storage quota issues
  }
}
