"use client";

import React from 'react';
import { PictureOutlined } from '@ant-design/icons';
import { Image, Skeleton } from 'antd';
import { useAssetPhotoUrl } from '@/hooks/use-assets';

interface AssetPhotoImageProps {
  assetId?: string | null;
  photoUrl?: string | null;
  alt: string;
  width: number;
  height: number;
  preview?: boolean;
  borderRadius?: number;
  placeholderIconSize?: number;
  placeholderLabel?: string;
  enabled?: boolean;
}

export default function AssetPhotoImage({
  assetId,
  photoUrl,
  alt,
  width,
  height,
  preview = true,
  borderRadius = 8,
  placeholderIconSize = 24,
  placeholderLabel,
  enabled = true,
}: AssetPhotoImageProps) {
  const { photoBlobUrl, isLoading, error } = useAssetPhotoUrl(assetId, photoUrl, enabled);

  if (!photoUrl) {
    return (
      <div
        title={placeholderLabel || 'Belum ada foto'}
        style={{
          width,
          height,
          borderRadius,
          border: '1px dashed #D1D5DB',
          backgroundColor: '#F9FAFB',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#9CA3AF',
          gap: 6,
          flexShrink: 0,
        }}
      >
        <PictureOutlined style={{ fontSize: placeholderIconSize }} />
        {placeholderLabel && <span style={{ fontSize: 12 }}>{placeholderLabel}</span>}
      </div>
    );
  }

  if (isLoading) {
    return (
      <div
        style={{
          width,
          height,
          borderRadius,
          border: '1px solid #E5E7EB',
          backgroundColor: '#FFFFFF',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          flexShrink: 0,
        }}
      >
        <Skeleton.Image
          active
          style={{ width: Math.max(width - 4, 28), height: Math.max(height - 4, 28) }}
        />
      </div>
    );
  }

  if (error || !photoBlobUrl) {
    return (
      <div
        title={error || 'Foto tidak tersedia'}
        style={{
          width,
          height,
          borderRadius,
          border: '1px dashed #D1D5DB',
          backgroundColor: '#F9FAFB',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#9CA3AF',
          gap: 6,
          flexShrink: 0,
        }}
      >
        <PictureOutlined style={{ fontSize: placeholderIconSize }} />
        {placeholderLabel && <span style={{ fontSize: 12 }}>Foto gagal dimuat</span>}
      </div>
    );
  }

  return (
    <Image
      src={photoBlobUrl}
      alt={alt}
      width={width}
      height={height}
      preview={preview}
      style={{
        objectFit: 'cover',
        borderRadius,
        border: '1px solid #E5E7EB',
        display: 'block',
      }}
    />
  );
}
