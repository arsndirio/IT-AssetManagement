"use client";

import React from 'react';
import {
  ASSET_WARRANTY_META,
  AssetWarrantyStatus,
  formatWarrantyDaysLeft,
} from '@/lib/asset-formatters';

interface WarrantyStatusBadgeProps {
  status?: string | null;
  daysLeft?: number | null;
  showDays?: boolean;
}

export default function WarrantyStatusBadge({
  status,
  daysLeft,
  showDays = false,
}: WarrantyStatusBadgeProps) {
  const key = (status || 'NO_WARRANTY') as AssetWarrantyStatus;
  const cfg = ASSET_WARRANTY_META[key] ?? ASSET_WARRANTY_META.NO_WARRANTY;
  const daysText = showDays ? formatWarrantyDaysLeft(status, daysLeft) : '';

  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          padding: '2px 8px',
          borderRadius: 4,
          fontSize: 11,
          fontWeight: 600,
          color: cfg.color,
          backgroundColor: cfg.bg,
          border: `1px solid ${cfg.border}`,
          whiteSpace: 'nowrap',
        }}
      >
        {cfg.label}
      </span>
      {daysText && (
        <span style={{ fontSize: 11, color: '#6B7280', whiteSpace: 'nowrap' }}>
          ({daysText})
        </span>
      )}
    </span>
  );
}
