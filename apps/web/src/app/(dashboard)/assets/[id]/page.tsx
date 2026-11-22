"use client";

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeftOutlined,
  DownloadOutlined,
  PictureOutlined,
  PrinterOutlined,
  QrcodeOutlined,
} from '@ant-design/icons';
import {
  Button,
  Card,
  Descriptions,
  Empty,
  Image,
  Result,
  Skeleton,
  Space,
  Spin,
  Table,
  Tabs,
  Tag,
  Timeline,
  message,
} from 'antd';
import AssetQrImage from '@/components/AssetQrImage';
import WarrantyStatusBadge from '@/components/WarrantyStatusBadge';
import { downloadAssetQrPng, useAssetById } from '@/hooks/use-assets';
import {
  ASSET_CONDITION_META,
  ASSET_HISTORY_LABELS,
  ASSET_STATUS_META,
  MAINTENANCE_STATUS_LABELS,
  formatAssetCurrency,
  formatAssetDate,
  formatAssetDateTime,
  formatAssetNotes,
  resolveAssetPhotoUrl,
} from '@/lib/asset-formatters';
import { useAuthStore } from '@/stores/auth-store';

export default function AssetDetailPage() {
  const params = useParams<{ id: string }>();
  const assetId = typeof params?.id === 'string' ? params.id : '';
  const router = useRouter();
  const { user, isAuthenticated, initialized } = useAuthStore();
  const [downloadingQr, setDownloadingQr] = useState(false);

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

  const {
    data: asset,
    isLoading,
    isError,
  } = useAssetById(canAccess && assetId ? assetId : null);

  if (!initialized || !isAuthenticated || roleName === 'EMPLOYEE') {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 320 }}>
        <Spin size="large" />
      </div>
    );
  }

  const handleDownloadQr = async () => {
    if (!asset?.id) return;
    setDownloadingQr(true);
    try {
      await downloadAssetQrPng(asset.id, asset.assetTag);
    } catch (err: any) {
      message.error(err?.response?.data?.error?.message || 'Gagal mengunduh QR Code');
    } finally {
      setDownloadingQr(false);
    }
  };

  if (isLoading) {
    return (
      <Card style={{ borderRadius: 10 }}>
        <Skeleton active paragraph={{ rows: 10 }} />
      </Card>
    );
  }

  if (isError || !asset) {
    return (
      <Card style={{ borderRadius: 10 }}>
        <Result
          status="404"
          title="Aset tidak ditemukan"
          subTitle="Data aset tidak tersedia, sudah dihapus, atau Anda tidak memiliki akses."
          extra={
            <Button type="primary" onClick={() => router.push('/assets')}>
              Kembali ke Daftar Aset
            </Button>
          }
        />
      </Card>
    );
  }

  const statusMeta = ASSET_STATUS_META[asset.status] ?? {
    label: asset.status,
    color: '#6B7280',
    bg: '#F3F4F6',
  };
  const conditionMeta = asset.condition
    ? ASSET_CONDITION_META[asset.condition] ?? {
        label: asset.condition,
        color: '#6B7280',
        bg: '#F3F4F6',
      }
    : null;
  const photoUrl = resolveAssetPhotoUrl(asset.photoUrl);
  const specEntries =
    asset.specifications && typeof asset.specifications === 'object' && !Array.isArray(asset.specifications)
      ? Object.entries(asset.specifications as Record<string, unknown>)
      : [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Action Header (Read-only navigation & QR label export) */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
        }}
      >
        <Button icon={<ArrowLeftOutlined />} onClick={() => router.push('/assets')}>
          Kembali ke Daftar Aset
        </Button>

        <Space wrap>
          <Button
            icon={<DownloadOutlined />}
            loading={downloadingQr}
            onClick={handleDownloadQr}
          >
            Download QR PNG
          </Button>
          <Button
            type="primary"
            icon={<PrinterOutlined />}
            onClick={() => router.push(`/assets/${asset.id}/label`)}
            style={{ backgroundColor: '#009CCF', borderColor: '#009CCF' }}
          >
            Cetak Label
          </Button>
        </Space>
      </div>

      {/* Ringkasan Utama + Foto + QR */}
      <Card style={{ borderRadius: 10, border: '1px solid #E5E7EB' }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 24,
            alignItems: 'flex-start',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, flex: '1 1 480px', alignItems: 'flex-start' }}>
            {photoUrl ? (
              <Image
                src={photoUrl}
                alt={asset.model}
                width={200}
                height={150}
                style={{
                  objectFit: 'cover',
                  borderRadius: 8,
                  border: '1px solid #E5E7EB',
                }}
              />
            ) : (
              <div
                style={{
                  width: 200,
                  height: 150,
                  borderRadius: 8,
                  border: '1px dashed #D1D5DB',
                  backgroundColor: '#F9FAFB',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#9CA3AF',
                  gap: 6,
                }}
              >
                <PictureOutlined style={{ fontSize: 28 }} />
                <span style={{ fontSize: 12 }}>Belum ada foto</span>
              </div>
            )}

            <div style={{ flex: 1, minWidth: 240 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
                <span
                  style={{
                    fontFamily: 'monospace',
                    fontSize: 13,
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: 6,
                    backgroundColor: '#F3F4F6',
                    border: '1px solid #E5E7EB',
                    color: '#111827',
                  }}
                >
                  {asset.assetTag}
                </span>
                <Tag
                  style={{
                    margin: 0,
                    color: statusMeta.color,
                    backgroundColor: statusMeta.bg,
                    borderColor: `${statusMeta.color}40`,
                    fontWeight: 600,
                  }}
                >
                  {statusMeta.label}
                </Tag>
                {conditionMeta && (
                  <Tag
                    style={{
                      margin: 0,
                      color: conditionMeta.color,
                      backgroundColor: conditionMeta.bg,
                      borderColor: `${conditionMeta.color}40`,
                      fontWeight: 600,
                    }}
                  >
                    Kondisi: {conditionMeta.label}
                  </Tag>
                )}
              </div>

              <h2 style={{ margin: '0 0 4px', fontSize: 22, fontWeight: 700, color: '#111827' }}>
                {asset.model}
              </h2>
              <div style={{ fontSize: 13, color: '#6B7280', marginBottom: 14 }}>
                SN: <span style={{ fontFamily: 'monospace', color: '#374151' }}>{asset.serialNumber}</span>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                  gap: 10,
                }}
              >
                <div style={{ padding: '8px 12px', borderRadius: 6, backgroundColor: '#F9FAFB', border: '1px solid #E5E7EB' }}>
                  <div style={{ fontSize: 11, color: '#6B7280' }}>Pemegang Saat Ini</div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: '#111827', marginTop: 2 }}>
                    {asset.assignedTo?.user?.fullName || '— (Tidak ada)'}
                  </div>
                </div>
                <div style={{ padding: '8px 12px', borderRadius: 6, backgroundColor: '#F9FAFB', border: '1px solid #E5E7EB' }}>
                  <div style={{ fontSize: 11, color: '#6B7280' }}>Lokasi Saat Ini</div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: '#111827', marginTop: 2 }}>
                    {asset.location?.name || '—'}
                  </div>
                </div>
                <div style={{ padding: '8px 12px', borderRadius: 6, backgroundColor: '#F9FAFB', border: '1px solid #E5E7EB' }}>
                  <div style={{ fontSize: 11, color: '#6B7280' }}>Akhir Garansi</div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: '#111827', marginTop: 2, marginBottom: 4 }}>
                    {formatAssetDate(asset.warrantyExpiry)}
                  </div>
                  <WarrantyStatusBadge
                    status={asset.warrantyStatus}
                    daysLeft={asset.daysLeft}
                    showDays={Boolean(asset.warrantyExpiry)}
                  />
                </div>
              </div>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 8,
              padding: 12,
              borderRadius: 8,
              backgroundColor: '#F9FAFB',
              border: '1px solid #E5E7EB',
            }}
          >
            <div style={{ fontSize: 11, fontWeight: 600, color: '#4B5563', display: 'flex', alignItems: 'center', gap: 6 }}>
              <QrcodeOutlined /> QR Identitas Aset
            </div>
            <AssetQrImage
              assetId={asset.id}
              assetTag={asset.assetTag}
              size={148}
              enabled={canAccess}
            />
            <span style={{ fontSize: 11, color: '#6B7280' }}>{asset.assetTag}</span>
          </div>
        </div>
      </Card>

      {/* Atribut & Spesifikasi Lengkap */}
      <Card title="Informasi & Spesifikasi Aset" style={{ borderRadius: 10, border: '1px solid #E5E7EB' }}>
        <Descriptions bordered size="small" column={{ xs: 1, sm: 2 }}>
          <Descriptions.Item label="Asset Tag">
            <span style={{ fontFamily: 'monospace', fontWeight: 600 }}>{asset.assetTag}</span>
          </Descriptions.Item>
          <Descriptions.Item label="Serial Number">
            <span style={{ fontFamily: 'monospace' }}>{asset.serialNumber}</span>
          </Descriptions.Item>
          <Descriptions.Item label="Model / Nama">{asset.model}</Descriptions.Item>
          <Descriptions.Item label="Kategori">{asset.category?.name || '—'}</Descriptions.Item>
          <Descriptions.Item label="Merk">{asset.brand?.name || '—'}</Descriptions.Item>
          <Descriptions.Item label="Lokasi">{asset.location?.name || '—'}</Descriptions.Item>
          <Descriptions.Item label="Vendor">{asset.vendor?.name || '—'}</Descriptions.Item>
          <Descriptions.Item label="Pemegang Saat Ini">
            {asset.assignedTo?.user?.fullName
              ? `${asset.assignedTo.user.fullName}${
                  asset.assignedTo.department?.name ? ` (${asset.assignedTo.department.name})` : ''
                }`
              : '—'}
          </Descriptions.Item>
          <Descriptions.Item label="Tanggal Pembelian">{formatAssetDate(asset.purchaseDate)}</Descriptions.Item>
          <Descriptions.Item label="Harga Pembelian">{formatAssetCurrency(asset.purchasePrice)}</Descriptions.Item>
          <Descriptions.Item label="Tanggal Akhir Garansi">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span>{formatAssetDate(asset.warrantyExpiry)}</span>
              <WarrantyStatusBadge
                status={asset.warrantyStatus}
                daysLeft={asset.daysLeft}
                showDays={Boolean(asset.warrantyExpiry)}
              />
            </div>
          </Descriptions.Item>
          <Descriptions.Item label="Terakhir Diperbarui">{formatAssetDateTime(asset.updatedAt)}</Descriptions.Item>
          <Descriptions.Item label="Catatan" span={2}>
            {formatAssetNotes(asset.notes)}
          </Descriptions.Item>
        </Descriptions>

        {specEntries.length > 0 && (
          <div style={{ marginTop: 20 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: '#111827', marginBottom: 10 }}>
              Spesifikasi Teknis
            </div>
            <Descriptions bordered size="small" column={{ xs: 1, sm: 2 }}>
              {specEntries.map(([key, val]) => (
                <Descriptions.Item key={key} label={key}>
                  {val === null || val === undefined || val === '' ? '—' : String(val)}
                </Descriptions.Item>
              ))}
            </Descriptions>
          </div>
        )}
      </Card>

      {/* Riwayat Aktivitas (Timeline, Assignment, Transfer, Maintenance) */}
      <Card style={{ borderRadius: 10, border: '1px solid #E5E7EB' }}>
        <Tabs
          defaultActiveKey="timeline"
          items={[
            {
              key: 'timeline',
              label: `Timeline Riwayat (${asset.histories?.length ?? 0})`,
              children: asset.histories?.length ? (
                <Timeline
                  style={{ marginTop: 12 }}
                  items={asset.histories.map((h: any) => {
                    const meta = ASSET_HISTORY_LABELS[h.action] ?? { label: h.action, color: 'default' };
                    return {
                      key: h.id,
                      children: (
                        <div style={{ paddingBottom: 4 }}>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                            <Tag color={meta.color} style={{ margin: 0 }}>{meta.label}</Tag>
                            <span style={{ fontSize: 12, color: '#6B7280' }}>
                              {formatAssetDateTime(h.createdAt)}
                            </span>
                            <span style={{ fontSize: 12, color: '#374151', fontWeight: 500 }}>
                              oleh {h.changedByName || h.changedBy || 'Sistem'}
                            </span>
                          </div>
                          {h.notes && (
                            <div style={{ marginTop: 4, fontSize: 13, color: '#111827' }}>
                              {formatAssetNotes(h.notes)}
                            </div>
                          )}
                        </div>
                      ),
                    };
                  })}
                />
              ) : (
                <Empty description="Belum ada riwayat perubahan" />
              ),
            },
            {
              key: 'assignments',
              label: `Peminjaman (${asset.assignments?.length ?? 0})`,
              children: asset.assignments?.length ? (
                <Table
                  rowKey="id"
                  size="small"
                  pagination={false}
                  dataSource={asset.assignments}
                  columns={[
                    {
                      title: 'Karyawan',
                      key: 'employee',
                      render: (_: any, r: any) => r.employee?.user?.fullName || '—',
                    },
                    {
                      title: 'Tanggal Pinjam',
                      dataIndex: 'assignedDate',
                      render: (v: string) => formatAssetDateTime(v),
                    },
                    {
                      title: 'Tanggal Kembali',
                      dataIndex: 'returnedDate',
                      render: (v: string | null) =>
                        v ? formatAssetDateTime(v) : <Tag color="blue">Sedang Dipinjam</Tag>,
                    },
                    {
                      title: 'Catatan',
                      dataIndex: 'notes',
                      render: (v: any) => formatAssetNotes(v),
                    },
                  ]}
                />
              ) : (
                <Empty description="Belum ada riwayat peminjaman" />
              ),
            },
            {
              key: 'transfers',
              label: `Transfer / Relokasi (${asset.transfers?.length ?? 0})`,
              children: asset.transfers?.length ? (
                <Table
                  rowKey="id"
                  size="small"
                  pagination={false}
                  dataSource={asset.transfers}
                  columns={[
                    {
                      title: 'Tanggal',
                      dataIndex: 'transferDate',
                      render: (v: string) => formatAssetDateTime(v),
                    },
                    {
                      title: 'Perubahan Pemegang',
                      key: 'custody',
                      render: (_: any, r: any) => {
                        const fromName = r.fromEmployee?.user?.fullName;
                        const toName = r.toEmployee?.user?.fullName;
                        if (!fromName && !toName) return '—';
                        return `${fromName || '—'} → ${toName || '—'}`;
                      },
                    },
                    {
                      title: 'Perubahan Lokasi',
                      key: 'location',
                      render: (_: any, r: any) => {
                        const fromLoc = r.fromLocation?.name;
                        const toLoc = r.toLocation?.name;
                        if (!fromLoc && !toLoc) return '—';
                        return `${fromLoc || '—'} → ${toLoc || '—'}`;
                      },
                    },
                    {
                      title: 'Alasan',
                      dataIndex: 'reason',
                      render: (v: string) => v || '—',
                    },
                    {
                      title: 'Diproses Oleh',
                      key: 'actor',
                      render: (_: any, r: any) => r.transferredByName || r.transferredBy || '—',
                    },
                  ]}
                />
              ) : (
                <Empty description="Belum ada riwayat transfer atau relokasi" />
              ),
            },
            {
              key: 'maintenance',
              label: `Maintenance (${asset.maintenance?.length ?? 0})`,
              children: asset.maintenance?.length ? (
                <Table
                  rowKey="id"
                  size="small"
                  pagination={false}
                  dataSource={asset.maintenance}
                  columns={[
                    {
                      title: 'Tanggal Mulai',
                      dataIndex: 'maintenanceDate',
                      render: (v: string) => formatAssetDate(v),
                    },
                    {
                      title: 'Tanggal Selesai',
                      dataIndex: 'completionDate',
                      render: (v: string | null) => formatAssetDate(v),
                    },
                    {
                      title: 'Status',
                      dataIndex: 'status',
                      render: (v: string) => {
                        const m = MAINTENANCE_STATUS_LABELS[v] ?? { label: v, color: 'default' };
                        return <Tag color={m.color}>{m.label}</Tag>;
                      },
                    },
                    {
                      title: 'Vendor',
                      key: 'vendor',
                      render: (_: any, r: any) => r.vendor?.name || 'Internal IT',
                    },
                    {
                      title: 'Deskripsi',
                      dataIndex: 'description',
                      render: (v: string) => v || '—',
                    },
                    {
                      title: 'Biaya',
                      dataIndex: 'cost',
                      render: (v: any) => formatAssetCurrency(v),
                    },
                  ]}
                />
              ) : (
                <Empty description="Belum ada riwayat maintenance" />
              ),
            },
          ]}
        />
      </Card>
    </div>
  );
}
