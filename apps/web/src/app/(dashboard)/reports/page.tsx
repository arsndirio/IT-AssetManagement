"use client";

import React, { Suspense, useEffect, useState } from 'react';
import {
  Button,
  Card,
  Col,
  DatePicker,
  Input,
  Radio,
  Row,
  Select,
  Space,
  Spin,
  Typography,
  message,
} from 'antd';
import {
  DownloadOutlined,
  FileExcelOutlined,
  FilePdfOutlined,
  FileTextOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { useSearchParams } from 'next/navigation';
import dayjs, { Dayjs } from 'dayjs';
import { api } from '@/lib/api';
import { useCategories, useLocations } from '@/hooks/use-master-data';
import { WARRANTY_STATUS_OPTIONS } from '@/lib/asset-formatters';

const { Text } = Typography;
const { RangePicker } = DatePicker;

type ReportFormat = 'csv' | 'xlsx' | 'pdf';

const STATUS_OPTIONS = [
  { value: 'AVAILABLE', label: 'Tersedia (AVAILABLE)' },
  { value: 'ASSIGNED', label: 'Dipakai (ASSIGNED)' },
  { value: 'UNDER_MAINTENANCE', label: 'Maintenance (UNDER_MAINTENANCE)' },
  { value: 'DAMAGED', label: 'Rusak (DAMAGED)' },
  { value: 'LOST', label: 'Hilang (LOST)' },
  { value: 'RETIRED', label: 'Pensiun (RETIRED)' },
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

function ReportsContent() {
  const searchParams = useSearchParams();
  const { data: categories, isLoading: isLoadingCats } = useCategories();
  const { data: locations, isLoading: isLoadingLocs } = useLocations();

  const [search, setSearch] = useState<string>(searchParams.get('search') || '');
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
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    setSearch(searchParams.get('search') || '');
    setStatus(searchParams.get('status') || undefined);
    setCategoryId(searchParams.get('categoryId') || undefined);
    setLocationId(searchParams.get('locationId') || undefined);
    setWarrantyStatus(searchParams.get('warrantyStatus') || undefined);
  }, [searchParams]);

  const handleReset = () => {
    setSearch('');
    setStatus(undefined);
    setCategoryId(undefined);
    setLocationId(undefined);
    setWarrantyStatus(undefined);
    setPurchaseDateRange(null);
    setFormat('xlsx');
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

  return (
    <div className="space-y-6">
      <Card
        title="Asset Inventory Report"
        extra={
          <Text type="secondary" className="text-xs">
            Export server-side seluruh data terfilter (maks. 10.000 baris)
          </Text>
        }
        className="shadow-sm"
      >
        <div className="space-y-5">
          <Row gutter={[16, 16]}>
            <Col xs={24} md={12} lg={8}>
              <div className="text-xs font-medium text-gray-600 mb-1">
                Kata Kunci (Model / Asset Tag / Serial Number)
              </div>
              <Input
                allowClear
                prefix={<SearchOutlined className="text-gray-400" />}
                placeholder="Cari aset..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </Col>

            <Col xs={24} md={12} lg={8}>
              <div className="text-xs font-medium text-gray-600 mb-1">Status Aset</div>
              <Select
                allowClear
                placeholder="Semua Status"
                style={{ width: '100%' }}
                value={status}
                onChange={(val) => setStatus(val)}
                options={STATUS_OPTIONS}
              />
            </Col>

            <Col xs={24} md={12} lg={8}>
              <div className="text-xs font-medium text-gray-600 mb-1">Kategori</div>
              <Select
                allowClear
                showSearch
                optionFilterProp="label"
                placeholder="Semua Kategori"
                style={{ width: '100%' }}
                loading={isLoadingCats}
                value={categoryId}
                onChange={(val) => setCategoryId(val)}
                options={(categories || []).map((cat: any) => ({
                  value: cat.id,
                  label: cat.name,
                }))}
              />
            </Col>

            <Col xs={24} md={12} lg={8}>
              <div className="text-xs font-medium text-gray-600 mb-1">Lokasi</div>
              <Select
                allowClear
                showSearch
                optionFilterProp="label"
                placeholder="Semua Lokasi"
                style={{ width: '100%' }}
                loading={isLoadingLocs}
                value={locationId}
                onChange={(val) => setLocationId(val)}
                options={(locations || []).map((loc: any) => ({
                  value: loc.id,
                  label: loc.name,
                }))}
              />
            </Col>

            <Col xs={24} md={12} lg={8}>
              <div className="text-xs font-medium text-gray-600 mb-1">
                Rentang Tanggal Beli
              </div>
              <RangePicker
                style={{ width: '100%' }}
                format="DD/MM/YYYY"
                value={purchaseDateRange}
                onChange={(vals) => setPurchaseDateRange(vals)}
              />
            </Col>

            <Col xs={24} md={12} lg={8}>
              <div className="text-xs font-medium text-gray-600 mb-1">Status Garansi</div>
              <Select
                allowClear
                placeholder="Semua Status Garansi"
                style={{ width: '100%' }}
                value={warrantyStatus}
                onChange={(val) => setWarrantyStatus(val)}
                options={WARRANTY_STATUS_OPTIONS}
              />
            </Col>

            <Col xs={24} md={12} lg={8}>
              <div className="text-xs font-medium text-gray-600 mb-1">Format File</div>
              <Radio.Group
                value={format}
                onChange={(e) => setFormat(e.target.value)}
                optionType="button"
                buttonStyle="solid"
              >
                <Radio.Button value="csv">
                  <FileTextOutlined className="mr-1" />
                  CSV
                </Radio.Button>
                <Radio.Button value="xlsx">
                  <FileExcelOutlined className="mr-1" />
                  XLSX
                </Radio.Button>
                <Radio.Button value="pdf">
                  <FilePdfOutlined className="mr-1" />
                  PDF
                </Radio.Button>
              </Radio.Group>
            </Col>
          </Row>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-gray-100">
            <Text type="secondary" className="text-xs">
              Kolom export (14 kolom): Asset Tag, Serial Number, Model, Category, Brand, Status,
              Condition, Location, Holder, Purchase Date, Purchase Price, Warranty Expiry,
              Warranty Status, Vendor.
            </Text>

            <Space>
              <Button icon={<ReloadOutlined />} onClick={handleReset} disabled={exporting}>
                Reset
              </Button>
              <Button
                type="primary"
                icon={<DownloadOutlined />}
                loading={exporting}
                onClick={handleExport}
                style={{ backgroundColor: '#009CCF', borderColor: '#009CCF' }}
              >
                Export {format.toUpperCase()}
              </Button>
            </Space>
          </div>
        </div>
      </Card>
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
