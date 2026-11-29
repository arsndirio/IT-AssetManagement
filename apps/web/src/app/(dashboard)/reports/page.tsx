"use client";

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  DatePicker,
  Input,
  Modal,
  Radio,
  Row,
  Segmented,
  Select,
  Space,
  Spin,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  DownloadOutlined,
  EyeOutlined,
  FileExcelOutlined,
  FilePdfOutlined,
  FileTextOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import dayjs, { Dayjs } from 'dayjs';
import { api } from '@/lib/api';
import { useCategories, useLocations } from '@/hooks/use-master-data';
import {
  ASSET_CONDITION_META,
  ASSET_STATUS_META,
  ASSET_WARRANTY_META,
  AssetWarrantyStatus,
  WARRANTY_STATUS_OPTIONS,
  formatAssetCurrency,
} from '@/lib/asset-formatters';

const { Text } = Typography;
const { RangePicker } = DatePicker;

type ReportFormat = 'csv' | 'xlsx' | 'pdf';

interface ReportPreviewRow {
  assetTag: string;
  serialNumber: string;
  model: string;
  category: string;
  brand: string;
  status: string;
  condition: string;
  location: string;
  holder: string;
  purchaseDate: string;
  purchasePrice: number | null;
  warrantyExpiry: string;
  warrantyStatus: string;
  vendor: string;
}

interface ReportPreviewColumn {
  key: keyof ReportPreviewRow;
  header: string;
}

interface ReportPreviewResponse {
  rows: ReportPreviewRow[];
  columns: ReportPreviewColumn[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    maxExportRows: number;
    exceedsMaxExport: boolean;
    totalPurchaseValue: number;
  };
}

const STATUS_OPTIONS = [
  { value: 'AVAILABLE', label: 'Tersedia (AVAILABLE)' },
  { value: 'ASSIGNED', label: 'Dipakai (ASSIGNED)' },
  { value: 'UNDER_MAINTENANCE', label: 'Maintenance (UNDER_MAINTENANCE)' },
  { value: 'DAMAGED', label: 'Rusak (DAMAGED)' },
  { value: 'LOST', label: 'Hilang (LOST)' },
  { value: 'RETIRED', label: 'Pensiun (RETIRED)' },
];

const DEFAULT_COLUMNS: ReportPreviewColumn[] = [
  { key: 'assetTag', header: 'Asset Tag' },
  { key: 'serialNumber', header: 'Serial Number' },
  { key: 'model', header: 'Model' },
  { key: 'category', header: 'Category' },
  { key: 'brand', header: 'Brand' },
  { key: 'status', header: 'Status' },
  { key: 'condition', header: 'Condition' },
  { key: 'location', header: 'Location' },
  { key: 'holder', header: 'Holder' },
  { key: 'purchaseDate', header: 'Purchase Date' },
  { key: 'purchasePrice', header: 'Purchase Price' },
  { key: 'warrantyExpiry', header: 'Warranty Expiry' },
  { key: 'warrantyStatus', header: 'Warranty Status' },
  { key: 'vendor', header: 'Vendor' },
];

const parseFilenameFromHeader = (disposition?: string): string | null => {
  if (!disposition) return null;
  const match = disposition.match(/filename\*?=(?:UTF-8'')?["']?([^"';]+)["']?/i);
  return match?.[1] ? decodeURIComponent(match[1]) : null;
};

const extractBlobErrorMessage = async (err: any): Promise<string> => {
  const responseData = err?.response?.data;
  if (typeof Blob !== 'undefined' && responseData instanceof Blob) {
    try {
      const text = await responseData.text();
      const parsed = JSON.parse(text);
      return parsed?.error?.message || parsed?.message || 'Gagal mengekspor laporan';
    } catch {
      return 'Gagal mengekspor laporan';
    }
  }
  return (
    responseData?.error?.message ||
    responseData?.message ||
    err?.message ||
    'Gagal mengekspor laporan'
  );
};

const escapeCsvCell = (value: string | number | null | undefined): string => {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

const buildCsvPreviewText = (
  columns: ReportPreviewColumn[],
  rows: ReportPreviewRow[]
): string => {
  const headerLine = columns.map((col) => escapeCsvCell(col.header)).join(',');
  const bodyLines = rows.map((row) =>
    columns.map((col) => escapeCsvCell(row[col.key])).join(',')
  );
  return [headerLine, ...bodyLines].join('\n');
};

function ReportsContent() {
  const searchParams = useSearchParams();
  const { data: categories, isLoading: isLoadingCats } = useCategories();
  const { data: locations, isLoading: isLoadingLocs } = useLocations();

  const [search, setSearch] = useState<string>(searchParams.get('search') || '');
  const [debouncedSearch, setDebouncedSearch] = useState<string>(
    searchParams.get('search') || ''
  );
  const [status, setStatus] = useState<string | undefined>(
    searchParams.get('status') || undefined
  );
  const [categoryId, setCategoryId] = useState<string | undefined>(
    searchParams.get('categoryId') || undefined
  );
  const [locationId, setLocationId] = useState<string | undefined>(
    searchParams.get('locationId') || undefined
  );
  const [warrantyStatus, setWarrantyStatus] = useState<string | undefined>(
    searchParams.get('warrantyStatus') || undefined
  );
  const [purchaseDateRange, setPurchaseDateRange] = useState<
    [Dayjs | null, Dayjs | null] | null
  >(null);
  const [format, setFormat] = useState<ReportFormat>('xlsx');
  const [previewPage, setPreviewPage] = useState(1);
  const [previewLimit, setPreviewLimit] = useState(20);
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const [csvViewMode, setCsvViewMode] = useState<'table' | 'raw'>('table');
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    const initialSearch = searchParams.get('search') || '';
    setSearch(initialSearch);
    setDebouncedSearch(initialSearch);
    setStatus(searchParams.get('status') || undefined);
    setCategoryId(searchParams.get('categoryId') || undefined);
    setLocationId(searchParams.get('locationId') || undefined);
    setWarrantyStatus(searchParams.get('warrantyStatus') || undefined);
    setPreviewPage(1);
  }, [searchParams]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPreviewPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const filterParams = useMemo(() => {
    const params: Record<string, string> = {};
    if (debouncedSearch) params.search = debouncedSearch;
    if (status) params.status = status;
    if (categoryId) params.categoryId = categoryId;
    if (locationId) params.locationId = locationId;
    if (warrantyStatus) params.warrantyStatus = warrantyStatus;
    if (purchaseDateRange?.[0]) {
      params.purchaseDateFrom = purchaseDateRange[0].startOf('day').toISOString();
    }
    if (purchaseDateRange?.[1]) {
      params.purchaseDateTo = purchaseDateRange[1].endOf('day').toISOString();
    }
    return params;
  }, [
    debouncedSearch,
    status,
    categoryId,
    locationId,
    warrantyStatus,
    purchaseDateRange,
  ]);

  const {
    data: previewData,
    isLoading: isLoadingPreview,
    isFetching: isFetchingPreview,
    isError: isPreviewError,
    error: previewError,
  } = useQuery<ReportPreviewResponse>({
    queryKey: ['report-preview', filterParams, previewPage, previewLimit],
    queryFn: async () => {
      const res = await api.get('/reports/assets/preview', {
        params: {
          ...filterParams,
          page: previewPage,
          limit: previewLimit,
        },
      });
      return res.data.data;
    },
    placeholderData: keepPreviousData,
  });

  const previewRows = useMemo(() => previewData?.rows ?? [], [previewData?.rows]);
  const previewColumns = useMemo(
    () => previewData?.columns ?? DEFAULT_COLUMNS,
    [previewData?.columns]
  );
  const previewMeta = previewData?.meta;
  const totalRows = previewMeta?.total ?? 0;
  const exceedsMaxExport = previewMeta?.exceedsMaxExport ?? false;

  const activeFilterChips = useMemo(() => {
    const chips: string[] = [];
    if (debouncedSearch) chips.push(`Kata kunci: "${debouncedSearch}"`);
    if (status) {
      chips.push(`Status: ${ASSET_STATUS_META[status]?.label || status}`);
    }
    if (categoryId) {
      const catName = (categories || []).find((c: any) => c.id === categoryId)?.name;
      chips.push(`Kategori: ${catName || categoryId}`);
    }
    if (locationId) {
      const locName = (locations || []).find((l: any) => l.id === locationId)?.name;
      chips.push(`Lokasi: ${locName || locationId}`);
    }
    if (warrantyStatus) {
      chips.push(
        `Garansi: ${
          ASSET_WARRANTY_META[warrantyStatus as AssetWarrantyStatus]?.label ||
          warrantyStatus
        }`
      );
    }
    if (purchaseDateRange?.[0] || purchaseDateRange?.[1]) {
      const fromStr = purchaseDateRange?.[0]?.format('DD/MM/YYYY') || '...';
      const toStr = purchaseDateRange?.[1]?.format('DD/MM/YYYY') || '...';
      chips.push(`Tgl Beli: ${fromStr} – ${toStr}`);
    }
    return chips;
  }, [
    debouncedSearch,
    status,
    categoryId,
    locationId,
    warrantyStatus,
    purchaseDateRange,
    categories,
    locations,
  ]);

  const csvPreviewText = useMemo(
    () => buildCsvPreviewText(previewColumns, previewRows),
    [previewColumns, previewRows]
  );

  const tableColumns = useMemo<ColumnsType<ReportPreviewRow>>(
    () => [
      {
        title: 'Asset Tag',
        dataIndex: 'assetTag',
        key: 'assetTag',
        width: 132,
        fixed: 'left',
        render: (val: string) => (
          <span className="font-mono text-xs font-semibold text-slate-700">{val}</span>
        ),
      },
      {
        title: 'Serial Number',
        dataIndex: 'serialNumber',
        key: 'serialNumber',
        width: 145,
        render: (val: string) => <span className="font-mono text-xs">{val || '—'}</span>,
      },
      {
        title: 'Model',
        dataIndex: 'model',
        key: 'model',
        width: 190,
        render: (val: string) => <span className="font-medium text-slate-900">{val}</span>,
      },
      {
        title: 'Category',
        dataIndex: 'category',
        key: 'category',
        width: 120,
        render: (val: string) => val || '—',
      },
      {
        title: 'Brand',
        dataIndex: 'brand',
        key: 'brand',
        width: 110,
        render: (val: string) => val || '—',
      },
      {
        title: 'Status',
        dataIndex: 'status',
        key: 'status',
        width: 125,
        render: (val: string) => {
          const meta = ASSET_STATUS_META[val];
          return meta ? (
            <Tag
              style={{
                color: meta.color,
                backgroundColor: meta.bg,
                borderColor: 'transparent',
                fontWeight: 600,
              }}
            >
              {meta.label}
            </Tag>
          ) : (
            val
          );
        },
      },
      {
        title: 'Condition',
        dataIndex: 'condition',
        key: 'condition',
        width: 110,
        render: (val: string) => ASSET_CONDITION_META[val]?.label || val || '—',
      },
      {
        title: 'Location',
        dataIndex: 'location',
        key: 'location',
        width: 150,
        render: (val: string) => val || '—',
      },
      {
        title: 'Holder',
        dataIndex: 'holder',
        key: 'holder',
        width: 150,
        render: (val: string) => val || '—',
      },
      {
        title: 'Purchase Date',
        dataIndex: 'purchaseDate',
        key: 'purchaseDate',
        width: 120,
        render: (val: string) => val || '—',
      },
      {
        title: 'Purchase Price',
        dataIndex: 'purchasePrice',
        key: 'purchasePrice',
        width: 140,
        align: 'right',
        render: (val: number | null) =>
          val !== null && val !== undefined ? formatAssetCurrency(val) : '—',
      },
      {
        title: 'Warranty Expiry',
        dataIndex: 'warrantyExpiry',
        key: 'warrantyExpiry',
        width: 125,
        render: (val: string) => val || '—',
      },
      {
        title: 'Warranty Status',
        dataIndex: 'warrantyStatus',
        key: 'warrantyStatus',
        width: 135,
        render: (val: string) => {
          const meta = ASSET_WARRANTY_META[val as AssetWarrantyStatus];
          return meta ? (
            <Tag
              style={{
                color: meta.color,
                backgroundColor: meta.bg,
                borderColor: meta.border,
                fontWeight: 600,
              }}
            >
              {meta.label}
            </Tag>
          ) : (
            val || '—'
          );
        },
      },
      {
        title: 'Vendor',
        dataIndex: 'vendor',
        key: 'vendor',
        width: 145,
        render: (val: string) => val || '—',
      },
    ],
    []
  );

  const handleReset = () => {
    setSearch('');
    setDebouncedSearch('');
    setStatus(undefined);
    setCategoryId(undefined);
    setLocationId(undefined);
    setWarrantyStatus(undefined);
    setPurchaseDateRange(null);
    setFormat('xlsx');
    setPreviewPage(1);
  };

  const handleOpenPreview = () => {
    setCsvViewMode('table');
    setPreviewModalOpen(true);
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const params: Record<string, string> = { format };
      if (search.trim()) params.search = search.trim();
      if (status) params.status = status;
      if (categoryId) params.categoryId = categoryId;
      if (locationId) params.locationId = locationId;
      if (warrantyStatus) params.warrantyStatus = warrantyStatus;
      if (purchaseDateRange?.[0]) {
        params.purchaseDateFrom = purchaseDateRange[0].startOf('day').toISOString();
      }
      if (purchaseDateRange?.[1]) {
        params.purchaseDateTo = purchaseDateRange[1].endOf('day').toISOString();
      }

      const res = await api.get('/reports/assets', {
        params,
        responseType: 'blob',
      });

      const headerRowCount = res.headers?.['x-row-count'];
      const rowCount =
        headerRowCount !== undefined ? Number(headerRowCount) : undefined;
      const filename =
        parseFilenameFromHeader(res.headers?.['content-disposition']) ||
        `asset-inventory-${dayjs().format('YYYY-MM-DD_HHmmss')}.${format}`;

      const blobUrl = window.URL.createObjectURL(res.data);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(blobUrl);

      setPreviewModalOpen(false);

      if (rowCount !== undefined && !Number.isNaN(rowCount)) {
        message.success(
          `Laporan ${format.toUpperCase()} berhasil diunduh (${rowCount} baris data).`
        );
      } else {
        message.success(`Laporan ${format.toUpperCase()} berhasil diunduh.`);
      }
    } catch (err: any) {
      const msg = await extractBlobErrorMessage(err);
      message.error(msg);
    } finally {
      setExporting(false);
    }
  };

  const canExport = !isLoadingPreview && !isPreviewError && totalRows > 0 && !exceedsMaxExport;
  const estimatedFilename = `asset-inventory-${dayjs().format('YYYY-MM-DD')}.${format}`;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <Card
        title="Asset Inventory Report"
        extra={
          <Text type="secondary" style={{ fontSize: 12 }}>
            Export server-side seluruh data terfilter (maks. 10.000 baris)
          </Text>
        }
        style={{ borderRadius: 12, border: '1px solid #e2e8f0' }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <Row gutter={[16, 16]}>
            <Col xs={24} md={12} lg={8}>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: '#475569', marginBottom: 6 }}>
                Kata Kunci (Model / Asset Tag / Serial Number)
              </div>
              <Input
                allowClear
                prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
                placeholder="Cari aset..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </Col>

            <Col xs={24} md={12} lg={8}>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: '#475569', marginBottom: 6 }}>
                Status Aset
              </div>
              <Select
                allowClear
                placeholder="Semua Status"
                style={{ width: '100%' }}
                value={status}
                onChange={(val) => {
                  setStatus(val);
                  setPreviewPage(1);
                }}
                options={STATUS_OPTIONS}
              />
            </Col>

            <Col xs={24} md={12} lg={8}>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: '#475569', marginBottom: 6 }}>
                Kategori
              </div>
              <Select
                allowClear
                showSearch
                optionFilterProp="label"
                placeholder="Semua Kategori"
                style={{ width: '100%' }}
                loading={isLoadingCats}
                value={categoryId}
                onChange={(val) => {
                  setCategoryId(val);
                  setPreviewPage(1);
                }}
                options={(categories || []).map((cat: any) => ({
                  value: cat.id,
                  label: cat.name,
                }))}
              />
            </Col>

            <Col xs={24} md={12} lg={8}>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: '#475569', marginBottom: 6 }}>
                Lokasi
              </div>
              <Select
                allowClear
                showSearch
                optionFilterProp="label"
                placeholder="Semua Lokasi"
                style={{ width: '100%' }}
                loading={isLoadingLocs}
                value={locationId}
                onChange={(val) => {
                  setLocationId(val);
                  setPreviewPage(1);
                }}
                options={(locations || []).map((loc: any) => ({
                  value: loc.id,
                  label: loc.name,
                }))}
              />
            </Col>

            <Col xs={24} md={12} lg={8}>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: '#475569', marginBottom: 6 }}>
                Rentang Tanggal Beli
              </div>
              <RangePicker
                style={{ width: '100%' }}
                format="DD/MM/YYYY"
                value={purchaseDateRange}
                onChange={(vals) => {
                  setPurchaseDateRange(vals);
                  setPreviewPage(1);
                }}
              />
            </Col>

            <Col xs={24} md={12} lg={8}>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: '#475569', marginBottom: 6 }}>
                Status Garansi
              </div>
              <Select
                allowClear
                placeholder="Semua Status Garansi"
                style={{ width: '100%' }}
                value={warrantyStatus}
                onChange={(val) => {
                  setWarrantyStatus(val);
                  setPreviewPage(1);
                }}
                options={WARRANTY_STATUS_OPTIONS}
              />
            </Col>

            <Col xs={24}>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: '#475569', marginBottom: 8 }}>
                Format File
              </div>
              <Radio.Group
                value={format}
                onChange={(e) => setFormat(e.target.value)}
                optionType="button"
                buttonStyle="solid"
              >
                <Radio.Button value="csv">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <FileTextOutlined />
                    <span>CSV</span>
                  </span>
                </Radio.Button>
                <Radio.Button value="xlsx">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <FileExcelOutlined />
                    <span>XLSX</span>
                  </span>
                </Radio.Button>
                <Radio.Button value="pdf">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <FilePdfOutlined />
                    <span>PDF</span>
                  </span>
                </Radio.Button>
              </Radio.Group>
            </Col>
          </Row>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 16,
              paddingTop: 16,
              borderTop: '1px solid #f1f5f9',
            }}
          >
            <div style={{ flex: '1 1 360px', fontSize: 12.5, color: '#64748b', lineHeight: 1.55 }}>
              <strong style={{ color: '#475569' }}>Cakupan export (14 kolom):</strong> Asset Tag, Serial
              Number, Model, Category, Brand, Status, Condition, Location, Holder, Purchase Date,
              Purchase Price, Warranty Expiry, Warranty Status, Vendor.
            </div>

            <Space size={10} style={{ flexShrink: 0 }}>
              <Button icon={<ReloadOutlined />} onClick={handleReset} disabled={exporting}>
                Reset
              </Button>
              <Button
                type="primary"
                icon={<EyeOutlined />}
                disabled={!canExport}
                onClick={handleOpenPreview}
                style={{ backgroundColor: '#0284c7', borderColor: '#0284c7' }}
              >
                Pratinjau &amp; Unduh {format.toUpperCase()}
              </Button>
            </Space>
          </div>
        </div>
      </Card>

      {/* ── LIVE DATA PREVIEW TABLE ── */}
      <Card
        title="Pratinjau Data Ekspor"
        extra={
          <Space size={12} wrap>
            <Text type="secondary" style={{ fontSize: 12.5 }}>
              Total:{' '}
              <strong style={{ color: '#0f172a' }}>
                {totalRows.toLocaleString('id-ID')} aset
              </strong>
            </Text>
            <Text type="secondary" style={{ fontSize: 12.5 }}>
              Nilai Perolehan:{' '}
              <strong style={{ color: '#0f172a' }}>
                {formatAssetCurrency(previewMeta?.totalPurchaseValue ?? 0)}
              </strong>
            </Text>
            <Tag color="blue" style={{ margin: 0, fontWeight: 600 }}>
              {format.toUpperCase()}
            </Tag>
          </Space>
        }
        style={{ borderRadius: 12, border: '1px solid #e2e8f0' }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {isPreviewError && (
            <Alert
              type="error"
              showIcon
              message="Gagal memuat pratinjau laporan"
              description={
                (previewError as any)?.response?.data?.error?.message ||
                'Silakan periksa koneksi atau muat ulang halaman.'
              }
            />
          )}

          {exceedsMaxExport && (
            <Alert
              type="warning"
              showIcon
              message={`Jumlah data (${totalRows.toLocaleString('id-ID')}) melebihi batas maksimum 10.000 baris`}
              description="Silakan persempit filter sebelum melakukan ekspor CSV, XLSX, atau PDF."
            />
          )}

          {!isLoadingPreview && !isPreviewError && totalRows === 0 && (
            <Alert
              type="info"
              showIcon
              message="Tidak ada aset yang cocok dengan filter saat ini"
              description="Ubah atau reset filter untuk melihat data yang akan diekspor."
            />
          )}

          <Table<ReportPreviewRow>
            size="small"
            rowKey="assetTag"
            columns={tableColumns}
            dataSource={previewRows}
            loading={isLoadingPreview || isFetchingPreview}
            scroll={{ x: 1680 }}
            pagination={{
              current: previewPage,
              pageSize: previewLimit,
              total: totalRows,
              showSizeChanger: true,
              pageSizeOptions: ['10', '20', '50', '100'],
              showTotal: (total, range) =>
                total > 0 ? `${range[0]}–${range[1]} dari ${total} aset` : '0 aset',
              onChange: (page, pageSize) => {
                setPreviewPage(page);
                setPreviewLimit(pageSize);
              },
            }}
          />
        </div>
      </Card>

      {/* ── FORMAT-SPECIFIC EXPORT PREVIEW MODAL ── */}
      <Modal
        open={previewModalOpen}
        onCancel={() => !exporting && setPreviewModalOpen(false)}
        width={1080}
        centered
        title={
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              paddingRight: 28,
            }}
          >
            <div>
              <div style={{ fontSize: 16, fontWeight: 700, color: '#0f172a' }}>
                Pratinjau Ekspor Laporan ({format.toUpperCase()})
              </div>
              <div style={{ fontSize: 12, fontWeight: 400, color: '#64748b' }}>
                Periksa tata letak dan isi data sebelum mengunduh file.
              </div>
            </div>

            <Segmented
              value={format}
              onChange={(val) => setFormat(val as ReportFormat)}
              options={[
                { label: 'CSV', value: 'csv', icon: <FileTextOutlined /> },
                { label: 'XLSX', value: 'xlsx', icon: <FileExcelOutlined /> },
                { label: 'PDF', value: 'pdf', icon: <FilePdfOutlined /> },
              ]}
            />
          </div>
        }
        footer={[
          <Button
            key="cancel"
            onClick={() => setPreviewModalOpen(false)}
            disabled={exporting}
          >
            Batal
          </Button>,
          <Button
            key="download"
            type="primary"
            icon={<DownloadOutlined />}
            loading={exporting}
            disabled={!canExport}
            onClick={handleExport}
            style={{ backgroundColor: '#0284c7', borderColor: '#0284c7' }}
          >
            Unduh {format.toUpperCase()} ({totalRows.toLocaleString('id-ID')} baris)
          </Button>,
        ]}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Summary Bar */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              padding: '10px 14px',
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: 8,
              fontSize: 12.5,
              color: '#475569',
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
              <span>
                File:{' '}
                <strong style={{ color: '#0f172a', fontFamily: 'monospace' }}>
                  {estimatedFilename}
                </strong>
              </span>
              <span>
                Total diekspor:{' '}
                <strong style={{ color: '#0f172a' }}>
                  {totalRows.toLocaleString('id-ID')} baris
                </strong>
                {totalRows > previewRows.length && (
                  <span style={{ color: '#64748b' }}>
                    {' '}
                    (pratinjau menampilkan {previewRows.length} baris di halaman {previewPage})
                  </span>
                )}
              </span>
              <span>
                Nilai Perolehan:{' '}
                <strong style={{ color: '#0f172a' }}>
                  {formatAssetCurrency(previewMeta?.totalPurchaseValue ?? 0)}
                </strong>
              </span>
            </div>

            {activeFilterChips.length > 0 && (
              <div style={{ fontSize: 12, color: '#64748b' }}>
                Filter: <strong style={{ color: '#334155' }}>{activeFilterChips.join(' · ')}</strong>
              </div>
            )}
          </div>

          {/* CSV View Switcher */}
          {format === 'csv' && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text type="secondary" style={{ fontSize: 12 }}>
                Pratinjau output CSV UTF-8 dengan pemisah koma (RFC-4180)
              </Text>
              <Segmented
                size="small"
                value={csvViewMode}
                onChange={(val) => setCsvViewMode(val as 'table' | 'raw')}
                options={[
                  { label: 'Tabel', value: 'table' },
                  { label: 'Teks CSV Mentah', value: 'raw' },
                ]}
              />
            </div>
          )}

          {/* Format-Specific Preview Body */}
          {format === 'csv' && csvViewMode === 'raw' ? (
            <pre
              style={{
                margin: 0,
                padding: 14,
                maxHeight: 420,
                overflow: 'auto',
                background: '#0f172a',
                color: '#e2e8f0',
                borderRadius: 8,
                fontSize: 11.5,
                lineHeight: 1.55,
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              }}
            >
              {csvPreviewText}
            </pre>
          ) : format === 'pdf' ? (
            <div
              style={{
                background: '#f1f5f9',
                border: '1px solid #e2e8f0',
                borderRadius: 8,
                padding: 16,
                maxHeight: 450,
                overflow: 'auto',
              }}
            >
              <div
                style={{
                  background: '#ffffff',
                  border: '1px solid #cbd5e1',
                  borderRadius: 4,
                  padding: '16px 18px',
                  boxShadow: '0 2px 8px rgba(15, 23, 42, 0.06)',
                  minWidth: 940,
                }}
              >
                <div style={{ marginBottom: 10 }}>
                  <div style={{ fontSize: 15, fontWeight: 700, color: '#111827' }}>
                    Asset Inventory Report
                  </div>
                  <div style={{ fontSize: 11, color: '#4b5563', marginTop: 2 }}>
                    Generated: {dayjs().format('YYYY-MM-DD HH:mm')} | Total Rows:{' '}
                    {totalRows.toLocaleString('id-ID')} | Filters:{' '}
                    {activeFilterChips.length > 0 ? activeFilterChips.join(', ') : 'None'}
                  </div>
                </div>

                <table
                  style={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    fontSize: 10.5,
                  }}
                >
                  <thead>
                    <tr style={{ backgroundColor: '#009ccf', color: '#ffffff' }}>
                      {previewColumns.map((col) => (
                        <th
                          key={col.key}
                          style={{
                            padding: '6px 5px',
                            textAlign: col.key === 'purchasePrice' ? 'right' : 'left',
                            fontWeight: 700,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {col.header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {previewRows.map((row, idx) => (
                      <tr
                        key={row.assetTag}
                        style={{
                          backgroundColor: idx % 2 === 1 ? '#f9fafb' : '#ffffff',
                          borderBottom: '1px solid #e5e7eb',
                        }}
                      >
                        {previewColumns.map((col) => {
                          const raw = row[col.key];
                          const display =
                            col.key === 'purchasePrice'
                              ? raw !== null && raw !== undefined
                                ? new Intl.NumberFormat('id-ID').format(Number(raw))
                                : ''
                              : String(raw ?? '');
                          return (
                            <td
                              key={col.key}
                              style={{
                                padding: '5px',
                                color: '#111827',
                                textAlign: col.key === 'purchasePrice' ? 'right' : 'left',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {display}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div
              style={{
                border: '1px solid #e2e8f0',
                borderRadius: 8,
                maxHeight: 440,
                overflow: 'auto',
              }}
            >
              <table
                style={{
                  width: '100%',
                  borderCollapse: 'collapse',
                  fontSize: 12,
                  minWidth: 1180,
                }}
              >
                <thead style={{ position: 'sticky', top: 0, zIndex: 1 }}>
                  <tr
                    style={{
                      backgroundColor: format === 'xlsx' ? '#009ccf' : '#f8fafc',
                      color: format === 'xlsx' ? '#ffffff' : '#0f172a',
                      borderBottom: '1px solid #cbd5e1',
                    }}
                  >
                    {previewColumns.map((col) => (
                      <th
                        key={col.key}
                        style={{
                          padding: '8px 10px',
                          textAlign: col.key === 'purchasePrice' ? 'right' : 'left',
                          fontWeight: 700,
                          whiteSpace: 'nowrap',
                          borderRight:
                            format === 'xlsx' ? '1px solid rgba(255,255,255,0.2)' : '1px solid #e2e8f0',
                        }}
                      >
                        {col.header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {previewRows.map((row, idx) => (
                    <tr
                      key={row.assetTag}
                      style={{
                        backgroundColor: idx % 2 === 1 ? '#f8fafc' : '#ffffff',
                        borderBottom: '1px solid #e2e8f0',
                      }}
                    >
                      {previewColumns.map((col) => {
                        const raw = row[col.key];
                        const display =
                          col.key === 'purchasePrice'
                            ? raw !== null && raw !== undefined
                              ? new Intl.NumberFormat('id-ID').format(Number(raw))
                              : ''
                            : String(raw ?? '');
                        return (
                          <td
                            key={col.key}
                            style={{
                              padding: '7px 10px',
                              color: '#1e293b',
                              textAlign: col.key === 'purchasePrice' ? 'right' : 'left',
                              whiteSpace: 'nowrap',
                              borderRight: '1px solid #f1f5f9',
                            }}
                          >
                            {display}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}

export default function ReportsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center items-center py-16">
          <Spin size="large" />
        </div>
      }
    >
      <ReportsContent />
    </Suspense>
  );
}
