"use client";

import React, { useState, useEffect } from 'react';
import {
  Table, Button, Modal, Form, Input, InputNumber, DatePicker,
  Space, Popconfirm, Tag, message, Dropdown, Skeleton, Empty, Tooltip,
  Row, Col
} from 'antd';
import {
  SearchOutlined, CheckCircleOutlined, DeleteOutlined, 
  MoreOutlined, ToolOutlined, DollarOutlined, ClockCircleOutlined,
  CarryOutOutlined, ReloadOutlined, CloseCircleOutlined
} from '@ant-design/icons';
import {
  useMaintenanceRecords, useMaintenanceStats, 
  useCompleteMaintenanceRecord, useCancelMaintenanceRecord, useDeleteMaintenanceRecord 
} from '@/hooks/use-maintenance';
import ReasonModal from '@/components/ReasonModal';
import { useAuthStore } from '@/stores/auth-store';
import dayjs from 'dayjs';

const { RangePicker } = DatePicker;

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
};

// ─── Status helpers ────────────────────────────────────────────────────────────
const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; border: string }> = {
  PENDING:          { label: 'Pending',         color: c.neutral, bg: c.neutralBg, border: c.neutralBorder },
  IN_PROGRESS:      { label: 'Dalam Perbaikan', color: c.warning, bg: c.warningBg, border: c.warningBorder },
  COMPLETED:        { label: 'Selesai',         color: c.success, bg: c.successBg, border: c.successBorder },
  CANCELLED:        { label: 'Dibatalkan',      color: c.danger,  bg: c.dangerBg,  border: c.dangerBorder },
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

// ─── Stats Card Component ─────────────────────────────────────────────────────
function StatCard({ title, value, icon, color }: { title: string, value: string | number, icon: React.ReactNode, color: string }) {
  return (
    <div style={{
      backgroundColor: c.white, borderRadius: 8, padding: 20,
      border: `1px solid ${c.border}`, display: 'flex', alignItems: 'center', gap: 16,
      flex: '1 1 200px', minWidth: 200
    }}>
      <div style={{
        width: 48, height: 48, borderRadius: '50%', backgroundColor: `${color}15`,
        display: 'flex', alignItems: 'center', justifyContent: 'center', color: color, fontSize: 24
      }}>
        {icon}
      </div>
      <div>
        <div style={{ fontSize: 13, color: c.textSecondary, marginBottom: 4, fontWeight: 500 }}>{title}</div>
        <div style={{ fontSize: 24, fontWeight: 700, color: c.textPrimary, lineHeight: 1.2 }}>{value}</div>
      </div>
    </div>
  );
}

export default function MaintenancePage() {
  const { user } = useAuthStore();
  const isAdmin = user?.role?.name === 'ADMIN';

  // ── Filter / pagination state ──
  const [searchText, setSearchText] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [dateRange, setDateRange] = useState<[string, string] | null>(null);

  // ── Modal state ──
  const [isCompleteModalOpen, setIsCompleteModalOpen] = useState(false);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [activeRecord, setActiveRecord] = useState<any>(null);
  const [completeForm] = Form.useForm();

  // ── Data hooks ──
  const { data: statsData, isLoading: isLoadingStats } = useMaintenanceStats();
  
  const { data: maintenanceData, isLoading, refetch } = useMaintenanceRecords({
    page,
    limit,
    search: debouncedSearch,
    status: statusFilter,
    startDate: dateRange?.[0],
    endDate: dateRange?.[1],
  });

  const records = maintenanceData?.data ?? [];
  const meta = maintenanceData?.meta ?? { total: 0, page: 1, limit: 10 };

  // ── Mutations ──
  const completeMutation = useCompleteMaintenanceRecord();
  const cancelMutation = useCancelMaintenanceRecord();
  const deleteMutation = useDeleteMaintenanceRecord();

  useEffect(() => {
    const h = setTimeout(() => {
      setDebouncedSearch(searchText);
      setPage(1);
    }, 500);
    return () => clearTimeout(h);
  }, [searchText]);

  // ── Handlers ──
  const handleOpenCompleteModal = (record: any) => {
    setActiveRecord(record);
    completeForm.resetFields();
    completeForm.setFieldsValue({
      endDate: dayjs(),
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
        }
      });
      setIsCompleteModalOpen(false);
    } catch {
      // Error toast ditangani oleh mutation hook onError
    }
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
      // Error toast ditangani oleh mutation hook onError
    }
  };

  const handleResetFilters = () => {
    setSearchText('');
    setDebouncedSearch('');
    setDateRange(null);
    setStatusFilter('ALL');
    setPage(1);
  };

  // ── Columns ──
  const columns = React.useMemo(() => [
    {
      title: 'Tgl Mulai',
      dataIndex: 'maintenanceDate',
      key: 'maintenanceDate',
      width: 120,
      render: (v: string) => (
        <span style={{ fontSize: 13, color: c.textSecondary }}>{dayjs(v).format('DD MMM YYYY')}</span>
      ),
    },
    {
      title: 'Aset',
      key: 'asset',
      render: (record: any) => (
        <div>
          <div style={{ fontWeight: 600, color: c.textPrimary }}>{record.asset?.model ?? '-'}</div>
          <div style={{ fontSize: 12, color: c.textMuted, fontFamily: 'monospace' }}>{record.asset?.assetTag ?? '-'}</div>
        </div>
      ),
    },
    {
      title: 'Teknisi / Vendor',
      key: 'technician',
      render: (record: any) => (
        <span style={{ color: c.textSecondary, fontSize: 13 }}>
          {record.vendor ? record.vendor.name : record.technician || '-'}
        </span>
      ),
    },
    {
      title: 'Biaya',
      key: 'cost',
      render: (record: any) => {
        if (record.cost == null) return <span style={{ color: c.textMuted }}>-</span>;
        return (
          <span style={{ fontWeight: 500 }}>
            {new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(Number(record.cost))}
          </span>
        );
      },
    },
    {
      title: 'Status',
      key: 'status',
      width: 140,
      render: (record: any) => <StatusBadge status={record.status} />,
    },
    {
      title: 'Aksi',
      key: 'action',
      width: 160,
      render: (_: any, record: any) => {
        const moreItems: any[] = [];

        if (record.status === 'IN_PROGRESS') {
          moreItems.push({
            key: 'cancel',
            label: <span style={{ color: c.danger }}>Batalkan Maintenance</span>,
            icon: <CloseCircleOutlined style={{ color: c.danger }} />,
            onClick: () => handleOpenCancelModal(record),
          });
        }
        
        if (isAdmin) {
          if (moreItems.length > 0) moreItems.push({ type: 'divider' });
          moreItems.push({
            key: 'delete',
            label: (
              <Popconfirm
                title="Hapus record maintenance ini?"
                description="Tindakan ini tidak memengaruhi status aset secara otomatis."
                onConfirm={() => handleDelete(record.id)}
                okText="Ya, Hapus" cancelText="Batal"
                okButtonProps={{ danger: true }}
              >
                <span style={{ color: c.danger }}>Hapus Record</span>
              </Popconfirm>
            ),
            icon: <DeleteOutlined style={{ color: c.danger }} />,
          });
        }

        const primaryActions = [];
        if (record.status === 'IN_PROGRESS' || record.status === 'PENDING') {
          primaryActions.push(
            <Button
              key="complete" size="small" type="primary"
              style={{ backgroundColor: c.success, borderColor: c.success }}
              icon={<CheckCircleOutlined />}
              onClick={() => handleOpenCompleteModal(record)}
            >Selesaikan</Button>
          );
        }

        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'nowrap' }}>
            {primaryActions}
            {moreItems.length > 0 && (
              <Dropdown menu={{ items: moreItems }} trigger={['click']} placement="bottomRight">
                <Button size="small" type="text" icon={<MoreOutlined />} style={{ color: c.textMuted }} />
              </Dropdown>
            )}
          </div>
        );
      },
    },
  ], [isAdmin]);

  // ── Tabs Config ──
  const tabs = [
    { key: 'ALL', label: `Semua ${statsData ? `(${statsData.total})` : ''}` },
    { key: 'IN_PROGRESS', label: `Sedang Berjalan ${statsData ? `(${statsData.inProgress})` : ''}` },
    { key: 'COMPLETED', label: `Selesai ${statsData ? `(${statsData.completed})` : ''}` },
    { key: 'CANCELLED', label: 'Dibatalkan' },
  ];

  return (
    <div style={{ fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif' }}>
      
      {/* ── Page Header ── */}
      <div style={{ marginBottom: 24 }}>
        <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: c.textPrimary, lineHeight: '1.3' }}>
          Manajemen Maintenance
        </h2>
        <p style={{ margin: '4px 0 0', fontSize: 13, color: c.textMuted }}>
          Kelola riwayat perbaikan aset, estimasi biaya, dan laporan pemeliharaan perangkat IT.
        </p>
      </div>

      {/* ── Statistics Cards ── */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginBottom: 24 }}>
        {isLoadingStats ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} style={{ flex: '1 1 200px', minWidth: 200, backgroundColor: c.white, padding: 20, borderRadius: 8, border: `1px solid ${c.border}` }}>
              <Skeleton active avatar={{ shape: 'circle', size: 48 }} paragraph={{ rows: 1, width: '60%' }} title={{ width: '40%' }} />
            </div>
          ))
        ) : (
          <>
            <StatCard title="Total Maintenance" value={statsData?.total || 0} icon={<ToolOutlined />} color={c.brand} />
            <StatCard title="Sedang Berjalan" value={statsData?.inProgress || 0} icon={<ClockCircleOutlined />} color={c.warning} />
            <StatCard title="Selesai" value={statsData?.completed || 0} icon={<CarryOutOutlined />} color={c.success} />
            <StatCard 
              title="Total Estimasi Biaya" 
              value={new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(statsData?.totalCost || 0)} 
              icon={<DollarOutlined />} color={c.purple} 
            />
          </>
        )}
      </div>

      {/* ── Table Card ── */}
      <div style={{ backgroundColor: c.white, border: `1px solid ${c.border}`, borderRadius: 8, overflow: 'hidden' }}>
        
        {/* Status Tabs */}
        <div style={{ borderBottom: `1px solid ${c.border}`, paddingLeft: 4 }}>
          <div style={{ display: 'flex', overflow: 'auto' }}>
            {tabs.map(tab => {
              const isActive = statusFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  onClick={() => { setStatusFilter(tab.key); setPage(1); }}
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
          padding: '16px 20px', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap',
          borderBottom: `1px solid ${c.border}`,
        }}>
          <Input
            placeholder="Cari aset atau teknisi..."
            prefix={<SearchOutlined style={{ color: c.textMuted }} />}
            value={searchText}
            onChange={e => setSearchText(e.target.value)}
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
          {(searchText || dateRange) && (
            <Button type="text" icon={<ReloadOutlined />} onClick={handleResetFilters} style={{ color: c.textMuted }}>
              Reset
            </Button>
          )}
          <div style={{ marginLeft: 'auto', color: c.textMuted, fontSize: 13 }}>
            {meta.total > 0 && `${meta.total} record ditemukan`}
          </div>
        </div>

        {/* Data Table */}
        <div style={{ overflowX: 'auto' }}>
          {isLoading ? (
            <div style={{ padding: 24 }}>
              <Skeleton active paragraph={{ rows: 8 }} />
            </div>
          ) : records.length === 0 ? (
            <Empty
              description={
                debouncedSearch || (statusFilter !== 'ALL') || dateRange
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
              scroll={{ x: 900 }}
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
              style={{ fontSize: 14 }}
            />
          )}
        </div>
      </div>

      {/* ── Modal Selesaikan Maintenance ── */}
      <Modal 
        title="Selesaikan Maintenance" 
        open={isCompleteModalOpen} 
        onCancel={() => setIsCompleteModalOpen(false)} 
        footer={null} 
        destroyOnClose
      >
        <Form form={completeForm} layout="vertical" onFinish={handleCompleteSubmit} style={{ marginTop: 12 }}>
          
          <div style={{ marginBottom: 20, padding: '10px 14px', borderRadius: 6, backgroundColor: `${c.success}12`, border: `1px solid ${c.success}30` }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: c.success, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>
              Aset yang Diperbaiki
            </div>
            <div style={{ fontSize: 14, fontWeight: 600, color: c.textPrimary }}>{activeRecord?.asset?.model}</div>
            <div style={{ fontSize: 12, color: c.textMuted, marginTop: 2 }}>{activeRecord?.asset?.assetTag}</div>
          </div>

          <Form.Item
            name="endDate" label="Tanggal Selesai"
            rules={[{ required: true, message: 'Wajib diisi' }, () => ({
              validator(_, value) {
                if (!value || value.isAfter(dayjs('1900-01-01'))) return Promise.resolve();
                return Promise.reject(new Error('Tanggal tidak valid'));
              },
            })]}
          >
            <DatePicker style={{ width: '100%' }} format="YYYY-MM-DD" />
          </Form.Item>
          
          <Form.Item name="cost" label="Total Biaya Perbaikan (Opsional)">
            <InputNumber
              style={{ width: '100%' }} prefix="Rp"
              formatter={v => `${v ?? ''}`.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}
              parser={v => v!.replace(/\$\s?|(\.*)/g, '') as any}
            />
          </Form.Item>
          
          <Form.Item name="notes" label="Catatan / Tindakan yang Dilakukan (Opsional)">
            <Input.TextArea placeholder="Contoh: LCD telah diganti, sistem operasi diinstal ulang." rows={3} />
          </Form.Item>
          
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 24 }}>
            <Button onClick={() => setIsCompleteModalOpen(false)}>Batal</Button>
            <Button
              htmlType="submit" loading={completeMutation.isPending}
              style={{ backgroundColor: c.success, borderColor: c.success, color: '#fff' }}
            >
              Konfirmasi Selesai
            </Button>
          </div>
        </Form>
      </Modal>

      <ReasonModal
        open={isCancelModalOpen}
        title="Batalkan Maintenance"
        description="Record maintenance aktif akan dibatalkan (CANCELLED) dan aset kembali ke status Tersedia (AVAILABLE)."
        asset={activeRecord?.asset}
        confirmText="Batalkan Maintenance"
        placeholder="Contoh: Salah input tiket atau perbaikan dibatalkan"
        danger
        accentColor={c.danger}
        loading={cancelMutation.isPending}
        onCancel={() => setIsCancelModalOpen(false)}
        onConfirm={handleCancelConfirm}
      />

    </div>
  );
}
