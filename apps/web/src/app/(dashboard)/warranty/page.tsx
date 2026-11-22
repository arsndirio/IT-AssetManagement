"use client";

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ExportOutlined,
  EyeOutlined,
  MailOutlined,
  PhoneOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { Button, Card, Empty, Input, Pagination, Select, Spin, Table, Tooltip } from 'antd';
import WarrantyStatusBadge from '@/components/WarrantyStatusBadge';
import { useAssets } from '@/hooks/use-assets';
import { useDashboardStats } from '@/hooks/use-dashboard';
import { useCategories } from '@/hooks/use-master-data';
import {
  ASSET_WARRANTY_META,
  AssetWarrantyStatus,
  formatAssetDate,
  parseVendorContact,
} from '@/lib/asset-formatters';
import { useAuthStore } from '@/stores/auth-store';

const { Option } = Select;

const VALID_TABS: AssetWarrantyStatus[] = [
  'EXPIRING_SOON',
  'EXPIRED',
  'ACTIVE',
  'NO_WARRANTY',
];

const TAB_DESCRIPTIONS: Record<AssetWarrantyStatus, string> = {
  EXPIRING_SOON: 'Aset dengan masa garansi berakhir hari ini hingga 30 hari ke depan (diurutkan paling cepat habis).',
  EXPIRED:       'Aset dengan masa garansi yang sudah melewati tanggal hari ini.',
  ACTIVE:        'Aset dengan masa garansi aktif lebih dari 30 hari ke depan (diurutkan paling cepat habis).',
  NO_WARRANTY:   'Aset yang belum memiliki tanggal akhir garansi.',
};

const isValidTab = (val?: string | null): val is AssetWarrantyStatus =>
  Boolean(val && VALID_TABS.includes(val as AssetWarrantyStatus));

function WarrantyMonitoringView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get('tab');
  const initialTab: AssetWarrantyStatus = isValidTab(tabParam) ? tabParam : 'EXPIRING_SOON';

  const [activeTab, setActiveTab] = useState<AssetWarrantyStatus>(initialTab);
  const [searchText, setSearchText] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string | undefined>(undefined);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  useEffect(() => {
    if (isValidTab(tabParam) && tabParam !== activeTab) {
      setActiveTab(tabParam);
      setPage(1);
    }
  }, [tabParam, activeTab]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchText);
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchText]);

  const { data: statsData } = useDashboardStats();
  const { data: categories, isLoading: isLoadingCats } = useCategories();
  const { data: assetsData, isLoading } = useAssets({
    page,
    limit,
    search: debouncedSearch || undefined,
    categoryId: categoryFilter,
    warrantyStatus: activeTab,
    sortBy: 'warrantyExpiry',
    sortOrder: 'asc',
  });

  const assets = assetsData?.data ?? [];
  const meta = assetsData?.meta ?? { total: 0, page: 1, limit: 10 };
  const summary = statsData?.warrantySummary;

  const tabCounts: Record<AssetWarrantyStatus, number | undefined> = {
    EXPIRING_SOON: summary?.expiringSoon,
    EXPIRED:       summary?.expired,
    ACTIVE:        summary?.active,
    NO_WARRANTY:   summary?.noWarranty,
  };

  const handleTabChange = (nextTab: AssetWarrantyStatus) => {
    setActiveTab(nextTab);
    setPage(1);
    router.replace(`/warranty?tab=${nextTab}`);
  };

  const handleResetFilters = () => {
    setSearchText('');
    setDebouncedSearch('');
    setCategoryFilter(undefined);
    setPage(1);
  };

  const columns = useMemo(
    () => [
      {
        title: 'Asset Tag',
        dataIndex: 'assetTag',
        key: 'assetTag',
        width: 140,
        render: (tag: string, record: any) => (
          <Link
            href={`/assets/${record.id}`}
            style={{
              fontFamily: 'monospace',
              fontWeight: 600,
              color: '#009CCF',
              textDecoration: 'none',
            }}
          >
            {tag}
          </Link>
        ),
      },
      {
        title: 'Perangkat',
        key: 'model',
        width: 230,
        render: (_: any, record: any) => (
          <div>
            <Link
              href={`/assets/${record.id}`}
              style={{ fontWeight: 600, color: '#111827', textDecoration: 'none' }}
            >
              {record.model}
            </Link>
            <div style={{ fontSize: 12, color: '#6B7280', fontFamily: 'monospace', marginTop: 2 }}>
              SN: {record.serialNumber}
            </div>
          </div>
        ),
      },
      {
        title: 'Kategori',
        key: 'category',
        width: 130,
        render: (_: any, record: any) => (
          <span style={{ color: '#4B5563', fontSize: 13 }}>{record.category?.name ?? '—'}</span>
        ),
      },
      {
        title: 'Berakhir Garansi',
        dataIndex: 'warrantyExpiry',
        key: 'warrantyExpiry',
        width: 140,
        render: (val: string | null) => (
          <span style={{ fontSize: 13, fontWeight: 500, color: '#111827' }}>
            {formatAssetDate(val)}
          </span>
        ),
      },
      {
        title: 'Status Garansi',
        key: 'warrantyStatus',
        width: 215,
        render: (_: any, record: any) => (
          <WarrantyStatusBadge
            status={record.warrantyStatus}
            daysLeft={record.daysLeft}
            showDays
          />
        ),
      },
      {
        title: 'Pemegang / Lokasi',
        key: 'holderLocation',
        width: 185,
        render: (_: any, record: any) => (
          <div style={{ fontSize: 13 }}>
            <div style={{ color: '#111827', fontWeight: 500 }}>
              {record.status === 'ASSIGNED' && record.assignedTo?.user?.fullName
                ? record.assignedTo.user.fullName
                : 'Gudang / Tersedia'}
            </div>
            <div style={{ fontSize: 12, color: '#6B7280' }}>
              {record.location?.name ?? '—'}
            </div>
          </div>
        ),
      },
      {
        title: 'Vendor & Kontak Klaim',
        key: 'vendorContact',
        width: 250,
        render: (_: any, record: any) => {
          if (!record.vendor?.name) {
            return <span style={{ color: '#9CA3AF', fontSize: 12 }}>Vendor belum ditetapkan</span>;
          }
          const contact = parseVendorContact(record.vendor.contactInfo);
          return (
            <div style={{ fontSize: 12, lineHeight: 1.5 }}>
              <div style={{ fontWeight: 600, color: '#111827', fontSize: 13 }}>
                {record.vendor.name}
              </div>
              {contact.phone && (
                <div style={{ color: '#4B5563', display: 'flex', alignItems: 'center', gap: 5 }}>
                  <PhoneOutlined style={{ fontSize: 11, color: '#6B7280' }} />
                  <span>{contact.phone}</span>
                </div>
              )}
              {contact.email && (
                <div style={{ color: '#4B5563', display: 'flex', alignItems: 'center', gap: 5 }}>
                  <MailOutlined style={{ fontSize: 11, color: '#6B7280' }} />
                  <span>{contact.email}</span>
                </div>
              )}
              {!contact.phone && !contact.email && contact.legacyText && (
                <div style={{ color: '#4B5563' }}>{contact.legacyText}</div>
              )}
              {!contact.phone && !contact.email && !contact.legacyText && (
                <div style={{ color: '#9CA3AF' }}>Kontak vendor belum diisi</div>
              )}
            </div>
          );
        },
      },
      {
        title: 'Aksi',
        key: 'action',
        width: 100,
        fixed: 'right' as const,
        render: (_: any, record: any) => (
          <Tooltip title="Buka halaman detail aset">
            <Link href={`/assets/${record.id}`}>
              <Button size="small" icon={<EyeOutlined />}>
                Detail
              </Button>
            </Link>
          </Tooltip>
        ),
      },
    ],
    []
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Page Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div>
          <h2
            style={{
              margin: 0,
              fontSize: 20,
              fontWeight: 700,
              color: '#111827',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <SafetyCertificateOutlined style={{ color: '#009CCF' }} />
            Monitoring Garansi Aset
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: '#6B7280' }}>
            {TAB_DESCRIPTIONS[activeTab]}
          </p>
        </div>

        <Button
          icon={<ExportOutlined />}
          onClick={() => router.push(`/reports?warrantyStatus=${activeTab}`)}
        >
          Export Status Ini
        </Button>
      </div>

      {/* Card Tabs + Table */}
      <Card styles={{ body: { padding: 0 } }} style={{ borderRadius: 10, border: '1px solid #E5E7EB', overflow: 'hidden' }}>
        {/* 4 Status Tabs */}
        <div style={{ borderBottom: '1px solid #E5E7EB', display: 'flex', overflowX: 'auto' }}>
          {VALID_TABS.map((key) => {
            const metaInfo = ASSET_WARRANTY_META[key];
            const isActive = activeTab === key;
            const countVal = tabCounts[key];
            const titleLabel =
              key === 'EXPIRING_SOON'
                ? 'Expiring Soon'
                : key === 'EXPIRED'
                ? 'Expired'
                : key === 'ACTIVE'
                ? 'Active'
                : 'No Warranty';

            return (
              <button
                key={key}
                type="button"
                onClick={() => handleTabChange(key)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '13px 20px',
                  border: 'none',
                  borderBottom: isActive ? `2px solid ${metaInfo.color}` : '2px solid transparent',
                  backgroundColor: 'transparent',
                  cursor: 'pointer',
                  fontSize: 13,
                  fontWeight: isActive ? 600 : 500,
                  color: isActive ? '#111827' : '#6B7280',
                  whiteSpace: 'nowrap',
                }}
              >
                <span>{titleLabel}</span>
                {countVal !== undefined && (
                  <span
                    style={{
                      padding: '1px 8px',
                      borderRadius: 999,
                      fontSize: 11,
                      fontWeight: 700,
                      color: metaInfo.color,
                      backgroundColor: metaInfo.bg,
                      border: `1px solid ${metaInfo.border}`,
                    }}
                  >
                    {countVal}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Filter Toolbar */}
        <div
          style={{
            padding: '14px 20px',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 12,
            borderBottom: '1px solid #E5E7EB',
          }}
        >
          <Input
            placeholder="Cari model, asset tag, serial number..."
            prefix={<SearchOutlined style={{ color: '#9CA3AF' }} />}
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            allowClear
            style={{ width: 280 }}
          />
          <Select
            placeholder="Filter Kategori"
            allowClear
            loading={isLoadingCats}
            value={categoryFilter}
            onChange={(val) => {
              setCategoryFilter(val);
              setPage(1);
            }}
            style={{ width: 190 }}
          >
            {categories?.map((cat: any) => (
              <Option key={cat.id} value={cat.id}>
                {cat.name}
              </Option>
            ))}
          </Select>
          {(searchText || categoryFilter) && (
            <Button type="text" icon={<ReloadOutlined />} onClick={handleResetFilters}>
              Reset
            </Button>
          )}
          <div style={{ marginLeft: 'auto', fontSize: 13, color: '#6B7280' }}>
            {meta.total} aset ditemukan
          </div>
        </div>

        {/* Data Table */}
        <Table
          rowKey="id"
          columns={columns}
          dataSource={assets}
          loading={isLoading}
          pagination={false}
          scroll={{ x: 1250 }}
          size="middle"
          locale={{
            emptyText: (
              <Empty
                description="Tidak ada aset pada kategori garansi ini"
                image={Empty.PRESENTED_IMAGE_SIMPLE}
              />
            ),
          }}
        />

        {/* Pagination */}
        {meta.total > 0 && (
          <div
            style={{
              padding: '14px 20px',
              display: 'flex',
              justifyContent: 'flex-end',
              borderTop: '1px solid #E5E7EB',
            }}
          >
            <Pagination
              current={page}
              pageSize={limit}
              total={meta.total}
              showSizeChanger
              pageSizeOptions={['10', '20', '50']}
              onChange={(nextPage, nextSize) => {
                setPage(nextPage);
                setLimit(nextSize);
              }}
            />
          </div>
        )}
      </Card>
    </div>
  );
}

function WarrantyPageGuard() {
  const router = useRouter();
  const { user, isAuthenticated, initialized } = useAuthStore();
  const roleName = user?.role?.name;
  const canAccess = Boolean(
    initialized &&
      isAuthenticated &&
      (roleName === 'ADMIN' || roleName === 'IT_STAFF')
  );

  useEffect(() => {
    if (!initialized) return;
    if (!isAuthenticated) {
      router.replace('/login');
      return;
    }
    if (roleName === 'EMPLOYEE') {
      router.replace('/employee-portal/my-assets');
    }
  }, [initialized, isAuthenticated, roleName, router]);

  if (!canAccess) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 320 }}>
        <Spin size="large" />
      </div>
    );
  }

  return <WarrantyMonitoringView />;
}

export default function WarrantyPage() {
  return (
    <Suspense
      fallback={
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 320 }}>
          <Spin size="large" />
        </div>
      }
    >
      <WarrantyPageGuard />
    </Suspense>
  );
}
