"use client";

import React, { Suspense, useState, useEffect } from 'react';
import {
  Table,
  Button,
  Modal,
  Form,
  Input,
  InputNumber,
  DatePicker,
  Dropdown,
  Skeleton,
  Empty,
  Select,
  Alert,
  Spin,
  Radio,
} from 'antd';
import {
  SearchOutlined,
  CheckCircleOutlined,
  DeleteOutlined,
  ToolOutlined,
  DollarOutlined,
  ClockCircleOutlined,
  CarryOutOutlined,
  ReloadOutlined,
  CloseCircleOutlined,
  WarningOutlined,
  StopOutlined,
  DownOutlined,
} from '@ant-design/icons';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  useMaintenanceRecords,
  useMaintenanceStats,
  useStartPendingMaintenanceRecord,
  useMarkPendingDamaged,
  useCompleteMaintenanceRecord,
  useCancelMaintenanceRecord,
  useDeleteMaintenanceRecord,
} from '@/hooks/use-maintenance';
import { useRetireAsset } from '@/hooks/use-assets';
import { useVendors } from '@/hooks/use-master-data';
import ReasonModal from '@/components/ReasonModal';
import { useAuthStore } from '@/stores/auth-store';
import dayjs from 'dayjs';

const { RangePicker } = DatePicker;
const { Option } = Select;

const c = {
  brand: '#0284c7',
  white: '#FFFFFF',
  bg: '#F8FAFC',
  border: '#E2E8F0',
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#94A3B8',
  success: '#16a34a',
  successBg: '#f0fdf4',
  successBorder: '#bbf7d0',
  warning: '#d97706',
  warningBg: '#fffbeb',
  warningBorder: '#fde68a',
  danger: '#dc2626',
  dangerBg: '#fef2f2',
  dangerBorder: '#fecaca',
  purple: '#7c3aed',
};

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; border: string }> = {
  PENDING: {
    label: 'Menunggu Tindakan',
    color: '#b45309',
    bg: '#fef3c7',
    border: '#fcd34d',
  },
  IN_PROGRESS: {
    label: 'Dalam Perbaikan',
    color: c.warning,
    bg: c.warningBg,
    border: c.warningBorder,
  },
  COMPLETED: {
    label: 'Selesai',
    color: c.success,
    bg: c.successBg,
    border: c.successBorder,
  },
  CANCELLED: {
    label: 'Dibatalkan',
    color: c.danger,
    bg: c.dangerBg,
    border: c.dangerBorder,
  },
};

const VALID_STATUS_FILTERS = ['ALL', 'PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'];

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] ?? {
    label: status,
    color: '#64748b',
    bg: '#f8fafc',
    border: '#e2e8f0',
  };
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '2px 10px',
        borderRadius: 6,
        fontSize: 12,
        fontWeight: 600,
        color: cfg.color,
        backgroundColor: cfg.bg,
        border: `1px solid ${cfg.border}`,
        whiteSpace: 'nowrap',
      }}
    >
      {cfg.label}
    </span>
  );
}

function StatCard({
  title,
  value,
  icon,
  color,
}: {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  color: string;
}) {
  return (
    <div
      style={{
        backgroundColor: c.white,
        borderRadius: 12,
        padding: '18px 20px',
        border: `1px solid ${c.border}`,
        display: 'flex',
        alignItems: 'center',
        gap: 14,
        flex: '1 1 190px',
        minWidth: 190,
      }}
    >
      <div
        style={{
          width: 44,
          height: 44,
          borderRadius: 10,
          backgroundColor: `${color}15`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color,
          fontSize: 20,
          flexShrink: 0,
        }}
      >
        {icon}
      </div>
      <div>
        <div style={{ fontSize: 12.5, color: c.textSecondary, marginBottom: 2, fontWeight: 600 }}>
          {title}
        </div>
        <div style={{ fontSize: 22, fontWeight: 800, color: c.textPrimary, lineHeight: 1.2 }}>
          {value}
        </div>
      </div>
    </div>
  );
}

function MaintenanceContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawStatusParam = searchParams.get('status');
  const initialStatus =
    rawStatusParam && VALID_STATUS_FILTERS.includes(rawStatusParam) ? rawStatusParam : 'ALL';

  const { user } = useAuthStore();
  const isAdmin = user?.role?.name === 'ADMIN';

  const [searchText, setSearchText] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [statusFilter, setStatusFilter] = useState<string>(initialStatus);
  const [dateRange, setDateRange] = useState<[string, string] | null>(null);

  const [isStartPendingModalOpen, setIsStartPendingModalOpen] = useState(false);
  const [isMarkDamagedModalOpen, setIsMarkDamagedModalOpen] = useState(false);
  const [isCompleteModalOpen, setIsCompleteModalOpen] = useState(false);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [isRetireModalOpen, setIsRetireModalOpen] = useState(false);
  const [activeRecord, setActiveRecord] = useState<any>(null);
  const [startPendingForm] = Form.useForm();
  const [completeForm] = Form.useForm();
  const completeOutcome = Form.useWatch('outcome', completeForm) || 'AVAILABLE';

  useEffect(() => {
    if (rawStatusParam && VALID_STATUS_FILTERS.includes(rawStatusParam)) {
      setStatusFilter(rawStatusParam);
      setPage(1);
    }
  }, [rawStatusParam]);

  const { data: statsData, isLoading: isLoadingStats } = useMaintenanceStats();
  const { data: vendors, isLoading: isLoadingVendors } = useVendors();

  const { data: maintenanceData, isLoading } = useMaintenanceRecords({
    page,
    limit,
    search: debouncedSearch,
    status: statusFilter,
    startDate: dateRange?.[0],
    endDate: dateRange?.[1],
  });

  const records = maintenanceData?.data ?? [];
  const meta = maintenanceData?.meta ?? { total: 0, page: 1, limit: 10 };

  const startPendingMutation = useStartPendingMaintenanceRecord();
  const markPendingDamagedMutation = useMarkPendingDamaged();
  const completeMutation = useCompleteMaintenanceRecord();
  const cancelMutation = useCancelMaintenanceRecord();
  const deleteMutation = useDeleteMaintenanceRecord();
  const retireAssetMutation = useRetireAsset();

  useEffect(() => {
    const h = setTimeout(() => {
      setDebouncedSearch(searchText);
      setPage(1);
    }, 400);
    return () => clearTimeout(h);
  }, [searchText]);

  const handleStatusTabChange = (nextStatus: string) => {
    setStatusFilter(nextStatus);
    setPage(1);
    router.replace(nextStatus === 'ALL' ? '/maintenance' : `/maintenance?status=${nextStatus}`);
  };

  const handleOpenStartPendingModal = (record: any) => {
    setActiveRecord(record);
    startPendingForm.resetFields();
    startPendingForm.setFieldsValue({
      startDate: dayjs(),
      notes: record.problemDesc || '',
    });
    setIsStartPendingModalOpen(true);
  };

  const handleStartPendingSubmit = async (values: any) => {
    try {
      await startPendingMutation.mutateAsync({
        id: activeRecord.id,
        data: {
          vendorId: values.vendorId || undefined,
          technician: values.technician || undefined,
          startDate: values.startDate ? values.startDate.toISOString() : undefined,
          notes: values.notes,
        },
      });
      setIsStartPendingModalOpen(false);
    } catch {
      // Ditangani oleh mutation onError
    }
  };

  const handleOpenCompleteModal = (record: any) => {
    setActiveRecord(record);
    completeForm.resetFields();
    completeForm.setFieldsValue({
      endDate: dayjs(),
      outcome: 'AVAILABLE',
    });
    setIsCompleteModalOpen(true);
  };

  const handleCompleteSubmit = async (values: any) => {
    try {
      await completeMutation.mutateAsync({
        id: activeRecord.id,
        data: {
          endDate: values.endDate.toISOString(),
          cost: values.cost,
          notes: values.notes,
          outcome: values.outcome || 'AVAILABLE',
        },
      });
      setIsCompleteModalOpen(false);
    } catch {
      // Ditangani oleh mutation onError
    }
  };

  const handleOpenMarkDamagedModal = (record: any) => {
    setActiveRecord(record);
    setIsMarkDamagedModalOpen(true);
  };

  const handleMarkDamagedConfirm = async (reason: string) => {
    if (!activeRecord) return;
    await markPendingDamagedMutation.mutateAsync({ id: activeRecord.id, reason });
    setIsMarkDamagedModalOpen(false);
  };

  const handleOpenRetireModal = (record: any) => {
    setActiveRecord(record);
    setIsRetireModalOpen(true);
  };

  const handleRetireConfirm = async (reason: string) => {
    if (!activeRecord?.asset?.id) return;
    await retireAssetMutation.mutateAsync({ id: activeRecord.asset.id, reason });
    setIsRetireModalOpen(false);
  };

  const handleOpenCancelModal = (record: any) => {
    setActiveRecord(record);
    setIsCancelModalOpen(true);
  };

  const handleCancelConfirm = async (reason: string) => {
    if (!activeRecord) return;
    await cancelMutation.mutateAsync({ id: activeRecord.id, reason });
    setIsCancelModalOpen(false);
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteMutation.mutateAsync(id);
    } catch {
      // Ditangani oleh mutation onError
    }
  };

  const handleConfirmDelete = (record: any) => {
    Modal.confirm({
      title: 'Hapus record maintenance ini?',
      content: `Riwayat maintenance untuk ${record.asset?.model || 'aset ini'} akan dihapus permanen.`,
      okText: 'Ya, Hapus',
      okType: 'danger',
      cancelText: 'Batal',
      onOk: () => handleDelete(record.id),
    });
  };

  const handleResetFilters = () => {
    setSearchText('');
    setDebouncedSearch('');
    setDateRange(null);
    handleStatusTabChange('ALL');
  };

  const columns = React.useMemo(
    () => [
      {
        title: 'Tanggal',
        dataIndex: 'maintenanceDate',
        key: 'maintenanceDate',
        width: 115,
        render: (v: string) => (
          <span style={{ fontSize: 13, color: c.textSecondary }}>
            {dayjs(v).format('DD MMM YYYY')}
          </span>
        ),
      },
      {
        title: 'Aset & Keluhan',
        key: 'asset',
        render: (record: any) => {
          const assetStatus = record.asset?.status;
          return (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', fontWeight: 600, color: c.textPrimary }}>
                <span>{record.asset?.model ?? '-'}</span>
                <span style={{ fontSize: 12, color: c.textMuted, fontFamily: 'monospace', fontWeight: 500 }}>
                  ({record.asset?.assetTag ?? '-'})
                </span>
                {assetStatus === 'DAMAGED' && (
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      padding: '1px 7px',
                      borderRadius: 5,
                      backgroundColor: '#fff7ed',
                      color: '#c2410c',
                      border: '1px solid #fed7aa',
                    }}
                  >
                    Aset: Rusak
                  </span>
                )}
                {assetStatus === 'RETIRED' && (
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      padding: '1px 7px',
                      borderRadius: 5,
                      backgroundColor: '#f1f5f9',
                      color: '#475569',
                      border: '1px solid #cbd5e1',
                    }}
                  >
                    Aset: Pensiun
                  </span>
                )}
              </div>
              {record.problemDesc && (
                <div style={{ fontSize: 12.5, color: c.textSecondary, marginTop: 2 }}>
                  {record.problemDesc}
                </div>
              )}
              {record.actionTaken && (
                <div style={{ fontSize: 12, color: c.textMuted, marginTop: 2 }}>
                  Tindakan: {record.actionTaken}
                </div>
              )}
            </div>
          );
        },
      },
      {
        title: 'Teknisi / Vendor',
        key: 'technician',
        width: 170,
        render: (record: any) => (
          <span style={{ color: record.vendor || record.technician ? c.textSecondary : c.textMuted, fontSize: 13 }}>
            {record.vendor ? record.vendor.name : record.technician || 'Belum ditentukan'}
          </span>
        ),
      },
      {
        title: 'Biaya',
        key: 'cost',
        width: 130,
        render: (record: any) => {
          if (record.cost == null) return <span style={{ color: c.textMuted }}>—</span>;
          return (
            <span style={{ fontWeight: 600, color: c.textPrimary }}>
              {new Intl.NumberFormat('id-ID', {
                style: 'currency',
                currency: 'IDR',
                minimumFractionDigits: 0,
              }).format(Number(record.cost))}
            </span>
          );
        },
      },
      {
        title: 'Status',
        key: 'status',
        width: 165,
        render: (record: any) => <StatusBadge status={record.status} />,
      },
      {
        title: 'Aksi',
        key: 'action',
        width: 170,
        render: (_: any, record: any) => {
          const canRetireDamagedAsset =
            isAdmin &&
            record.status !== 'PENDING' &&
            record.status !== 'IN_PROGRESS' &&
            record.asset?.status === 'DAMAGED';

          const menuItems: any[] = [];

          if (record.status === 'PENDING') {
            menuItems.push(
              {
                key: 'start',
                label: (
                  <span style={{ fontWeight: 600, color: '#b45309' }}>Mulai Maintenance</span>
                ),
                icon: <ToolOutlined style={{ color: '#d97706' }} />,
                onClick: () => handleOpenStartPendingModal(record),
              },
              {
                key: 'mark-damaged',
                label: (
                  <span style={{ fontWeight: 500, color: '#c2410c' }}>
                    Tidak Bisa Diperbaiki (Rusak)
                  </span>
                ),
                icon: <WarningOutlined style={{ color: '#ea580c' }} />,
                onClick: () => handleOpenMarkDamagedModal(record),
              },
              {
                key: 'cancel',
                label: <span style={{ color: c.danger }}>Tolak / Batalkan Laporan</span>,
                icon: <CloseCircleOutlined style={{ color: c.danger }} />,
                onClick: () => handleOpenCancelModal(record),
              }
            );
          } else if (record.status === 'IN_PROGRESS') {
            menuItems.push(
              {
                key: 'complete',
                label: <span style={{ fontWeight: 600, color: c.success }}>Selesaikan</span>,
                icon: <CheckCircleOutlined style={{ color: c.success }} />,
                onClick: () => handleOpenCompleteModal(record),
              },
              {
                key: 'cancel',
                label: <span style={{ color: c.danger }}>Batalkan Maintenance</span>,
                icon: <CloseCircleOutlined style={{ color: c.danger }} />,
                onClick: () => handleOpenCancelModal(record),
              }
            );
          }

          if (canRetireDamagedAsset) {
            if (menuItems.length > 0) menuItems.push({ type: 'divider' });
            menuItems.push({
              key: 'retire',
              label: <span style={{ fontWeight: 600, color: c.danger }}>Pensiunkan Aset (Retire)</span>,
              icon: <StopOutlined style={{ color: c.danger }} />,
              onClick: () => handleOpenRetireModal(record),
            });
          }

          if (isAdmin && record.status !== 'IN_PROGRESS') {
            if (menuItems.length > 0) menuItems.push({ type: 'divider' });
            menuItems.push({
              key: 'delete',
              label: <span style={{ color: c.danger }}>Hapus Record</span>,
              icon: <DeleteOutlined style={{ color: c.danger }} />,
              onClick: () => handleConfirmDelete(record),
            });
          }

          if (menuItems.length === 0) {
            return <span style={{ color: c.textMuted }}>—</span>;
          }

          const isPending = record.status === 'PENDING';
          const isInProgress = record.status === 'IN_PROGRESS';

          return (
            <Dropdown menu={{ items: menuItems }} trigger={['click']} placement="bottomRight">
              {isPending ? (
                <Button
                  size="small"
                  type="primary"
                  style={{
                    backgroundColor: c.warning,
                    borderColor: c.warning,
                    fontWeight: 600,
                  }}
                >
                  Tindak Lanjuti <DownOutlined style={{ fontSize: 10, marginLeft: 2 }} />
                </Button>
              ) : isInProgress ? (
                <Button
                  size="small"
                  type="primary"
                  style={{
                    backgroundColor: c.success,
                    borderColor: c.success,
                    fontWeight: 600,
                  }}
                >
                  Proses <DownOutlined style={{ fontSize: 10, marginLeft: 2 }} />
                </Button>
              ) : (
                <Button
                  size="small"
                  style={{
                    color: '#334155',
                    borderColor: '#cbd5e1',
                    backgroundColor: '#f8fafc',
                    fontWeight: 500,
                  }}
                >
                  Aksi <DownOutlined style={{ fontSize: 10, marginLeft: 2 }} />
                </Button>
              )}
            </Dropdown>
          );
        },
      },
    ],
    [isAdmin]
  );

  const pendingCount = statsData?.pending ?? 0;

  const tabs = [
    { key: 'ALL', label: `Semua ${statsData ? `(${statsData.total})` : ''}` },
    {
      key: 'PENDING',
      label: `Laporan Masuk ${pendingCount > 0 ? `(${pendingCount})` : '(0)'}`,
    },
    {
      key: 'IN_PROGRESS',
      label: `Dalam Perbaikan ${statsData ? `(${statsData.inProgress})` : ''}`,
    },
    { key: 'COMPLETED', label: `Selesai ${statsData ? `(${statsData.completed})` : ''}` },
    { key: 'CANCELLED', label: 'Dibatalkan' },
  ];

  const isPendingCancel = activeRecord?.status === 'PENDING';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {pendingCount > 0 && (
        <Alert
          type="warning"
          showIcon
          message={
            <span>
              Terdapat <strong>{pendingCount}</strong> laporan kerusakan dari karyawan yang belum ditindaklanjuti. Aset masih tetap berstatus <strong>Dipakai</strong> sampai Tim IT klik <strong>Mulai Maintenance</strong> atau membatalkan laporan.
            </span>
          }
          action={
            statusFilter !== 'PENDING' ? (
              <Button size="small" onClick={() => handleStatusTabChange('PENDING')}>
                Lihat Laporan Masuk
              </Button>
            ) : undefined
          }
        />
      )}

      {/* ── Statistics Cards ── */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
        {isLoadingStats ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              style={{
                flex: '1 1 190px',
                minWidth: 190,
                backgroundColor: c.white,
                padding: 18,
                borderRadius: 12,
                border: `1px solid ${c.border}`,
              }}
            >
              <Skeleton active avatar={{ shape: 'square', size: 44 }} paragraph={{ rows: 1 }} />
            </div>
          ))
        ) : (
          <>
            <StatCard
              title="Laporan Masuk (Pending)"
              value={pendingCount}
              icon={<WarningOutlined />}
              color="#b45309"
            />
            <StatCard
              title="Dalam Perbaikan"
              value={statsData?.inProgress || 0}
              icon={<ClockCircleOutlined />}
              color={c.warning}
            />
            <StatCard
              title="Selesai"
              value={statsData?.completed || 0}
              icon={<CarryOutOutlined />}
              color={c.success}
            />
            <StatCard
              title="Total Biaya Selesai"
              value={new Intl.NumberFormat('id-ID', {
                style: 'currency',
                currency: 'IDR',
                minimumFractionDigits: 0,
              }).format(statsData?.totalCost || 0)}
              icon={<DollarOutlined />}
              color={c.purple}
            />
          </>
        )}
      </div>

      {/* ── Table Card ── */}
      <div
        style={{
          backgroundColor: c.white,
          border: `1px solid ${c.border}`,
          borderRadius: 12,
          overflow: 'hidden',
        }}
      >
        <div style={{ borderBottom: `1px solid ${c.border}`, paddingLeft: 4 }}>
          <div style={{ display: 'flex', overflow: 'auto' }}>
            {tabs.map((tab) => {
              const isActive = statusFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  onClick={() => handleStatusTabChange(tab.key)}
                  style={{
                    padding: '12px 18px',
                    fontSize: 13,
                    fontWeight: isActive ? 600 : 500,
                    color: isActive
                      ? tab.key === 'PENDING'
                        ? '#b45309'
                        : c.brand
                      : c.textSecondary,
                    backgroundColor: 'transparent',
                    border: 'none',
                    borderBottom: isActive
                      ? `2px solid ${tab.key === 'PENDING' ? '#d97706' : c.brand}`
                      : '2px solid transparent',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div
          style={{
            padding: '16px 20px',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
            borderBottom: `1px solid ${c.border}`,
          }}
        >
          <Input
            placeholder="Cari aset atau teknisi..."
            prefix={<SearchOutlined style={{ color: c.textMuted }} />}
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            allowClear
            style={{ width: 280 }}
          />
          <RangePicker
            style={{ width: 260 }}
            onChange={(dates, dateStrings) => {
              if (dates) setDateRange([dateStrings[0], dateStrings[1]]);
              else setDateRange(null);
              setPage(1);
            }}
          />
          {(searchText || dateRange || statusFilter !== 'ALL') && (
            <Button type="text" icon={<ReloadOutlined />} onClick={handleResetFilters} style={{ color: c.textMuted }}>
              Reset
            </Button>
          )}
          <div style={{ marginLeft: 'auto', color: c.textMuted, fontSize: 13 }}>
            {meta.total > 0 && `${meta.total} record ditemukan`}
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          {isLoading ? (
            <div style={{ padding: 24 }}>
              <Skeleton active paragraph={{ rows: 8 }} />
            </div>
          ) : records.length === 0 ? (
            <Empty
              description={
                debouncedSearch || statusFilter !== 'ALL' || dateRange
                  ? 'Tidak ada record maintenance yang sesuai filter.'
                  : 'Belum ada riwayat maintenance.'
              }
              style={{ padding: '48px 0' }}
            />
          ) : (
            <Table
              columns={columns}
              dataSource={records}
              rowKey="id"
              scroll={{ x: 'max-content' }}
              size="middle"
              pagination={{
                current: page,
                pageSize: limit,
                total: meta.total,
                showSizeChanger: true,
                pageSizeOptions: ['10', '25', '50'],
                showTotal: (total) => `Total ${total} record`,
                style: { padding: '12px 20px' },
              }}
              onChange={(pagination) => {
                setPage(pagination.current ?? 1);
                setLimit(pagination.pageSize ?? 10);
              }}
            />
          )}
        </div>
      </div>

      {/* ── Modal Proses Laporan Masuk (PENDING -> IN_PROGRESS) ── */}
      <Modal
        title="Mulai Maintenance dari Laporan Karyawan"
        open={isStartPendingModalOpen}
        onCancel={() => setIsStartPendingModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={startPendingForm} layout="vertical" onFinish={handleStartPendingSubmit} style={{ marginTop: 12 }}>
          <div
            style={{
              marginBottom: 16,
              padding: '10px 14px',
              borderRadius: 8,
              backgroundColor: c.warningBg,
              border: `1px solid ${c.warningBorder}`,
            }}
          >
            <div style={{ fontSize: 11, fontWeight: 700, color: '#b45309', textTransform: 'uppercase' }}>
              Aset Dilaporkan
            </div>
            <div style={{ fontSize: 14, fontWeight: 700, color: c.textPrimary }}>
              {activeRecord?.asset?.model}
            </div>
            <div style={{ fontSize: 12, color: c.textSecondary, fontFamily: 'monospace' }}>
              {activeRecord?.asset?.assetTag}
            </div>
          </div>

          <Alert
            type="info"
            showIcon
            style={{ marginBottom: 16 }}
            message="Saat dikonfirmasi, status aset akan berubah menjadi Maintenance dan pemegang aset saat ini akan dilepas otomatis."
          />

          <Form.Item name="vendorId" label="Vendor Servis (Opsional)">
            <Select loading={isLoadingVendors} placeholder="Pilih Vendor" allowClear>
              {vendors?.map((v: any) => (
                <Option key={v.id} value={v.id}>
                  {v.name}
                </Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item name="technician" label="Teknisi Penanggung Jawab (Opsional)">
            <Input placeholder="Contoh: Raka (IT Support)" />
          </Form.Item>

          <Form.Item name="startDate" label="Tanggal Mulai Perbaikan">
            <DatePicker style={{ width: '100%' }} format={['YYYY-MM-DD', 'DD-MM-YYYY', 'DD/MM/YYYY']} needConfirm={false} />
          </Form.Item>

          <Form.Item name="notes" label="Deskripsi Masalah">
            <Input.TextArea rows={3} />
          </Form.Item>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button onClick={() => setIsStartPendingModalOpen(false)}>Batal</Button>
            <Button
              type="primary"
              htmlType="submit"
              loading={startPendingMutation.isPending}
              style={{ backgroundColor: c.warning, borderColor: c.warning }}
            >
              Konfirmasi &amp; Mulai Maintenance
            </Button>
          </div>
        </Form>
      </Modal>

      {/* ── Modal Selesaikan Maintenance ── */}
      <Modal
        title="Selesaikan Maintenance"
        open={isCompleteModalOpen}
        onCancel={() => setIsCompleteModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={completeForm} layout="vertical" onFinish={handleCompleteSubmit} style={{ marginTop: 12 }}>
          <div
            style={{
              marginBottom: 16,
              padding: '10px 14px',
              borderRadius: 6,
              backgroundColor: completeOutcome === 'DAMAGED' ? '#fff7ed' : `${c.success}12`,
              border: `1px solid ${completeOutcome === 'DAMAGED' ? '#fed7aa' : `${c.success}30`}`,
            }}
          >
            <div
              style={{
                fontSize: 11,
                fontWeight: 700,
                color: completeOutcome === 'DAMAGED' ? '#c2410c' : c.success,
                textTransform: 'uppercase',
                marginBottom: 4,
              }}
            >
              Aset yang Diperbaiki
            </div>
            <div style={{ fontSize: 14, fontWeight: 600, color: c.textPrimary }}>{activeRecord?.asset?.model}</div>
            <div style={{ fontSize: 12, color: c.textMuted, marginTop: 2 }}>{activeRecord?.asset?.assetTag}</div>
          </div>

          <Form.Item
            name="outcome"
            label="Hasil Akhir Perbaikan"
            initialValue="AVAILABLE"
            rules={[{ required: true, message: 'Pilih hasil perbaikan' }]}
          >
            <Radio.Group style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <Radio value="AVAILABLE">
                Berhasil Diperbaiki — Kembali <strong>Tersedia (AVAILABLE)</strong>
              </Radio>
              <Radio value="DAMAGED">
                Tidak Bisa Diperbaiki — Tandai <strong>Rusak (DAMAGED)</strong>
              </Radio>
            </Radio.Group>
          </Form.Item>

          {completeOutcome === 'DAMAGED' && (
            <Alert
              type="warning"
              showIcon
              style={{ marginBottom: 16 }}
              message="Aset akan ditandai Rusak (DAMAGED) agar tidak dipinjamkan kembali, dan dapat dipensiunkan (Retire) oleh Admin."
            />
          )}

          <Form.Item
            name="endDate"
            label="Tanggal Selesai"
            rules={[
              { required: true, message: 'Wajib diisi' },
              () => ({
                validator(_, value) {
                  if (!value || value.isAfter(dayjs('1900-01-01'))) return Promise.resolve();
                  return Promise.reject(new Error('Tanggal tidak valid'));
                },
              }),
            ]}
          >
            <DatePicker style={{ width: '100%' }} format={['YYYY-MM-DD', 'DD-MM-YYYY', 'DD/MM/YYYY']} needConfirm={false} />
          </Form.Item>

          <Form.Item name="cost" label="Total Biaya Perbaikan / Pengecekan (Opsional)">
            <InputNumber
              style={{ width: '100%' }}
              prefix="Rp"
              formatter={(v) => `${v ?? ''}`.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}
              parser={(v) => v!.replace(/\$\s?|(\.*)/g, '') as any}
            />
          </Form.Item>

          <Form.Item name="notes" label="Catatan / Tindakan yang Dilakukan (Opsional)">
            <Input.TextArea
              placeholder={
                completeOutcome === 'DAMAGED'
                  ? 'Contoh: Motherboard rusak total, biaya perbaikan melebihi harga unit baru.'
                  : 'Contoh: LCD telah diganti, sistem operasi diinstal ulang.'
              }
              rows={3}
            />
          </Form.Item>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 24 }}>
            <Button onClick={() => setIsCompleteModalOpen(false)}>Batal</Button>
            <Button
              htmlType="submit"
              loading={completeMutation.isPending}
              style={{
                backgroundColor: completeOutcome === 'DAMAGED' ? '#ea580c' : c.success,
                borderColor: completeOutcome === 'DAMAGED' ? '#ea580c' : c.success,
                color: '#fff',
              }}
            >
              {completeOutcome === 'DAMAGED' ? 'Tandai Rusak (DAMAGED)' : 'Konfirmasi Selesai'}
            </Button>
          </div>
        </Form>
      </Modal>

      <ReasonModal
        open={isMarkDamagedModalOpen}
        title="Tandai Aset Tidak Bisa Diperbaiki (Rusak)"
        description="Tanpa perlu masuk antrean servis, pemegang aset akan otomatis dilepas dan status aset berubah menjadi Rusak (DAMAGED). Setelah itu Admin dapat memensiunkan (Retire) aset bila diperlukan."
        asset={activeRecord?.asset}
        confirmText="Tandai Rusak (DAMAGED)"
        placeholder="Contoh: Mainboard terbakar setelah dicek fisik, tidak ekonomis diperbaiki"
        danger
        accentColor="#ea580c"
        loading={markPendingDamagedMutation.isPending}
        onCancel={() => setIsMarkDamagedModalOpen(false)}
        onConfirm={handleMarkDamagedConfirm}
      />

      <ReasonModal
        open={isRetireModalOpen}
        title="Pensiunkan Aset (Retire)"
        description="Status RETIRED bersifat permanen (terminal). Aset yang dipensiunkan tidak dapat dipinjamkan atau diaktifkan kembali."
        asset={activeRecord?.asset}
        confirmText="Pensiunkan Aset"
        placeholder="Contoh: Unit dinyatakan rusak permanen dan dihapusbukukan dari operasional"
        danger
        accentColor="#475569"
        loading={retireAssetMutation.isPending}
        onCancel={() => setIsRetireModalOpen(false)}
        onConfirm={handleRetireConfirm}
      />

      <ReasonModal
        open={isCancelModalOpen}
        title={isPendingCancel ? 'Tolak / Batalkan Laporan Kerusakan' : 'Batalkan Maintenance'}
        description={
          isPendingCancel
            ? 'Laporan kerusakan akan dibatalkan (CANCELLED) dan aset tetap tercatat pada pemegangnya saat ini.'
            : 'Record maintenance aktif akan dibatalkan (CANCELLED) dan aset kembali ke status Tersedia (AVAILABLE).'
        }
        asset={activeRecord?.asset}
        confirmText={isPendingCancel ? 'Batalkan Laporan' : 'Batalkan Maintenance'}
        placeholder="Contoh: Masalah hanya pengaturan software dan perangkat tetap aman dipakai"
        danger
        accentColor={c.danger}
        loading={cancelMutation.isPending}
        onCancel={() => setIsCancelModalOpen(false)}
        onConfirm={handleCancelConfirm}
      />
    </div>
  );
}

export default function MaintenancePage() {
  return (
    <Suspense
      fallback={
        <div style={{ display: 'flex', justifyContent: 'center', padding: '64px 0' }}>
          <Spin size="large" />
        </div>
      }
    >
      <MaintenanceContent />
    </Suspense>
  );
}
