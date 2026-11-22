"use client";

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeftOutlined, DownloadOutlined, PrinterOutlined } from '@ant-design/icons';
import { Button, Result, Skeleton, Space, Spin, message } from 'antd';
import AssetQrImage from '@/components/AssetQrImage';
import { downloadAssetQrPng, useAssetById } from '@/hooks/use-assets';
import { useAuthStore } from '@/stores/auth-store';

export default function AssetLabelPage() {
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
      <div style={{ maxWidth: 540, margin: '0 auto', padding: 24, background: '#fff', borderRadius: 10 }}>
        <Skeleton active paragraph={{ rows: 5 }} />
      </div>
    );
  }

  if (isError || !asset) {
    return (
      <div style={{ maxWidth: 540, margin: '0 auto', background: '#fff', borderRadius: 10, padding: 24 }}>
        <Result
          status="404"
          title="Label aset tidak ditemukan"
          subTitle="Aset tidak tersedia atau sudah dihapus."
          extra={
            <Button type="primary" onClick={() => router.push('/assets')}>
              Kembali ke Daftar Aset
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 24 }}>
      {/* Action Toolbar — disembunyikan saat print */}
      <div
        className="no-print"
        style={{
          width: '100%',
          maxWidth: 540,
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 10,
        }}
      >
        <Space wrap>
          <Button icon={<ArrowLeftOutlined />} onClick={() => router.push(`/assets/${asset.id}`)}>
            Kembali ke Detail
          </Button>
          <Button onClick={() => router.push('/assets')}>
            Daftar Aset
          </Button>
        </Space>

        <Space wrap>
          <Button
            icon={<DownloadOutlined />}
            loading={downloadingQr}
            onClick={handleDownloadQr}
          >
            Download PNG
          </Button>
          <Button
            type="primary"
            icon={<PrinterOutlined />}
            onClick={() => window.print()}
            style={{ backgroundColor: '#009CCF', borderColor: '#009CCF' }}
          >
            Cetak Label
          </Button>
        </Space>
      </div>

      {/* Kartu Label Minimal untuk Print */}
      <div
        className="asset-label-card"
        style={{
          width: '100%',
          maxWidth: 540,
          backgroundColor: '#FFFFFF',
          border: '2px solid #111827',
          borderRadius: 10,
          padding: 20,
          boxShadow: '0 4px 16px rgba(17, 24, 39, 0.08)',
        }}
      >
        {/* Brand Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingBottom: 12,
            marginBottom: 16,
            borderBottom: '1px solid #E5E7EB',
          }}
        >
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#111827', letterSpacing: '0.02em' }}>
              IT Asset Management
            </div>
            <div style={{ fontSize: 11, color: '#6B7280' }}>Enterprise Inventory Label</div>
          </div>
          <span
            style={{
              fontSize: 10,
              fontWeight: 700,
              letterSpacing: '0.08em',
              padding: '3px 8px',
              borderRadius: 4,
              backgroundColor: '#111827',
              color: '#FFFFFF',
            }}
          >
            PROPERTY TAG
          </span>
        </div>

        {/* QR + Informasi Utama */}
        <div style={{ display: 'flex', gap: 20, alignItems: 'center', flexWrap: 'wrap' }}>
          <AssetQrImage
            assetId={asset.id}
            assetTag={asset.assetTag}
            size={180}
            enabled={canAccess}
          />

          <div style={{ flex: 1, minWidth: 220, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div>
              <div style={{ fontSize: 11, fontWeight: 600, color: '#6B7280', textTransform: 'uppercase' }}>
                Asset Tag
              </div>
              <div
                style={{
                  fontFamily: 'monospace',
                  fontSize: 24,
                  fontWeight: 800,
                  color: '#111827',
                  lineHeight: 1.2,
                  marginTop: 2,
                }}
              >
                {asset.assetTag}
              </div>
            </div>

            <div>
              <div style={{ fontSize: 11, fontWeight: 600, color: '#6B7280', textTransform: 'uppercase' }}>
                Model
              </div>
              <div style={{ fontSize: 16, fontWeight: 700, color: '#111827', marginTop: 2 }}>
                {asset.model}
              </div>
            </div>

            <div>
              <div style={{ fontSize: 11, fontWeight: 600, color: '#6B7280', textTransform: 'uppercase' }}>
                Serial Number
              </div>
              <div style={{ fontFamily: 'monospace', fontSize: 13, fontWeight: 600, color: '#374151', marginTop: 2 }}>
                {asset.serialNumber}
              </div>
            </div>

            <div style={{ fontSize: 12, color: '#4B5563', paddingTop: 4 }}>
              {[asset.brand?.name, asset.category?.name, asset.location?.name]
                .filter(Boolean)
                .join(' · ')}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
