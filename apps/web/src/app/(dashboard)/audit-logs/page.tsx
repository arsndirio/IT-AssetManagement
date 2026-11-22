"use client";

import React, { useEffect, useState } from 'react';
import {
  Table,
  Select,
  DatePicker,
  Button,
  Tag,
  Modal,
  Descriptions,
  Spin,
  Card,
  Pagination,
  Typography,
} from 'antd';
import { EyeOutlined, ReloadOutlined, HistoryOutlined } from '@ant-design/icons';
import { useRouter } from 'next/navigation';
import dayjs, { Dayjs } from 'dayjs';
import { useAuthStore } from '@/stores/auth-store';
import { useUsers } from '@/hooks/use-users';
import { AuditLogItem, useAuditLogs } from '@/hooks/use-audit-logs';

const { RangePicker } = DatePicker;
const { Text } = Typography;

const ACTION_OPTIONS = [
  'CREATE',
  'UPDATE',
  'DELETE',
  'LOGIN',
  'LOGIN_FAILED',
  'LOGOUT',
  'RESET_PASSWORD',
  'DEACTIVATE',
  'UPLOAD_PHOTO',
  'ASSIGN',
  'RETURN',
  'TRANSFER',
  'MARK_DAMAGED',
  'MARK_LOST',
  'RESTORE',
  'RETIRE',
  'MAINTENANCE_START',
  'MAINTENANCE_COMPLETE',
  'MAINTENANCE_CANCEL',
  'EXPORT_REPORT',
];

const RESOURCE_OPTIONS = [
  { value: 'Auth', label: 'Auth' },
  { value: 'User', label: 'User' },
  { value: 'Employee', label: 'Employee' },
  { value: 'Department', label: 'Department' },
  { value: 'Location', label: 'Location' },
  { value: 'AssetCategory', label: 'AssetCategory' },
  { value: 'Brand', label: 'Brand' },
  { value: 'Vendor', label: 'Vendor' },
  { value: 'Asset', label: 'Asset' },
  { value: 'MaintenanceRecord', label: 'MaintenanceRecord' },
  { value: 'Report', label: 'Report' },
];

const ACTION_COLORS: Record<string, string> = {
  CREATE: 'green',
  RESTORE: 'green',
  MAINTENANCE_COMPLETE: 'green',
  UPDATE: 'blue',
  ASSIGN: 'cyan',
  EXPORT_REPORT: 'cyan',
  RETURN: 'geekblue',
  TRANSFER: 'blue',
  UPLOAD_PHOTO: 'blue',
  LOGIN: 'blue',
  LOGOUT: 'default',
  RESET_PASSWORD: 'purple',
  DEACTIVATE: 'orange',
  MARK_DAMAGED: 'orange',
  MAINTENANCE_START: 'orange',
  MAINTENANCE_CANCEL: 'volcano',
  MARK_LOST: 'red',
  RETIRE: 'red',
  DELETE: 'red',
  LOGIN_FAILED: 'red',
};

const formatJsonBlock = (val: Record<string, any> | null | undefined): string => {
  if (val === null || val === undefined) return '— (Tidak ada data)';
  return JSON.stringify(val, null, 2);
};

export default function AuditLogsPage() {
  const router = useRouter();
  const { user, isAuthenticated, initialized } = useAuthStore();

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [actionFilter, setActionFilter] = useState<string | undefined>(undefined);
  const [resourceFilter, setResourceFilter] = useState<string | undefined>(undefined);
  const [userFilter, setUserFilter] = useState<string | undefined>(undefined);
  const [dateRange, setDateRange] = useState<[Dayjs | null, Dayjs | null] | null>(null);
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [selectedLog, setSelectedLog] = useState<AuditLogItem | null>(null);

  const isAdmin = initialized && isAuthenticated && user?.role?.name === 'ADMIN';

  useEffect(() => {
    if (!initialized) return;
    if (!isAuthenticated) {
      router.replace('/login');
    } else if (user?.role?.name !== 'ADMIN') {
      router.replace(
        user?.role?.name === 'EMPLOYEE'
          ? '/employee-portal/my-assets'
          : '/dashboard'
      );
    }
  }, [initialized, isAuthenticated, user, router]);

  const dateFrom = dateRange?.[0] ? dateRange[0].startOf('day').toISOString() : undefined;
  const dateTo = dateRange?.[1] ? dateRange[1].endOf('day').toISOString() : undefined;

  const { data: usersData } = useUsers(isAdmin);
  const { data: auditRes, isLoading, isFetching, refetch } = useAuditLogs(
    {
      page,
      limit,
      action: actionFilter,
      resourceType: resourceFilter,
      userId: userFilter,
      dateFrom,
      dateTo,
      sortBy: 'createdAt',
      sortOrder,
    },
    isAdmin
  );

  if (!initialized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <Spin size="large" />
          <div className="mt-4 text-gray-500">Memeriksa sesi...</div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || user?.role?.name !== 'ADMIN') return null;

  const logs = auditRes?.data ?? [];
  const meta = auditRes?.meta ?? { total: 0, page: 1, limit: 20, totalPages: 0 };

  const userOptions = (usersData || []).map((u: any) => ({
    value: u.id,
    label: `${u.fullName} (${u.email})`,
  }));

  const handleResetFilters = () => {
    setActionFilter(undefined);
    setResourceFilter(undefined);
    setUserFilter(undefined);
    setDateRange(null);
    setSortOrder('desc');
    setPage(1);
  };

  const columns = [
    {
      title: 'Waktu',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 175,
      render: (value: string) => (
        <span className="whitespace-nowrap text-xs text-gray-700 font-mono">
          {dayjs(value).format('DD MMM YYYY HH:mm:ss')}
        </span>
      ),
    },
    {
      title: 'Aktor',
      key: 'actor',
      width: 220,
      render: (_: any, record: AuditLogItem) =>
        record.user ? (
          <div>
            <div className="font-medium text-gray-900 text-sm">{record.user.fullName}</div>
            <div className="text-xs text-gray-500">{record.user.email}</div>
          </div>
        ) : (
          <span className="text-gray-400 italic text-xs">Anonim / Sistem</span>
        ),
    },
    {
      title: 'Aksi',
      dataIndex: 'action',
      key: 'action',
      width: 185,
      render: (action: string) => (
        <Tag color={ACTION_COLORS[action] || 'default'} className="font-semibold">
          {action}
        </Tag>
      ),
    },
    {
      title: 'Resource Type',
      dataIndex: 'resourceType',
      key: 'resourceType',
      width: 150,
      render: (resourceType: string) => <Tag>{resourceType}</Tag>,
    },
    {
      title: 'Resource ID',
      dataIndex: 'resourceId',
      key: 'resourceId',
      width: 220,
      render: (resourceId: string | null) =>
        resourceId ? (
          <Text copyable={{ text: resourceId }} className="text-xs font-mono text-gray-600">
            {resourceId}
          </Text>
        ) : (
          <span className="text-gray-400">-</span>
        ),
    },
    {
      title: 'IP Address',
      dataIndex: 'ipAddress',
      key: 'ipAddress',
      width: 135,
      render: (ip: string | null) => (
        <span className="text-xs font-mono text-gray-600">{ip || '-'}</span>
      ),
    },
    {
      title: 'Detail',
      key: 'detail',
      width: 110,
      fixed: 'right' as const,
      render: (_: any, record: AuditLogItem) => (
        <Button
          size="small"
          icon={<EyeOutlined />}
          onClick={() => setSelectedLog(record)}
        >
          Diff
        </Button>
      ),
    },
  ];

  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          <HistoryOutlined />
          <span>Audit Log Sistem (Read-Only)</span>
        </span>
      }
      extra={
        <span className="text-xs text-gray-500">
          Total: <strong>{meta.total}</strong> entri
        </span>
      }
      className="shadow-sm"
    >
      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <Select
          allowClear
          placeholder="Filter Aksi"
          style={{ width: 200 }}
          value={actionFilter}
          onChange={(val) => {
            setActionFilter(val);
            setPage(1);
          }}
          options={ACTION_OPTIONS.map((a) => ({ value: a, label: a }))}
          showSearch
        />

        <Select
          allowClear
          placeholder="Filter Resource"
          style={{ width: 180 }}
          value={resourceFilter}
          onChange={(val) => {
            setResourceFilter(val);
            setPage(1);
          }}
          options={RESOURCE_OPTIONS}
        />

        <Select
          allowClear
          showSearch
          optionFilterProp="label"
          placeholder="Filter Aktor"
          style={{ width: 250 }}
          value={userFilter}
          onChange={(val) => {
            setUserFilter(val);
            setPage(1);
          }}
          options={userOptions}
        />

        <RangePicker
          value={dateRange}
          onChange={(vals) => {
            setDateRange(vals);
            setPage(1);
          }}
          format="DD/MM/YYYY"
        />

        <Select
          style={{ width: 140 }}
          value={sortOrder}
          onChange={(val: 'asc' | 'desc') => {
            setSortOrder(val);
            setPage(1);
          }}
          options={[
            { value: 'desc', label: 'Terbaru' },
            { value: 'asc', label: 'Terlama' },
          ]}
        />

        <Button onClick={handleResetFilters}>Reset</Button>
        <Button icon={<ReloadOutlined />} onClick={() => refetch()} loading={isFetching}>
          Refresh
        </Button>
      </div>

      <Table
        rowKey="id"
        columns={columns}
        dataSource={logs}
        loading={isLoading || isFetching}
        pagination={false}
        scroll={{ x: 1200 }}
        size="middle"
      />

      <div className="flex justify-end mt-4">
        <Pagination
          current={meta.page}
          pageSize={meta.limit}
          total={meta.total}
          showSizeChanger
          pageSizeOptions={['10', '20', '50', '100']}
          showTotal={(total, range) => `${range[0]}-${range[1]} dari ${total} log`}
          onChange={(nextPage, nextSize) => {
            setPage(nextPage);
            if (nextSize !== limit) setLimit(nextSize);
          }}
        />
      </div>

      {/* Modal Diff Detail (Read-Only) */}
      <Modal
        title="Detail Entri Audit Log"
        open={Boolean(selectedLog)}
        onCancel={() => setSelectedLog(null)}
        footer={
          <Button onClick={() => setSelectedLog(null)}>
            Tutup
          </Button>
        }
        width={820}
        destroyOnClose
      >
        {selectedLog && (
          <div className="space-y-4">
            <Descriptions bordered size="small" column={2}>
              <Descriptions.Item label="Waktu">
                {dayjs(selectedLog.createdAt).format('DD MMM YYYY HH:mm:ss')}
              </Descriptions.Item>
              <Descriptions.Item label="Aksi">
                <Tag color={ACTION_COLORS[selectedLog.action] || 'default'}>
                  {selectedLog.action}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Aktor">
                {selectedLog.user
                  ? `${selectedLog.user.fullName} (${selectedLog.user.email})`
                  : 'Anonim / Sistem'}
              </Descriptions.Item>
              <Descriptions.Item label="User ID">
                <span className="font-mono text-xs">{selectedLog.userId || '-'}</span>
              </Descriptions.Item>
              <Descriptions.Item label="Resource Type">
                {selectedLog.resourceType}
              </Descriptions.Item>
              <Descriptions.Item label="Resource ID">
                <span className="font-mono text-xs">{selectedLog.resourceId || '-'}</span>
              </Descriptions.Item>
              <Descriptions.Item label="IP Address">
                <span className="font-mono text-xs">{selectedLog.ipAddress || '-'}</span>
              </Descriptions.Item>
              <Descriptions.Item label="User Agent">
                <span className="text-xs break-all">{selectedLog.userAgent || '-'}</span>
              </Descriptions.Item>
            </Descriptions>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <div className="text-xs font-semibold text-gray-600 mb-1 uppercase">
                  Old Values
                </div>
                <pre className="bg-red-50 border border-red-200 rounded p-3 text-xs overflow-auto max-h-72 text-gray-800 whitespace-pre-wrap break-words">
                  {formatJsonBlock(selectedLog.oldValues)}
                </pre>
              </div>
              <div>
                <div className="text-xs font-semibold text-gray-600 mb-1 uppercase">
                  New Values
                </div>
                <pre className="bg-green-50 border border-green-200 rounded p-3 text-xs overflow-auto max-h-72 text-gray-800 whitespace-pre-wrap break-words">
                  {formatJsonBlock(selectedLog.newValues)}
                </pre>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </Card>
  );
}
