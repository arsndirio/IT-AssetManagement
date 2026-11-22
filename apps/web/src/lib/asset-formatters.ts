import dayjs from 'dayjs';

export const ASSET_STATUS_META: Record<
  string,
  { label: string; color: string; bg: string }
> = {
  AVAILABLE:         { label: 'Tersedia',    color: '#16a34a', bg: '#f0fdf4' },
  ASSIGNED:          { label: 'Dipakai',     color: '#009CCF', bg: 'rgba(0,156,207,0.10)' },
  UNDER_MAINTENANCE: { label: 'Maintenance', color: '#d97706', bg: '#fffbeb' },
  DAMAGED:           { label: 'Rusak',       color: '#ea580c', bg: '#fff7ed' },
  LOST:              { label: 'Hilang',      color: '#dc2626', bg: '#fef2f2' },
  RETIRED:           { label: 'Pensiun',     color: '#6B7280', bg: '#F3F4F6' },
};

export type AssetWarrantyStatus =
  | 'EXPIRING_SOON'
  | 'EXPIRED'
  | 'ACTIVE'
  | 'NO_WARRANTY';

export const ASSET_WARRANTY_META: Record<
  AssetWarrantyStatus,
  { label: string; color: string; bg: string; border: string }
> = {
  EXPIRING_SOON: { label: 'Segera Habis',  color: '#d97706', bg: '#fffbeb', border: '#fde68a' },
  EXPIRED:       { label: 'Kedaluwarsa',   color: '#dc2626', bg: '#fef2f2', border: '#fecaca' },
  ACTIVE:        { label: 'Aktif',         color: '#16a34a', bg: '#f0fdf4', border: '#bbf7d0' },
  NO_WARRANTY:   { label: 'Tanpa Garansi', color: '#6B7280', bg: '#F3F4F6', border: '#E5E7EB' },
};

export const WARRANTY_STATUS_OPTIONS: Array<{ value: AssetWarrantyStatus; label: string }> = [
  { value: 'EXPIRING_SOON', label: 'Segera Habis (0–30 hari)' },
  { value: 'EXPIRED',       label: 'Kedaluwarsa' },
  { value: 'ACTIVE',        label: 'Aktif (>30 hari)' },
  { value: 'NO_WARRANTY',   label: 'Tanpa Garansi' },
];

export const formatWarrantyDaysLeft = (
  status?: string | null,
  daysLeft?: number | null
): string => {
  if (!status || status === 'NO_WARRANTY' || daysLeft === null || daysLeft === undefined) {
    return '';
  }
  if (status === 'EXPIRED') {
    return `${Math.abs(daysLeft)} hari lalu`;
  }
  if (daysLeft === 0) {
    return 'Berakhir hari ini';
  }
  return `${daysLeft} hari lagi`;
};

export const parseVendorContact = (
  raw: unknown
): { phone: string; email: string; legacyText: string } => {
  if (!raw) return { phone: '', email: '', legacyText: '' };
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return { phone: '', email: '', legacyText: '' };
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return {
          phone: parsed.phone ? String(parsed.phone).trim() : '',
          email: parsed.email ? String(parsed.email).trim() : '',
          legacyText: '',
        };
      }
    } catch {
      return { phone: '', email: '', legacyText: trimmed };
    }
    return { phone: '', email: '', legacyText: trimmed };
  }
  if (typeof raw === 'object' && !Array.isArray(raw)) {
    const record = raw as Record<string, unknown>;
    return {
      phone: record.phone ? String(record.phone).trim() : '',
      email: record.email ? String(record.email).trim() : '',
      legacyText: '',
    };
  }
  return { phone: '', email: '', legacyText: String(raw) };
};

export const ASSET_CONDITION_META: Record<
  string,
  { label: string; color: string; bg: string }
> = {
  NEW:     { label: 'Baru',        color: '#0284c7', bg: '#f0f9ff' },
  GOOD:    { label: 'Baik',        color: '#16a34a', bg: '#f0fdf4' },
  FAIR:    { label: 'Cukup',       color: '#d97706', bg: '#fffbeb' },
  POOR:    { label: 'Kurang Baik', color: '#ea580c', bg: '#fff7ed' },
  DAMAGED: { label: 'Rusak',       color: '#dc2626', bg: '#fef2f2' },
};

export const ASSET_HISTORY_LABELS: Record<
  string,
  { label: string; color: string }
> = {
  CREATED:               { label: 'Dibuat',              color: 'blue' },
  UPDATED:               { label: 'Diperbarui',          color: 'cyan' },
  ASSIGNED:              { label: 'Di-assign',           color: 'blue' },
  UNASSIGNED:            { label: 'Dikembalikan',        color: 'green' },
  TRANSFERRED:           { label: 'Ditransfer',          color: 'purple' },
  MAINTENANCE_STARTED:   { label: 'Mulai Maintenance',   color: 'orange' },
  MAINTENANCE_COMPLETED: { label: 'Selesai Maintenance', color: 'green' },
  STATUS_CHANGED:        { label: 'Perubahan Status',    color: 'gold' },
  RETIRED:               { label: 'Dipensiunkan',        color: 'default' },
  RESTORED:              { label: 'Dipulihkan',          color: 'green' },
};

export const MAINTENANCE_STATUS_LABELS: Record<
  string,
  { label: string; color: string }
> = {
  IN_PROGRESS: { label: 'Berjalan',    color: 'orange' },
  COMPLETED:   { label: 'Selesai',     color: 'green' },
  CANCELLED:   { label: 'Dibatalkan',  color: 'red' },
};

export const resolveAssetPhotoUrl = (photoUrl?: string | null): string | null => {
  if (!photoUrl) return null;
  if (/^https?:\/\//i.test(photoUrl)) return photoUrl;
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3003/api';
  const origin = apiUrl.replace(/\/api\/?$/, '');
  const normalized = photoUrl.startsWith('/') ? photoUrl : `/${photoUrl}`;
  return `${origin}${normalized}`;
};

export const formatAssetDate = (value?: string | Date | null): string => {
  if (!value) return '—';
  const parsed = dayjs(value);
  return parsed.isValid() ? parsed.format('DD MMM YYYY') : '—';
};

export const formatAssetDateTime = (value?: string | Date | null): string => {
  if (!value) return '—';
  const parsed = dayjs(value);
  return parsed.isValid() ? parsed.format('DD MMM YYYY HH:mm') : '—';
};

export const formatAssetCurrency = (value?: string | number | null): string => {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  if (!Number.isFinite(num)) return '—';
  return `Rp ${num.toLocaleString('id-ID')}`;
};

export const formatAssetNotes = (notes: unknown): string => {
  if (!notes) return '—';
  if (typeof notes === 'string') {
    const trimmed = notes.trim();
    if (!trimmed) return '—';
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) return parsed.join(', ');
      if (typeof parsed === 'object' && parsed !== null) return JSON.stringify(parsed);
      return String(parsed);
    } catch {
      return trimmed;
    }
  }
  if (Array.isArray(notes)) return notes.join(', ');
  return JSON.stringify(notes);
};
