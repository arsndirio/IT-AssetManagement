"use client";

import React from 'react';
import { QrcodeOutlined } from '@ant-design/icons';
import { Skeleton } from 'antd';
import { useAssetQrUrl } from '@/hooks/use-assets';

interface AssetQrImageProps {
  assetId?: string | null;
  assetTag?: string | null;
  size?: number;
  enabled?: boolean;
  alt?: string;
}

export default function AssetQrImage({
  assetId,
  assetTag,
  size = 180,
  enabled = true,
  alt,
}: AssetQrImageProps) {
  const { qrUrl, isLoading, error } = useAssetQrUrl(assetId, enabled);

  if (isLoading) {
    return (
      <div
        style={{
          width: size,
          height: size,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          border: '1px solid #E5E7EB',
          borderRadius: 8,
          backgroundColor: '#FFFFFF',
        }}
      >
        <Skeleton.Image active style={{ width: Math.max(size - 24, 64), height: Math.max(size - 24, 64) }} />
      </div>
    );
  }

  if (error || !qrUrl) {
    return (
      <div
        style={{
          width: size,
          height: size,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
          padding: 12,
          textAlign: 'center',
          border: '1px dashed #D1D5DB',
          borderRadius: 8,
          backgroundColor: '#F9FAFB',
          color: '#6B7280',
          fontSize: 12,
        }}
      >
        <QrcodeOutlined style={{ fontSize: 28, color: '#9CA3AF' }} />
        <span>{error || 'QR Code belum tersedia'}</span>
      </div>
    );
  }

  return (
    <div
      style={{
        width: size,
        height: size,
        padding: 8,
        border: '1px solid #E5E7EB',
        borderRadius: 8,
        backgroundColor: '#FFFFFF',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <img
        src={qrUrl}
        alt={alt ?? `QR Code ${assetTag ?? assetId ?? 'Asset'}`}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'contain',
          display: 'block',
        }}
      />
    </div>
  );
}
