import React from 'react';
import Link from 'next/link';

export interface BrandLogoProps {
  href?: string;
  subtitle?: string;
  compact?: boolean;
  variant?: 'light' | 'dark';
  onClick?: () => void;
}

export function BrandMarkIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="4" width="18" height="12" rx="2.5" stroke="currentColor" strokeWidth="2" />
      <path d="M8 20h8M12 16v4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <circle cx="12" cy="10" r="2" fill="#38bdf8" />
    </svg>
  );
}

export function BrandLogo({
  href = '/',
  subtitle = 'Internal Operations',
  compact = false,
  variant = 'light',
  onClick,
}: BrandLogoProps) {
  const isDark = variant === 'dark';

  return (
    <Link
      href={href}
      onClick={onClick}
      title="Kembali ke Beranda"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 10,
        textDecoration: 'none',
        color: isDark ? '#ffffff' : '#0f172a',
        minWidth: 0,
      }}
    >
      <span
        style={{
          width: compact ? 32 : 34,
          height: compact ? 32 : 34,
          borderRadius: 9,
          background: isDark ? 'rgba(255, 255, 255, 0.1)' : '#0f172a',
          border: isDark ? '1px solid rgba(255, 255, 255, 0.18)' : '1px solid transparent',
          color: '#ffffff',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: isDark
            ? '0 2px 8px rgba(0, 0, 0, 0.25)'
            : '0 1px 2px rgba(15, 23, 42, 0.08)',
          flexShrink: 0,
        }}
      >
        <BrandMarkIcon size={compact ? 17 : 18} />
      </span>

      {!compact && (
        <span
          style={{
            display: 'flex',
            flexDirection: 'column',
            lineHeight: 1.15,
            minWidth: 0,
          }}
        >
          <span
            style={{
              fontSize: 14.5,
              fontWeight: 700,
              letterSpacing: '-0.02em',
              color: isDark ? '#ffffff' : '#0f172a',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            IT Asset Manager
          </span>
          {subtitle && (
            <span
              style={{
                fontSize: 10.5,
                fontWeight: 600,
                letterSpacing: '0.05em',
                textTransform: 'uppercase',
                color: isDark ? '#94a3b8' : '#64748b',
                marginTop: 1,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {subtitle}
            </span>
          )}
        </span>
      )}
    </Link>
  );
}
