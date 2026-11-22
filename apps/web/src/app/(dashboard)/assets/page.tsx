"use client";

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Table, Button, Modal, Form, Input, InputNumber, Select, DatePicker,
  Space, Popconfirm, Tag, Upload, message, Timeline, Tabs, Dropdown,
  Skeleton, Empty, Tooltip, Collapse, Pagination, Image, Descriptions
} from 'antd';
import {
  PlusOutlined, EditOutlined, DeleteOutlined, SearchOutlined,
  UploadOutlined, PictureOutlined, UserAddOutlined, RollbackOutlined,
  ClockCircleOutlined, ToolOutlined, CheckCircleOutlined,
  ExportOutlined,
  SwapOutlined, MoreOutlined, ReloadOutlined, CaretRightOutlined,
  WarningOutlined, QuestionCircleOutlined, StopOutlined,
  CloseCircleOutlined, UndoOutlined, MinusCircleOutlined,
  QrcodeOutlined, PrinterOutlined, DownloadOutlined, EyeOutlined
} from '@ant-design/icons';
import {
  useAssets, useCreateAsset, useUpdateAsset, useDeleteAsset,
  useUploadAssetPhoto, useAssignAsset, useReturnAsset, useAssetById,
  useStartMaintenance, useCompleteMaintenance, useTransferAsset,
  useMarkAssetDamaged, useMarkAssetLost, useRestoreAsset, useRetireAsset,
  downloadAssetQrPng
} from '@/hooks/use-assets';
import AssetQrImage from '@/components/AssetQrImage';
import { useCancelMaintenanceRecord } from '@/hooks/use-maintenance';
import ReasonModal from '@/components/ReasonModal';
import WarrantyStatusBadge from '@/components/WarrantyStatusBadge';
import { WARRANTY_STATUS_OPTIONS } from '@/lib/asset-formatters';
import { useCategories, useBrands, useLocations, useVendors } from '@/hooks/use-master-data';
import { useEmployees } from '@/hooks/use-employees';
import { useAuthStore } from '@/stores/auth-store';
import dayjs from 'dayjs';

const { Option } = Select;

// ─── Color / Design tokens (inline styles, no Tailwind) ───────────────────────
const c = {
  brand: '#009CCF',
  brandLight: 'rgba(0,156,207,0.08)',
  white: '#FFFFFF',
  bg: '#F8F9FA',
  border: '#E5E7EB',
  textPrimary: '#111827',
  textSecondary: '#53565A',
  textMuted: '#9CA3AF',
  success: '#16a34a',
  successBg: '#f0fdf4',
  successBorder: '#bbf7d0',
  warning: '#d97706',
  warningBg: '#fffbeb',
  warningBorder: '#fde68a',
  danger: '#dc2626',
  dangerBg: '#fef2f2',
  dangerBorder: '#fecaca',
  neutral: '#6b7280',
  neutralBg: '#f9fafb',
  neutralBorder: '#e5e7eb',
  purple: '#7c3aed',
  purpleBg: '#f5f3ff',
  purpleBorder: '#ddd6fe',
  damaged: '#ea580c',
  damagedBg: '#fff7ed',
  damagedBorder: '#fed7aa',
};

// ─── Status helpers ────────────────────────────────────────────────────────────
const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; border: string }> = {
  AVAILABLE:         { label: 'Tersedia',    color: c.success, bg: c.successBg,  border: c.successBorder },
  ASSIGNED:          { label: 'Dipakai',     color: c.brand,   bg: c.brandLight, border: 'rgba(0,156,207,0.2)' },
  UNDER_MAINTENANCE: { label: 'Maintenance', color: c.warning, bg: c.warningBg,  border: c.warningBorder },
  DAMAGED:           { label: 'Rusak',       color: c.damaged, bg: c.damagedBg,  border: c.damagedBorder },
  LOST:              { label: 'Hilang',      color: c.danger,  bg: c.dangerBg,   border: c.dangerBorder },
  RETIRED:           { label: 'Pensiun',     color: c.neutral, bg: c.neutralBg,  border: c.neutralBorder },
};

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] ?? { label: status, color: c.neutral, bg: c.neutralBg, border: c.neutralBorder };
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center',
      padding: '2px 10px', borderRadius: 4,
      fontSize: 12, fontWeight: 600,
      color: cfg.color, backgroundColor: cfg.bg,
      border: `1px solid ${cfg.border}`,
      whiteSpace: 'nowrap',
    }}>
      {cfg.label}
    </span>
  );
}

const API_ORIGIN = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3003/api').replace(/\/api\/?$/, '');

const resolveAssetPhotoUrl = (photoUrl?: string | null): string | null => {
  if (!photoUrl) return null;
  if (/^https?:\/\//i.test(photoUrl)) return photoUrl;
  return `${API_ORIGIN}${photoUrl.startsWith('/') ? '' : '/'}${photoUrl}`;
};

const CONDITION_CONFIG: Record<string, { label: string; color: string }> = {
  NEW:     { label: 'Baru (NEW)',     color: 'cyan' },
  GOOD:    { label: 'Baik (GOOD)',    color: 'green' },
  FAIR:    { label: 'Cukup (FAIR)',   color: 'blue' },
  POOR:    { label: 'Kurang (POOR)',  color: 'orange' },
  DAMAGED: { label: 'Rusak (DAMAGED)', color: 'red' },
};

function ConditionBadge({ condition }: { condition?: string | null }) {
  if (!condition) return <span>-</span>;
  const cfg = CONDITION_CONFIG[condition] ?? { label: condition, color: 'default' };
  return <Tag color={cfg.color} style={{ margin: 0 }}>{cfg.label}</Tag>;
}

// ─── Status Tabs ──────────────────────────────────────────────────────────────
const STATUS_TABS = [
  { key: '', label: 'Semua' },
  { key: 'AVAILABLE', label: 'Tersedia' },
  { key: 'ASSIGNED', label: 'Dipakai' },
  { key: 'UNDER_MAINTENANCE', label: 'Maintenance' },
  { key: 'DAMAGED', label: 'Rusak' },
  { key: 'LOST', label: 'Hilang' },
  { key: 'RETIRED', label: 'Pensiun' },
];

type ReasonActionType = 'mark-damaged' | 'mark-lost' | 'restore' | 'retire' | 'cancel-maintenance';

const REASON_MODAL_META: Record<ReasonActionType, {
  title: string;
  description: (status?: string) => string;
  confirmText: string;
  placeholder: string;
  danger: boolean;
  accentColor: string;
}> = {
  'mark-damaged': {
    title: 'Tandai Aset Rusak (DAMAGED)',
    description: (status) =>
      status === 'ASSIGNED'
        ? 'Aset akan ditandai rusak dan peminjaman aktif otomatis dikembalikan ([Auto-Return]).'
        : 'Aset akan dipindahkan ke status Rusak (DAMAGED).',
    confirmText: 'Tandai Rusak',
    placeholder: 'Contoh: Layar retak karena terjatuh saat mobilisasi',
    danger: false,
    accentColor: c.damaged,
  },
  'mark-lost': {
    title: 'Tandai Aset Hilang (LOST)',
    description: (status) =>
      status === 'ASSIGNED'
        ? 'Aset akan ditandai hilang dan peminjaman aktif otomatis ditutup ([Auto-Return] Marked lost).'
        : 'Aset akan ditandai Hilang (LOST). Pastikan pemeriksaan fisik sudah dilakukan.',
    confirmText: 'Tandai Hilang',
    placeholder: 'Contoh: Tidak ditemukan saat stok opname Q4 di Gudang',
    danger: true,
    accentColor: c.danger,
  },
  restore: {
    title: 'Pulihkan Aset ke Tersedia',
    description: () => 'Aset akan dipulihkan ke status Tersedia (AVAILABLE) dan siap digunakan kembali.',
    confirmText: 'Pulihkan Aset',
    placeholder: 'Contoh: Perangkat ditemukan kembali dalam kondisi baik',
    danger: false,
    accentColor: c.success,
  },
  retire: {
    title: 'Pensiunkan Aset (RETIRED)',
    description: () => 'Peringatan: Status Pensiun (RETIRED) bersifat final. Aset tidak dapat diubah ke status lain setelah ini.',
    confirmText: 'Konfirmasi Retire',
    placeholder: 'Contoh: Usia pakai habis dan tidak ekonomis untuk diperbaiki',
    danger: true,
    accentColor: c.danger,
  },
  'cancel-maintenance': {
    title: 'Batalkan Maintenance',
    description: () => 'Record maintenance aktif akan dibatalkan (CANCELLED) dan aset dikembalikan ke status Tersedia (AVAILABLE).',
    confirmText: 'Batalkan Maintenance',
    placeholder: 'Contoh: Salah input tiket atau perbaikan dibatalkan vendor',
    danger: true,
    accentColor: c.danger,
  },
};

const HISTORY_ACTION_LABELS: Record<string, { label: string; color: string }> = {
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

// ─── Asset context info panel inside modals ───────────────────────────────────
function AssetInfoBanner({ asset, accentColor = c.brand }: { asset: any; accentColor?: string }) {
  if (!asset) return null;
  return (
    <div style={{
      marginBottom: 20, padding: '10px 14px', borderRadius: 6,
      backgroundColor: `${accentColor}12`, border: `1px solid ${accentColor}30`,
    }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: accentColor, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>
        Aset Dipilih
      </div>
      <div style={{ fontSize: 14, fontWeight: 600, color: c.textPrimary }}>{asset.model}</div>
      <div style={{ fontSize: 12, color: c.textMuted, marginTop: 2 }}>{asset.assetTag}</div>
    </div>
  );
}

// ─── renderNotes ──────────────────────────────────────────────────────────────
function renderNotes(notes: any): string {
  if (!notes) return '-';
  if (typeof notes === 'string') {
    try {
      const parsed = JSON.parse(notes);
      if (Array.isArray(parsed)) return parsed.join(', ');
      if (typeof parsed === 'object') return JSON.stringify(parsed);
      return String(parsed);
    } catch { return notes; }
  }
  if (Array.isArray(notes)) return notes.join(', ');
  return JSON.stringify(notes);
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function AssetsPage() {
  // ── Modal state ──
  const [isModalOpen, setIsModalOpen]                     = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen]         = useState(false);
  const [isAssignModalOpen, setIsAssignModalOpen]         = useState(false);
  const [isReturnModalOpen, setIsReturnModalOpen]         = useState(false);
  const [isHistoryModalOpen, setIsHistoryModalOpen]       = useState(false);
  const [isStartMaintModalOpen, setIsStartMaintModalOpen] = useState(false);
  const [isCompleteMaintModalOpen, setIsCompleteMaintModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen]     = useState(false);
  const [reasonAction, setReasonAction]                   = useState<ReasonActionType | null>(null);
  const [qrModalAsset, setQrModalAsset]                   = useState<any>(null);
  const [downloadingQr, setDownloadingQr]                 = useState(false);

  // ── Entity state ──
  const [editingId, setEditingId]           = useState<string | null>(null);
  const [uploadingId, setUploadingId]       = useState<string | null>(null);
  const [activeAsset, setActiveAsset]       = useState<any>(null);
  const [historyAssetId, setHistoryAssetId] = useState<string | null>(null);
  const [fileList, setFileList]             = useState<any[]>([]);

  // ── Filter / pagination / sort state ──
  const [searchText, setSearchText]         = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage]                     = useState(1);
  const [limit, setLimit]                   = useState(10);
  const [statusFilter, setStatusFilter]     = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string | undefined>(undefined);
  const [warrantyFilter, setWarrantyFilter] = useState<string | undefined>(undefined);
  const router = useRouter();
  const [sortBy, setSortBy]                 = useState<string>('createdAt');
  const [sortOrder, setSortOrder]           = useState<'asc' | 'desc'>('desc');

  // ── Forms ──
  const [form]              = Form.useForm();
  const [assignForm]        = Form.useForm();
  const [returnForm]        = Form.useForm();
  const [startMaintForm]    = Form.useForm();
  const [completeMaintForm] = Form.useForm();
  const [transferForm]      = Form.useForm();

  // ── Data hooks ──
  const { data: assetsData, isLoading, refetch } = useAssets({
    page,
    limit,
    search: debouncedSearch,
    status: statusFilter || undefined,
    categoryId: categoryFilter,
    warrantyStatus: warrantyFilter,
    sortBy,
    sortOrder,
  });

  const assets = assetsData?.data ?? [];
  const meta   = assetsData?.meta ?? { total: 0, page: 1, limit: 10 };

  React.useEffect(() => {
    const h = setTimeout(() => {
      setDebouncedSearch(searchText);
      setPage(1);
    }, 500);
    return () => clearTimeout(h);
  }, [searchText]);

  const { data: categories,  isLoading: isLoadingCats }      = useCategories();
  const { data: brands,      isLoading: isLoadingBrands }    = useBrands();
  const { data: locations,   isLoading: isLoadingLocs }      = useLocations();
  const { data: vendors,     isLoading: isLoadingVendors }   = useVendors();
  const { data: employees,   isLoading: isLoadingEmployees } = useEmployees();
  const { data: assetHistoryData, isLoading: isLoadingHistory } = useAssetById(historyAssetId);
  const { user } = useAuthStore();
  const isAdmin = user?.role?.name === 'ADMIN';

  // ── Mutations ──
  const createMutation        = useCreateAsset();
  const updateMutation        = useUpdateAsset();
  const deleteMutation        = useDeleteAsset();
  const uploadMutation        = useUploadAssetPhoto();
  const assignMutation        = useAssignAsset();
  const returnMutation        = useReturnAsset();
  const startMaintMutation    = useStartMaintenance();
  const completeMaintMutation = useCompleteMaintenance();
  const transferMutation      = useTransferAsset();
  const markDamagedMutation   = useMarkAssetDamaged();
  const markLostMutation      = useMarkAssetLost();
  const restoreMutation       = useRestoreAsset();
  const retireMutation        = useRetireAsset();
  const cancelMaintMutation   = useCancelMaintenanceRecord();

  // ── Handlers ──
  const handleOpenModal = (record?: any) => {
    if (record) {
      setEditingId(record.id);
      const specPairs =
        record.specifications && typeof record.specifications === 'object' && !Array.isArray(record.specifications)
          ? Object.entries(record.specifications).map(([key, value]) => ({
              key,
              value: value !== undefined && value !== null ? String(value) : '',
            }))
          : [];
      form.setFieldsValue({
        name:           record.model,
        assetTag:       record.assetTag,
        serialNumber:   record.serialNumber,
        condition:      record.condition || 'GOOD',
        categoryId:     record.categoryId,
        brandId:        record.brandId,
        locationId:     record.locationId,
        vendorId:       record.vendorId,
        purchaseCost:   record.purchasePrice ? Number(record.purchasePrice) : undefined,
        purchaseDate:   record.purchaseDate  ? dayjs(record.purchaseDate)  : undefined,
        warrantyExpiry: record.warrantyExpiry ? dayjs(record.warrantyExpiry) : undefined,
        notes:          record.notes ?? undefined,
        specPairs,
      });
    } else {
      setEditingId(null);
      form.resetFields();
      form.setFieldsValue({ condition: 'GOOD', specPairs: [] });
    }
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    form.resetFields();
    setEditingId(null);
  };

  const handleSubmit = async (values: any) => {
    const { specPairs, ...rest } = values;
    const specEntries = Array.isArray(specPairs)
      ? specPairs
          .filter((p: any) => p && typeof p.key === 'string' && p.key.trim().length > 0)
          .map((p: any) => [p.key.trim(), typeof p.value === 'string' ? p.value.trim() : p.value])
      : [];
    const specifications = specEntries.length > 0 ? Object.fromEntries(specEntries) : null;
    const trimmedNotes = typeof rest.notes === 'string' ? rest.notes.trim() : '';
    const trimmedAssetTag = typeof rest.assetTag === 'string' ? rest.assetTag.trim() : '';
    const { assetTag: _ignoredAssetTag, ...restWithoutTag } = rest;

    const payload = {
      ...restWithoutTag,
      ...(editingId ? {} : trimmedAssetTag ? { assetTag: trimmedAssetTag } : {}),
      vendorId:       editingId ? (rest.vendorId ?? null) : rest.vendorId,
      purchaseCost:   editingId ? (rest.purchaseCost ?? null) : rest.purchaseCost,
      purchaseDate:   rest.purchaseDate ? rest.purchaseDate.toISOString() : (editingId ? null : undefined),
      warrantyExpiry: rest.warrantyExpiry ? rest.warrantyExpiry.toISOString() : (editingId ? null : undefined),
      specifications,
      notes:          trimmedNotes ? trimmedNotes : null,
    };
    try {
      if (editingId) {
        await updateMutation.mutateAsync({ id: editingId, data: payload });
      } else {
        await createMutation.mutateAsync(payload);
      }
      handleCloseModal();
    } catch {
      // Error toast ditangani oleh mutation hook onError
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteMutation.mutateAsync(id);
    } catch {
      // Error toast ditangani oleh mutation hook onError
    }
  };

  const handleOpenUploadModal = (id: string) => { setUploadingId(id); setFileList([]); setIsUploadModalOpen(true); };
  const handleUploadSubmit = async () => {
    if (!fileList.length) { message.error('Pilih foto terlebih dahulu'); return; }
    try {
      await uploadMutation.mutateAsync({ id: uploadingId as string, file: fileList[0].originFileObj });
      setIsUploadModalOpen(false);
    } catch {
      // Error toast ditangani oleh mutation hook onError
    }
  };

  const handleOpenAssignModal  = (r: any) => { setActiveAsset(r); assignForm.resetFields();  setIsAssignModalOpen(true);  };
  const handleAssignSubmit     = async (v: any) => {
    try {
      await assignMutation.mutateAsync({ id: activeAsset.id, employeeId: v.employeeId, notes: v.notes });
      setIsAssignModalOpen(false);
    } catch {
      // Error toast ditangani oleh mutation hook onError; cegah unhandled promise rejection saat 409
    }
  };

  const handleOpenReturnModal  = (r: any) => { setActiveAsset(r); returnForm.resetFields();  setIsReturnModalOpen(true);  };
  const handleReturnSubmit     = async (v: any) => {
    try {
      await returnMutation.mutateAsync({ id: activeAsset.id, notes: v.notes });
      setIsReturnModalOpen(false);
    } catch {
      // Error toast ditangani oleh mutation hook onError
    }
  };

  const handleOpenTransferModal = (r: any) => { setActiveAsset(r); transferForm.resetFields(); setIsTransferModalOpen(true); };
  const handleTransferSubmit    = async (v: any) => {
    try {
      await transferMutation.mutateAsync({
        id: activeAsset.id,
        toEmployeeId: v.toEmployeeId || undefined,
        toLocationId: v.toLocationId || undefined,
        reason: typeof v.reason === 'string' ? v.reason.trim() : v.reason,
      });
      setIsTransferModalOpen(false);
    } catch {
      // Error toast ditangani oleh mutation hook onError
    }
  };

  const handleOpenHistoryModal  = (r: any) => { setActiveAsset(r); setHistoryAssetId(r.id); setIsHistoryModalOpen(true); };
  const handleCloseHistoryModal = () => { setIsHistoryModalOpen(false); setHistoryAssetId(null); };

  const handleOpenStartMaintModal    = (r: any) => { setActiveAsset(r); startMaintForm.resetFields(); setIsStartMaintModalOpen(true); };
  const handleStartMaintSubmit       = async (v: any) => {
    try {
      await startMaintMutation.mutateAsync({ id: activeAsset.id, data: { vendorId: v.vendorId, startDate: v.startDate.toISOString(), notes: v.notes } });
      setIsStartMaintModalOpen(false);
    } catch {
      // Error toast ditangani oleh mutation hook onError
    }
  };

  const handleOpenCompleteMaintModal = (r: any) => { setActiveAsset(r); completeMaintForm.resetFields(); setIsCompleteMaintModalOpen(true); };
  const handleCompleteMaintSubmit    = async (v: any) => {
    try {
      await completeMaintMutation.mutateAsync({ id: activeAsset.id, data: { endDate: v.endDate.toISOString(), cost: v.cost, notes: v.notes } });
      setIsCompleteMaintModalOpen(false);
    } catch {
      // Error toast ditangani oleh mutation hook onError
    }
  };

  const handleOpenReasonModal = (r: any, action: ReasonActionType) => {
    setActiveAsset(r);
    setReasonAction(action);
  };

  const handleReasonConfirm = async (reason: string) => {
    if (!activeAsset || !reasonAction) return;
    if (reasonAction === 'mark-damaged') {
      await markDamagedMutation.mutateAsync({ id: activeAsset.id, reason });
    } else if (reasonAction === 'mark-lost') {
      await markLostMutation.mutateAsync({ id: activeAsset.id, reason });
    } else if (reasonAction === 'restore') {
      await restoreMutation.mutateAsync({ id: activeAsset.id, reason });
    } else if (reasonAction === 'retire') {
      await retireMutation.mutateAsync({ id: activeAsset.id, reason });
    } else if (reasonAction === 'cancel-maintenance') {
      const maintId = activeAsset?.maintenance?.[0]?.id;
      if (!maintId) {
        message.error('Record maintenance aktif tidak ditemukan');
        return;
      }
      await cancelMaintMutation.mutateAsync({ id: maintId, reason });
    }
    setReasonAction(null);
  };

  const isReasonLoading =
    markDamagedMutation.isPending ||
    markLostMutation.isPending ||
    restoreMutation.isPending ||
    retireMutation.isPending ||
    cancelMaintMutation.isPending;

  // ── Navigate to Server-Side Reports carrying active filters ──
  const handleNavigateToReports = () => {
    const params = new URLSearchParams();
    const activeSearch = (searchText || debouncedSearch).trim();
    if (activeSearch) params.set('search', activeSearch);
    if (statusFilter) params.set('status', statusFilter);
    if (categoryFilter) params.set('categoryId', categoryFilter);
    if (warrantyFilter) params.set('warrantyStatus', warrantyFilter);
    const qs = params.toString();
    router.push(qs ? `/reports?${qs}` : '/reports');
  };

  // ── Reset filters ──
  const handleResetFilters = () => {
    setSearchText('');
    setDebouncedSearch('');
    setStatusFilter('');
    setCategoryFilter(undefined);
    setWarrantyFilter(undefined);
    setSortBy('createdAt');
    setSortOrder('desc');
    setPage(1);
  };

  // ── Server-side table sorting ──
  const handleTableSortChange = (_pagination: any, _filters: any, sorter: any) => {
    const activeSorter = Array.isArray(sorter) ? sorter[0] : sorter;
    if (activeSorter?.order && activeSorter?.columnKey) {
      setSortBy(String(activeSorter.columnKey));
      setSortOrder(activeSorter.order === 'ascend' ? 'asc' : 'desc');
    } else {
      setSortBy('createdAt');
      setSortOrder('desc');
    }
    setPage(1);
  };

  // ── Status tab change ──
  const handleStatusTabChange = (key: string) => {
    setStatusFilter(key);
    setPage(1);
  };

  // ── Row action menu builder (kontekstual: status x role) ──
  const buildRowActions = (record: any) => {
    const status = record.status;

    // Baris RETIRED bersifat terminal: tidak ada aksi sama sekali
    if (status === 'RETIRED') {
      return <span style={{ color: c.textMuted, fontSize: 12 }}>—</span>;
    }

    const primaryActions: React.ReactNode[] = [];
    const lifecycleItems: any[] = [];

    if (status === 'AVAILABLE') {
      primaryActions.push(
        <Button
          key="assign" size="small" type="primary"
          style={{ backgroundColor: c.brand, borderColor: c.brand }}
          icon={<UserAddOutlined />}
          onClick={() => handleOpenAssignModal(record)}
        >Assign</Button>
      );
      lifecycleItems.push(
        {
          key: 'transfer',
          label: 'Transfer / Relokasi',
          icon: <SwapOutlined style={{ color: c.purple }} />,
          onClick: () => handleOpenTransferModal(record),
        },
        {
          key: 'maintenance',
          label: 'Mulai Maintenance',
          icon: <ToolOutlined style={{ color: c.warning }} />,
          onClick: () => handleOpenStartMaintModal(record),
        },
        {
          key: 'mark-damaged',
          label: 'Tandai Rusak',
          icon: <WarningOutlined style={{ color: c.damaged }} />,
          onClick: () => handleOpenReasonModal(record, 'mark-damaged'),
        },
        {
          key: 'mark-lost',
          label: <span style={{ color: c.danger }}>Tandai Hilang</span>,
          icon: <QuestionCircleOutlined style={{ color: c.danger }} />,
          onClick: () => handleOpenReasonModal(record, 'mark-lost'),
        }
      );
    }

    if (status === 'ASSIGNED') {
      primaryActions.push(
        <Button
          key="return" size="small"
          style={{ backgroundColor: c.warning, borderColor: c.warning, color: '#fff' }}
          icon={<RollbackOutlined />}
          onClick={() => handleOpenReturnModal(record)}
        >Return</Button>,
        <Button
          key="transfer" size="small"
          style={{ backgroundColor: c.purple, borderColor: c.purple, color: '#fff' }}
          icon={<SwapOutlined />}
          onClick={() => handleOpenTransferModal(record)}
        >Transfer</Button>
      );
      lifecycleItems.push(
        {
          key: 'maintenance',
          label: 'Mulai Maintenance',
          icon: <ToolOutlined style={{ color: c.warning }} />,
          onClick: () => handleOpenStartMaintModal(record),
        },
        {
          key: 'mark-damaged',
          label: 'Tandai Rusak',
          icon: <WarningOutlined style={{ color: c.damaged }} />,
          onClick: () => handleOpenReasonModal(record, 'mark-damaged'),
        },
        {
          key: 'mark-lost',
          label: <span style={{ color: c.danger }}>Tandai Hilang</span>,
          icon: <QuestionCircleOutlined style={{ color: c.danger }} />,
          onClick: () => handleOpenReasonModal(record, 'mark-lost'),
        }
      );
    }

    if (status === 'UNDER_MAINTENANCE') {
      primaryActions.push(
        <Button
          key="complete-maint" size="small" type="primary"
          style={{ backgroundColor: c.success, borderColor: c.success }}
          icon={<CheckCircleOutlined />}
          onClick={() => handleOpenCompleteMaintModal(record)}
        >Selesai Servis</Button>
      );
      if (record.maintenance?.[0]?.id) {
        lifecycleItems.push({
          key: 'cancel-maintenance',
          label: <span style={{ color: c.danger }}>Batalkan Maintenance</span>,
          icon: <CloseCircleOutlined style={{ color: c.danger }} />,
          onClick: () => handleOpenReasonModal(record, 'cancel-maintenance'),
        });
      }
    }

    if (status === 'DAMAGED') {
      primaryActions.push(
        <Button
          key="maintenance" size="small"
          style={{ backgroundColor: c.warning, borderColor: c.warning, color: '#fff' }}
          icon={<ToolOutlined />}
          onClick={() => handleOpenStartMaintModal(record)}
        >Maintenance</Button>,
        <Button
          key="restore" size="small" type="primary"
          style={{ backgroundColor: c.success, borderColor: c.success }}
          icon={<UndoOutlined />}
          onClick={() => handleOpenReasonModal(record, 'restore')}
        >Pulihkan</Button>
      );
    }

    if (status === 'LOST') {
      primaryActions.push(
        <Button
          key="restore" size="small" type="primary"
          style={{ backgroundColor: c.success, borderColor: c.success }}
          icon={<UndoOutlined />}
          onClick={() => handleOpenReasonModal(record, 'restore')}
        >Pulihkan</Button>
      );
    }

    const commonItems: any[] = [
      { key: 'detail',  label: 'Lihat Detail', icon: <EyeOutlined />,         onClick: () => router.push(`/assets/${record.id}`) },
      { key: 'qr',      label: 'QR Code',      icon: <QrcodeOutlined />,      onClick: () => setQrModalAsset(record) },
      { key: 'history', label: 'Riwayat',      icon: <ClockCircleOutlined />, onClick: () => handleOpenHistoryModal(record) },
      { key: 'upload',  label: 'Upload Foto',  icon: <PictureOutlined />,     onClick: () => handleOpenUploadModal(record.id) },
      { key: 'edit',    label: 'Edit Aset',    icon: <EditOutlined />,        onClick: () => handleOpenModal(record) },
    ];

    const adminItems: any[] = [];
    if (isAdmin && (status === 'AVAILABLE' || status === 'DAMAGED' || status === 'LOST')) {
      adminItems.push({
        key: 'retire',
        label: <span style={{ color: c.danger }}>Retire Aset</span>,
        icon: <StopOutlined style={{ color: c.danger }} />,
        onClick: () => handleOpenReasonModal(record, 'retire'),
      });
    }
    if (isAdmin && status === 'AVAILABLE') {
      adminItems.push({
        key: 'delete',
        label: (
          <Popconfirm
            title={`Hapus aset '${record.assetTag}'?`}
            description="Tindakan ini tidak dapat dibatalkan."
            onConfirm={() => handleDelete(record.id)}
            okText="Ya, Hapus" cancelText="Batal"
            okButtonProps={{ danger: true }}
          >
            <span style={{ color: c.danger }}>Hapus Aset</span>
          </Popconfirm>
        ),
        icon: <DeleteOutlined style={{ color: c.danger }} />,
      });
    }

    const moreItems: any[] = [
      ...lifecycleItems,
      ...(lifecycleItems.length > 0 ? [{ type: 'divider' as const }] : []),
      ...commonItems,
      ...(adminItems.length > 0 ? [{ type: 'divider' as const }, ...adminItems] : []),
    ];

    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'nowrap' }}>
        {primaryActions}
        <Dropdown menu={{ items: moreItems }} trigger={['click']} placement="bottomRight">
          <Button size="small" type="text" icon={<MoreOutlined />} style={{ color: c.textMuted }} />
        </Dropdown>
      </div>
    );
  };

  // ── Table columns ──
  const columns = React.useMemo(() => {
    const sortProps = (field: string) => ({
      sorter: true,
      sortDirections: ['ascend', 'descend'] as ('ascend' | 'descend')[],
      sortOrder: sortBy === field ? (sortOrder === 'asc' ? ('ascend' as const) : ('descend' as const)) : null,
    });

    return [
      {
        title: 'Foto',
        key: 'photoUrl',
        width: 64,
        render: (_: any, record: any) => {
          const src = resolveAssetPhotoUrl(record.photoUrl);
          if (!src) {
            return (
              <div
                title="Belum ada foto"
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 6,
                  border: `1px dashed ${c.border}`,
                  backgroundColor: c.bg,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: c.textMuted,
                }}
              >
                <PictureOutlined style={{ fontSize: 16 }} />
              </div>
            );
          }
          return (
            <Image
              src={src}
              alt={record.model}
              width={40}
              height={40}
              style={{
                objectFit: 'cover',
                borderRadius: 6,
                border: `1px solid ${c.border}`,
                display: 'block',
              }}
            />
          );
        },
      },
      {
        title: 'Asset Tag',
        dataIndex: 'assetTag',
        key: 'assetTag',
        width: 135,
        ...sortProps('assetTag'),
        render: (v: string, record: any) => (
          <Tooltip title="Lihat detail & riwayat aset">
            <button
              type="button"
              onClick={() => handleOpenHistoryModal(record)}
              style={{
                background: 'none',
                border: 'none',
                padding: 0,
                cursor: 'pointer',
                fontFamily: 'monospace',
                fontSize: 13,
                fontWeight: 600,
                color: c.textPrimary,
                textAlign: 'left',
              }}
            >
              {v}
            </button>
          </Tooltip>
        ),
      },
      {
        title: 'Nama Aset',
        dataIndex: 'model',
        key: 'model',
        width: 210,
        ellipsis: true,
        ...sortProps('model'),
        render: (v: string) => (
          <span style={{ fontWeight: 500, color: c.textPrimary }}>{v}</span>
        ),
      },
      {
        title: 'Kategori',
        key: 'category',
        width: 120,
        render: (record: any) => (
          <span style={{ color: c.textSecondary, fontSize: 13 }}>{record.category?.name ?? '-'}</span>
        ),
      },
      {
        title: 'Merk',
        key: 'brand',
        width: 110,
        render: (record: any) => (
          <span style={{ color: c.textSecondary, fontSize: 13 }}>{record.brand?.name ?? '-'}</span>
        ),
      },
      {
        title: 'Lokasi',
        key: 'location',
        width: 140,
        render: (record: any) => (
          <span style={{ color: c.textSecondary, fontSize: 13 }}>{record.location?.name ?? '-'}</span>
        ),
      },
      {
        title: 'Kondisi',
        dataIndex: 'condition',
        key: 'condition',
        width: 130,
        ...sortProps('condition'),
        render: (v: string) => <ConditionBadge condition={v} />,
      },
      {
        title: 'Tgl Beli',
        dataIndex: 'purchaseDate',
        key: 'purchaseDate',
        width: 115,
        ...sortProps('purchaseDate'),
        render: (v: string | null) => (
          <span style={{ color: c.textSecondary, fontSize: 13 }}>
            {v ? dayjs(v).format('DD MMM YYYY') : '—'}
          </span>
        ),
      },
      {
        title: 'Harga Beli',
        dataIndex: 'purchasePrice',
        key: 'purchasePrice',
        width: 130,
        ...sortProps('purchasePrice'),
        render: (v: string | number | null) => (
          <span style={{ color: c.textSecondary, fontSize: 13 }}>
            {v != null
              ? new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(Number(v))
              : '—'}
          </span>
        ),
      },
      {
        title: 'Garansi',
        dataIndex: 'warrantyExpiry',
        key: 'warrantyExpiry',
        width: 195,
        ...sortProps('warrantyExpiry'),
        render: (v: string | null, record: any) => (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span style={{ color: c.textSecondary, fontSize: 13 }}>
              {v ? dayjs(v).format('DD MMM YYYY') : '—'}
            </span>
            <WarrantyStatusBadge
              status={record.warrantyStatus}
              daysLeft={record.daysLeft}
              showDays={Boolean(v)}
            />
          </div>
        ),
      },
      {
        title: 'Status',
        dataIndex: 'status',
        key: 'status',
        width: 120,
        ...sortProps('status'),
        render: (_: any, record: any) => <StatusBadge status={record.status} />,
      },
      {
        title: 'Dipinjam Oleh',
        key: 'assignedTo',
        width: 150,
        render: (record: any) => (
          <span style={{ color: c.textSecondary, fontSize: 13 }}>
            {record.status === 'ASSIGNED' && record.assignedTo?.user?.fullName
              ? record.assignedTo.user.fullName
              : <span style={{ color: c.textMuted }}>—</span>}
          </span>
        ),
      },
      {
        title: 'Aksi',
        key: 'action',
        width: 250,
        fixed: 'right' as const,
        render: (_: any, record: any) => buildRowActions(record),
      },
    ];
  }, [isAdmin, sortBy, sortOrder]);

  // ── Group Data by Category ──
  const groupedAssets = React.useMemo(() => {
    const groups: Record<string, any[]> = {};
    assets.forEach((asset: any) => {
      const catName = asset.category?.name || 'Lainnya / Tanpa Kategori';
      if (!groups[catName]) groups[catName] = [];
      groups[catName].push(asset);
    });
    return groups;
  }, [assets]);

  const collapseItems = React.useMemo(() => {
    return Object.entries(groupedAssets).map(([catName, items]) => ({
      key: catName,
      label: (
        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
          <span style={{ fontWeight: 600, color: c.textPrimary, fontSize: 14 }}>{catName}</span>
          <span style={{ color: c.textMuted, fontSize: 13, marginRight: 16 }}>{items.length} aset di halaman ini</span>
        </div>
      ),
      children: (
        <Table
          columns={columns}
          dataSource={items}
          rowKey="id"
          scroll={{ x: 1810 }}
          onChange={handleTableSortChange}
          size="small"
          pagination={false}
          rowClassName={() => 'asset-table-row'}
          style={{ margin: '-12px -16px -16px -16px' }}
        />
      ),
      style: { marginBottom: 16, border: `1px solid ${c.border}`, borderRadius: 8, overflow: 'hidden', backgroundColor: c.white },
    }));
  }, [groupedAssets, columns]);

  // ─────────────────────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────────────────────
  return (
    <div style={{ fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif' }}>

      {/* ── Page Header ── */}
      <div style={{
        display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between',
        marginBottom: 20, flexWrap: 'wrap', gap: 12,
      }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: c.textPrimary, lineHeight: '1.3' }}>
            Manajemen Aset IT
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: c.textMuted }}>
            Kelola inventaris perangkat, penempatan, status, dan riwayat aset.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <Button icon={<ExportOutlined />} onClick={handleNavigateToReports}>
            Export Laporan
          </Button>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            style={{ backgroundColor: c.brand, borderColor: c.brand }}
            onClick={() => handleOpenModal()}
          >
            Tambah Aset
          </Button>
        </div>
      </div>

      {/* ── Table Card ── */}
      <div style={{ backgroundColor: c.white, border: `1px solid ${c.border}`, borderRadius: 8, overflow: 'hidden' }}>

        {/* Status Tabs */}
        <div style={{ borderBottom: `1px solid ${c.border}`, paddingLeft: 4 }}>
          <div style={{ display: 'flex', overflow: 'auto' }}>
            {STATUS_TABS.map(tab => {
              const isActive = statusFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  onClick={() => handleStatusTabChange(tab.key)}
                  style={{
                    padding: '12px 20px',
                    fontSize: 13, fontWeight: isActive ? 600 : 500,
                    color: isActive ? c.brand : c.textSecondary,
                    backgroundColor: 'transparent',
                    border: 'none',
                    borderBottom: isActive ? `2px solid ${c.brand}` : '2px solid transparent',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    transition: 'color 0.15s, border-color 0.15s',
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Toolbar */}
        <div style={{
          padding: '16px 20px',
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          flexWrap: 'wrap',
          borderBottom: `1px solid ${c.border}`,
        }}>
          <Input
            placeholder="Cari nama aset atau asset tag..."
            prefix={<SearchOutlined style={{ color: c.textMuted }} />}
            value={searchText}
            onChange={e => setSearchText(e.target.value)}
            allowClear
            style={{ width: 280 }}
          />
          <Select
            style={{ width: 160 }}
            placeholder="Filter Kategori"
            allowClear
            loading={isLoadingCats}
            value={categoryFilter}
            onChange={val => { setCategoryFilter(val); setPage(1); }}
          >
            {categories?.map((c: any) => <Option key={c.id} value={c.id}>{c.name}</Option>)}
          </Select>
          <Select
            style={{ width: 205 }}
            placeholder="Filter Garansi"
            allowClear
            value={warrantyFilter}
            onChange={val => { setWarrantyFilter(val); setPage(1); }}
            options={WARRANTY_STATUS_OPTIONS}
          />
          <Select
            style={{ width: 200 }}
            value={`${sortBy}:${sortOrder}`}
            onChange={(val) => {
              const [sb, so] = String(val).split(':');
              setSortBy(sb);
              setSortOrder(so === 'asc' ? 'asc' : 'desc');
              setPage(1);
            }}
          >
            <Option value="createdAt:desc">Urutkan: Terbaru</Option>
            <Option value="createdAt:asc">Urutkan: Terlama</Option>
            <Option value="assetTag:asc">Asset Tag (A-Z)</Option>
            <Option value="assetTag:desc">Asset Tag (Z-A)</Option>
            <Option value="model:asc">Nama Aset (A-Z)</Option>
            <Option value="model:desc">Nama Aset (Z-A)</Option>
            <Option value="purchasePrice:desc">Harga Beli (Tertinggi)</Option>
            <Option value="purchasePrice:asc">Harga Beli (Terendah)</Option>
            <Option value="purchaseDate:desc">Tgl Beli (Terbaru)</Option>
            <Option value="warrantyExpiry:asc">Garansi (Terdekat)</Option>
            <Option value="condition:asc">Kondisi (A-Z)</Option>
            <Option value="status:asc">Status (A-Z)</Option>
          </Select>
          {(searchText || categoryFilter || warrantyFilter || sortBy !== 'createdAt' || sortOrder !== 'desc') && (
            <Button
              type="text"
              icon={<ReloadOutlined />}
              onClick={handleResetFilters}
              style={{ color: c.textMuted }}
            >
              Reset
            </Button>
          )}
          <div style={{ marginLeft: 'auto', color: c.textMuted, fontSize: 13 }}>
            {meta.total > 0 && `${meta.total} aset ditemukan`}
          </div>
        </div>

        {/* Data Table */}
        <div style={{ padding: '0 20px 20px', overflowX: 'hidden' }}>
          {isLoading ? (
            <div style={{ padding: '24px 0' }}>
              <Skeleton active paragraph={{ rows: 8 }} />
            </div>
          ) : assets.length === 0 ? (
            <Empty
              description={
                debouncedSearch || statusFilter || categoryFilter
                  ? 'Tidak ada aset yang sesuai dengan filter yang dipilih.'
                  : 'Belum ada data aset. Klik "Tambah Aset" untuk memulai.'
              }
              style={{ padding: '48px 0' }}
            />
          ) : (
            <>
              <Collapse
                key={Object.keys(groupedAssets).join('|')}
                items={collapseItems}
                defaultActiveKey={Object.keys(groupedAssets)}
                ghost
                expandIcon={({ isActive }) => <CaretRightOutlined rotate={isActive ? 90 : 0} style={{ color: c.textMuted }} />}
                style={{ marginTop: 16 }}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16, borderTop: `1px solid ${c.border}`, paddingTop: 16 }}>
                <Pagination
                  current={page}
                  pageSize={limit}
                  total={meta.total}
                  showSizeChanger
                  pageSizeOptions={['10', '25', '50']}
                  showTotal={(total) => `Total ${total} aset secara keseluruhan`}
                  onChange={(p, s) => {
                    setPage(p || 1);
                    setLimit(s || 10);
                  }}
                />
              </div>
            </>
          )}
        </div>
      </div>

      {/* ══════════════════════════ MODALS ══════════════════════════ */}

      {/* Tambah / Edit Aset */}
      <Modal
        title={editingId ? 'Edit Aset' : 'Tambah Aset Baru'}
        open={isModalOpen}
        onCancel={handleCloseModal}
        footer={null}
        width={760}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={handleSubmit} style={{ marginTop: 8 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 24px' }}>
            <Form.Item name="name"         label="Nama Aset (Model)"     rules={[{ required: true, message: 'Wajib diisi' }]}><Input /></Form.Item>
            <Form.Item
              name="assetTag"
              label={editingId ? 'Asset Tag' : 'Asset Tag (Opsional)'}
              extra={editingId ? 'Asset Tag bersifat permanen' : 'Kosongkan untuk auto-generate (AST-YYYY-NNN)'}
            >
              <Input
                disabled={Boolean(editingId)}
                placeholder={editingId ? undefined : 'Kosongkan untuk auto-generate'}
              />
            </Form.Item>
            <Form.Item name="serialNumber" label="Serial Number"         rules={[{ required: true, message: 'Wajib diisi' }]}><Input /></Form.Item>
            <Form.Item name="categoryId"   label="Kategori"              rules={[{ required: true, message: 'Wajib diisi' }]}>
              <Select loading={isLoadingCats} placeholder="Pilih Kategori">
                {categories?.map((c: any) => <Option key={c.id} value={c.id}>{c.name}</Option>)}
              </Select>
            </Form.Item>
            <Form.Item name="brandId"      label="Merk"                  rules={[{ required: true, message: 'Wajib diisi' }]}>
              <Select loading={isLoadingBrands} placeholder="Pilih Merk">
                {brands?.map((b: any) => <Option key={b.id} value={b.id}>{b.name}</Option>)}
              </Select>
            </Form.Item>
            <Form.Item name="locationId"   label="Lokasi"                rules={[{ required: true, message: 'Wajib diisi' }]}>
              <Select loading={isLoadingLocs} placeholder="Pilih Lokasi">
                {locations?.map((l: any) => <Option key={l.id} value={l.id}>{l.name}</Option>)}
              </Select>
            </Form.Item>
            <Form.Item name="vendorId"     label="Vendor (Opsional)">
              <Select loading={isLoadingVendors} placeholder="Pilih Vendor" allowClear>
                {vendors?.map((v: any) => <Option key={v.id} value={v.id}>{v.name}</Option>)}
              </Select>
            </Form.Item>
            <Form.Item name="condition"    label="Kondisi" rules={[{ required: true, message: 'Kondisi wajib dipilih' }]}>
              <Select placeholder="Pilih Kondisi">
                <Option value="NEW">Baru (NEW)</Option>
                <Option value="GOOD">Baik (GOOD)</Option>
                <Option value="FAIR">Cukup (FAIR)</Option>
                <Option value="POOR">Kurang (POOR)</Option>
                <Option value="DAMAGED">Rusak (DAMAGED)</Option>
              </Select>
            </Form.Item>
            <Form.Item name="purchaseDate"   label="Tanggal Beli"><DatePicker style={{ width: '100%' }} format="YYYY-MM-DD" /></Form.Item>
            <Form.Item name="warrantyExpiry" label="Expired Garansi">    <DatePicker style={{ width: '100%' }} format="YYYY-MM-DD" /></Form.Item>
            <Form.Item name="purchaseCost"   label="Harga Beli">
              <InputNumber
                style={{ width: '100%' }}
                prefix="Rp"
                formatter={(v: number | string | undefined) => `${v ?? ''}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
              />
            </Form.Item>
          </div>

          <Form.Item label="Spesifikasi Teknis (Opsional, maks. 10 pasang)" style={{ marginBottom: 12 }}>
            <Form.List name="specPairs">
              {(fields, { add, remove }) => (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {fields.map(({ key, name, ...restField }) => (
                    <div key={key} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: 8, alignItems: 'start' }}>
                      <Form.Item
                        {...restField}
                        name={[name, 'key']}
                        style={{ marginBottom: 0 }}
                        rules={[
                          {
                            validator: (_, val) => {
                              if (typeof val === 'string' && val.trim().length > 0) return Promise.resolve();
                              return Promise.reject(new Error('Key wajib diisi'));
                            },
                          },
                        ]}
                      >
                        <Input placeholder="Key (mis. CPU, RAM)" maxLength={100} />
                      </Form.Item>
                      <Form.Item
                        {...restField}
                        name={[name, 'value']}
                        style={{ marginBottom: 0 }}
                        rules={[{ required: true, whitespace: true, message: 'Value wajib diisi' }]}
                      >
                        <Input placeholder="Value (mis. i7-1365U, 16GB)" maxLength={500} />
                      </Form.Item>
                      <Button
                        type="text"
                        danger
                        icon={<MinusCircleOutlined />}
                        onClick={() => remove(name)}
                        aria-label="Hapus spesifikasi"
                      />
                    </div>
                  ))}
                  {fields.length < 10 && (
                    <Button
                      type="dashed"
                      onClick={() => add({ key: '', value: '' })}
                      icon={<PlusOutlined />}
                      style={{ width: 'fit-content' }}
                    >
                      Tambah Spesifikasi
                    </Button>
                  )}
                </div>
              )}
            </Form.List>
          </Form.Item>

          <Form.Item
            name="notes"
            label="Catatan (Opsional)"
            rules={[{ max: 2000, message: 'Catatan maksimal 2000 karakter' }]}
          >
            <Input.TextArea rows={3} maxLength={2000} showCount placeholder="Catatan tambahan aset..." />
          </Form.Item>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
            <Button onClick={handleCloseModal}>Batal</Button>
            <Button
              type="primary" htmlType="submit"
              loading={createMutation.isPending || updateMutation.isPending}
              style={{ backgroundColor: c.brand, borderColor: c.brand }}
            >
              {editingId ? 'Simpan Perubahan' : 'Tambah Aset'}
            </Button>
          </div>
        </Form>
      </Modal>

      {/* Upload Foto */}
      <Modal
        title="Upload Foto Aset"
        open={isUploadModalOpen}
        onCancel={() => setIsUploadModalOpen(false)}
        onOk={handleUploadSubmit}
        confirmLoading={uploadMutation.isPending}
        okText="Upload"
        okButtonProps={{ style: { backgroundColor: c.brand, borderColor: c.brand } }}
        destroyOnClose
      >
        <Upload
          beforeUpload={() => false}
          maxCount={1}
          fileList={fileList}
          onChange={({ fileList }) => setFileList(fileList)}
          accept="image/jpeg,image/png,image/jpg"
        >
          <Button icon={<UploadOutlined />}>Pilih Foto (Maks. 5MB)</Button>
        </Upload>
      </Modal>

      {/* Assign Aset */}
      <Modal title="Assign Aset ke Karyawan" open={isAssignModalOpen} onCancel={() => setIsAssignModalOpen(false)} footer={null} destroyOnClose>
        <Form form={assignForm} layout="vertical" onFinish={handleAssignSubmit}>
          <AssetInfoBanner asset={activeAsset} accentColor={c.brand} />
          <Form.Item name="employeeId" label="Karyawan" rules={[{ required: true, message: 'Wajib pilih karyawan' }]}>
            <Select loading={isLoadingEmployees} placeholder="Pilih Karyawan" showSearch optionFilterProp="children">
              {employees?.map((emp: any) => (
                <Option key={emp.id} value={emp.id}>{emp.user?.fullName} — {emp.department?.name}</Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item name="notes" label="Catatan (Opsional)">
            <Input.TextArea placeholder="Contoh: Untuk pekerjaan harian" rows={3} />
          </Form.Item>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button onClick={() => setIsAssignModalOpen(false)}>Batal</Button>
            <Button type="primary" htmlType="submit" loading={assignMutation.isPending} style={{ backgroundColor: c.brand, borderColor: c.brand }}>
              Konfirmasi Assign
            </Button>
          </div>
        </Form>
      </Modal>

      {/* Return Aset */}
      <Modal title="Kembalikan Aset" open={isReturnModalOpen} onCancel={() => setIsReturnModalOpen(false)} footer={null} destroyOnClose>
        <Form form={returnForm} layout="vertical" onFinish={handleReturnSubmit}>
          <AssetInfoBanner asset={activeAsset} accentColor={c.warning} />
          {activeAsset?.assignedTo?.user?.fullName && (
            <p style={{ marginTop: -8, marginBottom: 16, fontSize: 13, color: c.textMuted }}>
              Saat ini dipinjam oleh: <strong style={{ color: c.textPrimary }}>{activeAsset.assignedTo.user.fullName}</strong>
            </p>
          )}
          <Form.Item name="notes" label="Catatan Pengembalian (Opsional)">
            <Input.TextArea placeholder="Kondisi aset, kelengkapan, dll." rows={3} />
          </Form.Item>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button onClick={() => setIsReturnModalOpen(false)}>Batal</Button>
            <Button
              htmlType="submit" loading={returnMutation.isPending}
              style={{ backgroundColor: c.warning, borderColor: c.warning, color: '#fff' }}
            >Konfirmasi Return</Button>
          </div>
        </Form>
      </Modal>

      {/* Transfer Aset (Custody & Relokasi) */}
      <Modal title="Transfer / Relokasi Aset" open={isTransferModalOpen} onCancel={() => setIsTransferModalOpen(false)} footer={null} destroyOnClose>
        <Form form={transferForm} layout="vertical" onFinish={handleTransferSubmit}>
          <AssetInfoBanner asset={activeAsset} accentColor={c.purple} />
          <div style={{
            marginTop: -8,
            marginBottom: 16,
            padding: '10px 12px',
            borderRadius: 6,
            backgroundColor: c.bg,
            border: `1px solid ${c.border}`,
            fontSize: 13,
            color: c.textSecondary,
            display: 'grid',
            gap: 4,
          }}>
            <div>
              Pemegang Saat Ini:{' '}
              <strong style={{ color: c.textPrimary }}>
                {activeAsset?.status === 'ASSIGNED' && activeAsset?.assignedTo?.user?.fullName
                  ? activeAsset.assignedTo.user.fullName
                  : '— (Tidak ada / Tersedia)'}
              </strong>
            </div>
            <div>
              Lokasi Saat Ini:{' '}
              <strong style={{ color: c.textPrimary }}>
                {activeAsset?.location?.name ?? '—'}
              </strong>
            </div>
          </div>

          <Form.Item
            name="toEmployeeId"
            label="Karyawan Tujuan (Opsional)"
            extra={activeAsset?.status !== 'ASSIGNED'
              ? 'Pemindahan pemegang hanya tersedia saat status Dipakai (ASSIGNED). Untuk aset Tersedia, isi lokasi tujuan di bawah.'
              : undefined}
          >
            <Select
              loading={isLoadingEmployees}
              placeholder={activeAsset?.status === 'ASSIGNED' ? 'Pilih karyawan tujuan (opsional)' : 'Hanya untuk aset berstatus Dipakai'}
              allowClear
              disabled={activeAsset?.status !== 'ASSIGNED'}
              showSearch
              optionFilterProp="children"
            >
              {employees?.map((emp: any) => {
                const isSameHolder = activeAsset?.assignedTo?.id === emp.id;
                const isInactive = emp.user?.isActive === false;
                return (
                  <Option key={emp.id} value={emp.id} disabled={isSameHolder || isInactive}>
                    {emp.user?.fullName} {isSameHolder ? '(Pemegang saat ini)' : isInactive ? '(Nonaktif)' : ''}
                  </Option>
                );
              })}
            </Select>
          </Form.Item>

          <Form.Item
            name="toLocationId"
            label="Lokasi Tujuan (Opsional)"
            dependencies={['toEmployeeId']}
            rules={[
              ({ getFieldValue }) => ({
                validator(_, value) {
                  const toEmp = getFieldValue('toEmployeeId');
                  const hasEmpChange = Boolean(toEmp && toEmp !== activeAsset?.assignedTo?.id);
                  const hasLocChange = Boolean(value && value !== activeAsset?.locationId);
                  if (!hasEmpChange && !hasLocChange) {
                    return Promise.reject(new Error('Pilih minimal satu perubahan (karyawan tujuan atau lokasi tujuan)'));
                  }
                  return Promise.resolve();
                },
              }),
            ]}
          >
            <Select
              loading={isLoadingLocs}
              placeholder="Pilih lokasi tujuan (opsional)"
              allowClear
              showSearch
              optionFilterProp="children"
            >
              {locations?.map((loc: any) => (
                <Option key={loc.id} value={loc.id} disabled={activeAsset?.locationId === loc.id}>
                  {loc.name} {activeAsset?.locationId === loc.id ? '(Lokasi saat ini)' : ''}
                </Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            name="reason"
            label="Alasan Transfer / Relokasi"
            rules={[
              {
                validator: (_, value) => {
                  const trimmed = typeof value === 'string' ? value.trim() : '';
                  if (!trimmed) return Promise.reject(new Error('Alasan transfer wajib diisi'));
                  if (trimmed.length < 5) return Promise.reject(new Error('Alasan transfer minimal 5 karakter'));
                  if (trimmed.length > 500) return Promise.reject(new Error('Alasan transfer maksimal 500 karakter'));
                  return Promise.resolve();
                },
              },
            ]}
          >
            <Input.TextArea
              rows={3}
              maxLength={500}
              showCount
              placeholder="Contoh: Pemindahan divisi atau relokasi ke Gedung B (min. 5 karakter)"
            />
          </Form.Item>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button onClick={() => setIsTransferModalOpen(false)}>Batal</Button>
            <Button
              type="primary" htmlType="submit" loading={transferMutation.isPending}
              style={{ backgroundColor: c.purple, borderColor: c.purple }}
            >Konfirmasi Transfer</Button>
          </div>
        </Form>
      </Modal>

      {/* Riwayat & Detail Aset */}
      <Modal
        title={`Detail & Riwayat Aset — ${activeAsset?.model ?? ''}`}
        open={isHistoryModalOpen} onCancel={handleCloseHistoryModal}
        footer={null} width={720} destroyOnClose
      >
        {isLoadingHistory ? (
          <Skeleton active paragraph={{ rows: 6 }} style={{ padding: 8 }} />
        ) : (
          <Tabs defaultActiveKey="detail" items={[
            {
              key: 'detail', label: 'Detail',
              children: assetHistoryData ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16, paddingTop: 8 }}>
                  <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'flex-start' }}>
                    {resolveAssetPhotoUrl(assetHistoryData.photoUrl) ? (
                      <Image
                        src={resolveAssetPhotoUrl(assetHistoryData.photoUrl)!}
                        alt={assetHistoryData.model}
                        width={200}
                        height={150}
                        style={{ objectFit: 'cover', borderRadius: 8, border: `1px solid ${c.border}` }}
                      />
                    ) : (
                      <div style={{
                        width: 200,
                        height: 150,
                        borderRadius: 8,
                        border: `1px dashed ${c.border}`,
                        backgroundColor: c.bg,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: c.textMuted,
                        gap: 6,
                      }}>
                        <PictureOutlined style={{ fontSize: 28 }} />
                        <span style={{ fontSize: 12 }}>Belum ada foto</span>
                      </div>
                    )}
                    <div style={{ flex: 1, minWidth: 260 }}>
                      <Descriptions bordered size="small" column={1}>
                        <Descriptions.Item label="Asset Tag">
                          <span style={{ fontFamily: 'monospace', fontWeight: 600 }}>{assetHistoryData.assetTag}</span>
                        </Descriptions.Item>
                        <Descriptions.Item label="Serial Number">
                          <span style={{ fontFamily: 'monospace' }}>{assetHistoryData.serialNumber}</span>
                        </Descriptions.Item>
                        <Descriptions.Item label="Model / Nama">{assetHistoryData.model}</Descriptions.Item>
                        <Descriptions.Item label="Status"><StatusBadge status={assetHistoryData.status} /></Descriptions.Item>
                        <Descriptions.Item label="Kondisi"><ConditionBadge condition={assetHistoryData.condition} /></Descriptions.Item>
                      </Descriptions>
                    </div>
                  </div>

                  <Descriptions bordered size="small" column={2}>
                    <Descriptions.Item label="Kategori">{assetHistoryData.category?.name ?? '-'}</Descriptions.Item>
                    <Descriptions.Item label="Merk">{assetHistoryData.brand?.name ?? '-'}</Descriptions.Item>
                    <Descriptions.Item label="Lokasi">{assetHistoryData.location?.name ?? '-'}</Descriptions.Item>
                    <Descriptions.Item label="Pemegang">
                      {assetHistoryData.status === 'ASSIGNED' && assetHistoryData.assignedTo?.user?.fullName
                        ? assetHistoryData.assignedTo.user.fullName
                        : '—'}
                    </Descriptions.Item>
                    <Descriptions.Item label="Vendor">{assetHistoryData.vendor?.name ?? '-'}</Descriptions.Item>
                    <Descriptions.Item label="Tanggal Beli">
                      {assetHistoryData.purchaseDate ? dayjs(assetHistoryData.purchaseDate).format('DD MMM YYYY') : '-'}
                    </Descriptions.Item>
                    <Descriptions.Item label="Harga Beli">
                      {assetHistoryData.purchasePrice != null
                        ? new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(Number(assetHistoryData.purchasePrice))
                        : '-'}
                    </Descriptions.Item>
                    <Descriptions.Item label="Warranty Expiry">
                      {assetHistoryData.warrantyExpiry ? dayjs(assetHistoryData.warrantyExpiry).format('DD MMM YYYY') : '-'}
                    </Descriptions.Item>
                    <Descriptions.Item label="Catatan" span={2}>
                      {assetHistoryData.notes || '-'}
                    </Descriptions.Item>
                  </Descriptions>

                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: c.textPrimary, marginBottom: 8 }}>
                      Spesifikasi Teknis
                    </div>
                    {assetHistoryData.specifications &&
                    typeof assetHistoryData.specifications === 'object' &&
                    Object.keys(assetHistoryData.specifications).length > 0 ? (
                      <Descriptions bordered size="small" column={2}>
                        {Object.entries(assetHistoryData.specifications).map(([specKey, specVal]) => (
                          <Descriptions.Item key={specKey} label={specKey}>
                            {String(specVal ?? '-')}
                          </Descriptions.Item>
                        ))}
                      </Descriptions>
                    ) : (
                      <div style={{ fontSize: 13, color: c.textMuted }}>Belum ada spesifikasi teknis.</div>
                    )}
                  </div>
                </div>
              ) : <Empty description="Detail aset tidak ditemukan." style={{ padding: '32px 0' }} />
            },
            {
              key: '1', label: 'Riwayat Assignment',
              children: assetHistoryData?.assignments?.length > 0 ? (
                <Timeline style={{ marginTop: 16 }}>
                  {assetHistoryData.assignments.map((a: any) => (
                    <Timeline.Item key={a.id} color={a.returnedDate ? 'green' : 'blue'}>
                      <div style={{ fontWeight: 600, color: c.textPrimary }}>
                        {a.employee?.user?.fullName ?? 'Unknown'}
                      </div>
                      <div style={{ fontSize: 12, color: c.textMuted, marginTop: 4 }}>
                        Pinjam: {dayjs(a.assignedDate).format('DD MMM YYYY, HH:mm')}
                      </div>
                      <div style={{ fontSize: 12, color: c.textMuted }}>
                        Kembali: {a.returnedDate ? dayjs(a.returnedDate).format('DD MMM YYYY, HH:mm') : <Tag color="processing">Sedang Dipinjam</Tag>}
                      </div>
                      {a.notes && (
                        <div style={{ marginTop: 6, padding: '6px 10px', backgroundColor: c.bg, borderRadius: 4, fontSize: 12, color: c.textSecondary }}>
                          {a.notes}
                        </div>
                      )}
                    </Timeline.Item>
                  ))}
                </Timeline>
              ) : <Empty description="Belum ada riwayat peminjaman." style={{ padding: '32px 0' }} />
            },
            {
              key: '2', label: 'Riwayat Maintenance',
              children: assetHistoryData?.maintenance?.length > 0 ? (
                <Timeline style={{ marginTop: 16 }}>
                  {assetHistoryData.maintenance.map((m: any) => (
                    <Timeline.Item key={m.id} color={m.status === 'COMPLETED' ? 'green' : 'orange'}>
                      <div style={{ fontWeight: 600, color: c.textPrimary }}>{m.vendor?.name ?? 'Internal'}</div>
                      <div style={{ fontSize: 12, color: c.textMuted, marginTop: 4 }}>
                        Mulai: {dayjs(m.maintenanceDate).format('DD MMM YYYY')}
                      </div>
                      <div style={{ fontSize: 12, color: c.textMuted }}>
                        Selesai: {m.completionDate ? dayjs(m.completionDate).format('DD MMM YYYY') : <Tag color="warning">Sedang Servis</Tag>}
                      </div>
                      {m.cost != null && (
                        <div style={{ fontSize: 12, color: c.textMuted }}>
                          Biaya: {new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(Number(m.cost))}
                        </div>
                      )}
                      {m.problemDesc && (
                        <div style={{ marginTop: 6, padding: '6px 10px', backgroundColor: c.warningBg, borderRadius: 4, fontSize: 12 }}>
                          <strong>Masalah:</strong> {renderNotes(m.problemDesc)}
                        </div>
                      )}
                      {m.actionTaken && (
                        <div style={{ marginTop: 4, padding: '6px 10px', backgroundColor: c.successBg, borderRadius: 4, fontSize: 12 }}>
                          <strong>Hasil Servis:</strong> {renderNotes(m.actionTaken)}
                        </div>
                      )}
                    </Timeline.Item>
                  ))}
                </Timeline>
              ) : <Empty description="Belum ada riwayat maintenance." style={{ padding: '32px 0' }} />
            },
            {
              key: '3', label: 'Timeline',
              children: assetHistoryData?.histories?.length > 0 ? (
                <Timeline style={{ marginTop: 16 }}>
                  {assetHistoryData.histories.map((h: any) => {
                    const actionCfg = HISTORY_ACTION_LABELS[h.actionType] ?? { label: h.actionType, color: 'blue' };
                    const meta = h.metadata as Record<string, any> | null;
                    return (
                      <Timeline.Item key={h.id} color={actionCfg.color}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <Tag color={actionCfg.color} style={{ margin: 0 }}>{actionCfg.label}</Tag>
                          {meta?.from && meta?.to && (
                            <span style={{ fontSize: 12, fontFamily: 'monospace', color: c.textSecondary }}>
                              {meta.from} → {meta.to}
                            </span>
                          )}
                          {meta?.autoReturned && (
                            <Tag color="orange" style={{ margin: 0 }}>Auto-Return</Tag>
                          )}
                        </div>
                        <div style={{ fontWeight: 500, color: c.textPrimary, marginTop: 6, fontSize: 13 }}>
                          {h.description}
                        </div>
                        {meta?.reason && (
                          <div style={{ marginTop: 6, padding: '6px 10px', backgroundColor: c.bg, borderRadius: 4, fontSize: 12, color: c.textSecondary }}>
                            <strong>Alasan:</strong> {String(meta.reason)}
                          </div>
                        )}
                        <div style={{ fontSize: 12, color: c.textMuted, marginTop: 4 }}>
                          {dayjs(h.createdAt).format('DD MMM YYYY, HH:mm')} · Oleh: {h.actorName || meta?.actor || h.changedBy}
                        </div>
                      </Timeline.Item>
                    );
                  })}
                </Timeline>
              ) : <Empty description="Belum ada timeline perubahan status." style={{ padding: '32px 0' }} />
            },
            {
              key: '4', label: 'Transfer',
              children: assetHistoryData?.transfers?.length > 0 ? (
                <Timeline style={{ marginTop: 16 }}>
                  {assetHistoryData.transfers.map((t: any) => {
                    const fromEmpName = t.fromEmployee?.user?.fullName;
                    const toEmpName = t.toEmployee?.user?.fullName;
                    const fromLocName = t.fromLocation?.name ?? '-';
                    const toLocName = t.toLocation?.name ?? '-';
                    const custodyChanged = t.fromEmployeeId !== t.toEmployeeId;
                    const locChanged = t.fromLocationId !== t.toLocationId;
                    return (
                      <Timeline.Item key={t.id} color="purple">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 4 }}>
                          {custodyChanged && <Tag color="purple" style={{ margin: 0 }}>Pemindahan Pemegang</Tag>}
                          {locChanged && <Tag color="blue" style={{ margin: 0 }}>Relokasi</Tag>}
                          {!custodyChanged && !locChanged && <Tag color="default" style={{ margin: 0 }}>Transfer</Tag>}
                        </div>
                        {(fromEmpName || toEmpName) && (
                          <div style={{ fontSize: 13, color: c.textPrimary }}>
                            Pemegang: <strong>{fromEmpName ?? '—'}</strong> → <strong>{toEmpName ?? '—'}</strong>
                          </div>
                        )}
                        <div style={{ fontSize: 13, color: c.textPrimary, marginTop: 2 }}>
                          Lokasi: <strong>{fromLocName}</strong> → <strong>{toLocName}</strong>
                        </div>
                        {t.reason && (
                          <div style={{ marginTop: 6, padding: '6px 10px', backgroundColor: c.bg, borderRadius: 4, fontSize: 12, color: c.textSecondary }}>
                            <strong>Alasan:</strong> {t.reason}
                          </div>
                        )}
                        <div style={{ fontSize: 12, color: c.textMuted, marginTop: 4 }}>
                          {dayjs(t.transferDate).format('DD MMM YYYY, HH:mm')} · Oleh: {t.transferredByName || t.transferredBy}
                        </div>
                      </Timeline.Item>
                    );
                  })}
                </Timeline>
              ) : <Empty description="Belum ada riwayat transfer atau relokasi." style={{ padding: '32px 0' }} />
            }
          ]} />
        )}
      </Modal>

      {/* ReasonModal Reusable untuk Aksi Lifecycle */}
      {reasonAction && (
        <ReasonModal
          open={Boolean(reasonAction)}
          title={REASON_MODAL_META[reasonAction].title}
          description={REASON_MODAL_META[reasonAction].description(activeAsset?.status)}
          asset={activeAsset}
          confirmText={REASON_MODAL_META[reasonAction].confirmText}
          placeholder={REASON_MODAL_META[reasonAction].placeholder}
          danger={REASON_MODAL_META[reasonAction].danger}
          accentColor={REASON_MODAL_META[reasonAction].accentColor}
          loading={isReasonLoading}
          onCancel={() => setReasonAction(null)}
          onConfirm={handleReasonConfirm}
        />
      )}

      {/* Mulai Maintenance */}
      <Modal title="Mulai Maintenance Aset" open={isStartMaintModalOpen} onCancel={() => setIsStartMaintModalOpen(false)} footer={null} destroyOnClose>
        <Form form={startMaintForm} layout="vertical" onFinish={handleStartMaintSubmit}>
          <AssetInfoBanner asset={activeAsset} accentColor={c.warning} />
          <Form.Item name="vendorId" label="Vendor Servis (Opsional)">
            <Select loading={isLoadingVendors} placeholder="Pilih Vendor" allowClear>
              {vendors?.map((v: any) => <Option key={v.id} value={v.id}>{v.name}</Option>)}
            </Select>
          </Form.Item>
          <Form.Item name="startDate" label="Tanggal Mulai" rules={[{ required: true, message: 'Wajib diisi' }]}>
            <DatePicker style={{ width: '100%' }} format="YYYY-MM-DD" />
          </Form.Item>
          <Form.Item name="notes" label="Masalah / Kerusakan" rules={[{ required: true, message: 'Wajib diisi' }]}>
            <Input.TextArea placeholder="Contoh: Layar berkedip, baterai drop, dll." rows={3} />
          </Form.Item>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button onClick={() => setIsStartMaintModalOpen(false)}>Batal</Button>
            <Button
              type="primary" htmlType="submit" loading={startMaintMutation.isPending}
              style={{ backgroundColor: c.warning, borderColor: c.warning }}
            >Simpan</Button>
          </div>
        </Form>
      </Modal>

      {/* Selesaikan Maintenance */}
      <Modal title="Selesaikan Maintenance" open={isCompleteMaintModalOpen} onCancel={() => setIsCompleteMaintModalOpen(false)} footer={null} destroyOnClose>
        <Form form={completeMaintForm} layout="vertical" onFinish={handleCompleteMaintSubmit}>
          <AssetInfoBanner asset={activeAsset} accentColor={c.success} />
          <Form.Item
            name="endDate" label="Tanggal Selesai"
            rules={[{ required: true, message: 'Wajib diisi' }, ({ }) => ({
              validator(_, value) {
                if (!value || value.isAfter(dayjs('1900-01-01'))) return Promise.resolve();
                return Promise.reject(new Error('Tanggal tidak valid'));
              },
            })]}
          >
            <DatePicker style={{ width: '100%' }} format="YYYY-MM-DD" />
          </Form.Item>
          <Form.Item name="cost" label="Biaya Perbaikan (Opsional)">
            <InputNumber
              style={{ width: '100%' }} prefix="Rp"
              formatter={v => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}
              parser={v => v!.replace(/\$\s?|(\.*)/g, '')}
            />
          </Form.Item>
          <Form.Item name="notes" label="Catatan / Hasil Perbaikan (Opsional)">
            <Input.TextArea placeholder="Contoh: LCD sudah diganti, RAM ditambah." rows={3} />
          </Form.Item>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button onClick={() => setIsCompleteMaintModalOpen(false)}>Batal</Button>
            <Button
              htmlType="submit" loading={completeMaintMutation.isPending}
              style={{ backgroundColor: c.success, borderColor: c.success, color: '#fff' }}
            >Konfirmasi Selesai</Button>
          </div>
        </Form>
      </Modal>

      {/* Modal QR Code Aset */}
      <Modal
        title={`QR Code — ${qrModalAsset?.assetTag ?? ''}`}
        open={Boolean(qrModalAsset)}
        onCancel={() => setQrModalAsset(null)}
        footer={null}
        width={420}
        destroyOnClose
      >
        {qrModalAsset && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, paddingTop: 8 }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 15, fontWeight: 700, color: c.textPrimary }}>{qrModalAsset.model}</div>
              <div style={{ fontSize: 12, fontFamily: 'monospace', color: c.textMuted, marginTop: 2 }}>
                {qrModalAsset.assetTag} · SN: {qrModalAsset.serialNumber}
              </div>
            </div>

            <AssetQrImage
              assetId={qrModalAsset.id}
              assetTag={qrModalAsset.assetTag}
              size={220}
              enabled={Boolean(qrModalAsset)}
            />

            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 8, width: '100%' }}>
              <Button
                icon={<DownloadOutlined />}
                loading={downloadingQr}
                onClick={async () => {
                  setDownloadingQr(true);
                  try {
                    await downloadAssetQrPng(qrModalAsset.id, qrModalAsset.assetTag);
                  } catch (err: any) {
                    message.error(err?.response?.data?.error?.message || 'Gagal mengunduh QR Code');
                  } finally {
                    setDownloadingQr(false);
                  }
                }}
              >
                Download PNG
              </Button>
              <Button
                icon={<PrinterOutlined />}
                type="primary"
                style={{ backgroundColor: c.brand, borderColor: c.brand }}
                onClick={() => {
                  const targetId = qrModalAsset.id;
                  setQrModalAsset(null);
                  router.push(`/assets/${targetId}/label`);
                }}
              >
                Cetak Label
              </Button>
              <Button
                icon={<EyeOutlined />}
                onClick={() => {
                  const targetId = qrModalAsset.id;
                  setQrModalAsset(null);
                  router.push(`/assets/${targetId}`);
                }}
              >
                Buka Detail
              </Button>
            </div>
          </div>
        )}
      </Modal>

    </div>
  );
}
