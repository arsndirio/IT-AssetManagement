"use client";

import React from 'react';
import { Alert, Button, Card, Col, Row, Result, Skeleton, Spin, Tag } from 'antd';
import {
  LaptopOutlined,
  CheckCircleOutlined,
  ToolOutlined,
  PlusOutlined,
  UserAddOutlined,
  ClockCircleOutlined,
  WarningOutlined,
  ArrowRightOutlined,
  CalendarOutlined,
  HistoryOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';
import { useAuthStore } from '@/stores/auth-store';
import { DashboardAssetStatus, useDashboardStats } from '@/hooks/use-dashboard';
import { useMaintenanceStats } from '@/hooks/use-maintenance';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import styles from './dashboard.module.css';

const DashboardCharts = dynamic(() => import('@/components/DashboardCharts'), {
  ssr: false,
  loading: () => (
    <div style={{ height: 340, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
      <Spin />
    </div>
  ),
});

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 11) return 'Selamat Pagi';
  if (hour >= 11 && hour < 15) return 'Selamat Siang';
  if (hour >= 15 && hour < 18) return 'Selamat Sore';
  return 'Selamat Malam';
}

function formatTodayIndonesian(): string {
  return new Date().toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function getActivityDotColor(type: string): string {
  switch (type) {
    case 'success':
      return '#16a34a';
    case 'warning':
      return '#d97706';
    case 'error':
      return '#dc2626';
    case 'processing':
    default:
      return '#0284c7';
  }
}

export default function DashboardPage() {
  const { user } = useAuthStore();
  const { data, isLoading, isError, error } = useDashboardStats();
  const { data: maintStats } = useMaintenanceStats();
  const pendingReportsCount = maintStats?.pending ?? 0;

  if (isLoading || !data) {
    return (
      <div className={styles.loadingWrap}>
        <Card style={{ borderRadius: 16 }}>
          <Skeleton active paragraph={{ rows: 1 }} />
        </Card>
        <Row gutter={[16, 16]}>
          <Col xs={24} sm={12} lg={6}><Card style={{ borderRadius: 14 }}><Skeleton active paragraph={{ rows: 2 }} /></Card></Col>
          <Col xs={24} sm={12} lg={6}><Card style={{ borderRadius: 14 }}><Skeleton active paragraph={{ rows: 2 }} /></Card></Col>
          <Col xs={24} sm={12} lg={6}><Card style={{ borderRadius: 14 }}><Skeleton active paragraph={{ rows: 2 }} /></Card></Col>
          <Col xs={24} sm={12} lg={6}><Card style={{ borderRadius: 14 }}><Skeleton active paragraph={{ rows: 2 }} /></Card></Col>
        </Row>
        <Row gutter={[16, 16]}>
          <Col xs={24} lg={10}><Card style={{ borderRadius: 16 }}><Skeleton active paragraph={{ rows: 7 }} /></Card></Col>
          <Col xs={24} lg={14}><Card style={{ borderRadius: 16 }}><Skeleton active paragraph={{ rows: 7 }} /></Card></Col>
        </Row>
      </div>
    );
  }

  if (isError) {
    return (
      <Result
        status="500"
        title="Gagal Memuat Data"
        subTitle={(error as any)?.message || 'Terjadi kesalahan saat mengambil statistik dari server.'}
      />
    );
  }

  const {
    statistics,
    assetsByStatus = [],
    assetsByCategory = [],
    warrantySummary = { expiringSoon: 0, expired: 0, active: 0, noWarranty: 0 },
    recentActivities = [],
    expiringWarranties = [],
  } = data;

  // Konsisten dengan STATUS_CONFIG / StatusBadge di halaman /assets
  const statusChartConfig: Record<DashboardAssetStatus, { label: string; color: string }> = {
    AVAILABLE: { label: 'Tersedia', color: '#16a34a' },
    ASSIGNED: { label: 'Dipakai', color: '#0284c7' },
    UNDER_MAINTENANCE: { label: 'Maintenance', color: '#d97706' },
    DAMAGED: { label: 'Rusak', color: '#ea580c' },
    LOST: { label: 'Hilang', color: '#dc2626' },
    RETIRED: { label: 'Pensiun', color: '#64748b' },
  };

  const pieData = assetsByStatus.map((item) => {
    const cfg = statusChartConfig[item.status] ?? { label: item.status, color: '#64748b' };
    return {
      status: item.status,
      name: cfg.label,
      value: item.count,
      color: cfg.color,
      fill: cfg.color,
    };
  });

  const barData = assetsByCategory.map((item) => ({
    name: item.categoryName,
    Total: item.count,
  }));

  const kpiCards = [
    {
      label: 'Total Aset',
      value: statistics.totalAssets,
      foot: 'Seluruh unit aktif',
      href: '/assets',
      icon: <LaptopOutlined />,
      iconBg: '#f1f5f9',
      iconColor: '#0f172a',
      accentColor: '#0f172a',
    },
    {
      label: 'Tersedia',
      value: statistics.availableAssets,
      foot: 'Siap ditugaskan',
      href: '/assets?status=AVAILABLE',
      icon: <CheckCircleOutlined />,
      iconBg: '#ecfdf5',
      iconColor: '#16a34a',
      accentColor: '#16a34a',
    },
    {
      label: 'Sedang Dipakai',
      value: statistics.assignedAssets,
      foot: 'Di tangan karyawan',
      href: '/assets?status=ASSIGNED',
      icon: <UserAddOutlined />,
      iconBg: '#f0f9ff',
      iconColor: '#0284c7',
      accentColor: '#0284c7',
    },
    {
      label: 'Dalam Maintenance',
      value: statistics.maintenanceAssets,
      foot: 'Tiket servis berjalan',
      href: '/maintenance',
      icon: <ToolOutlined />,
      iconBg: '#fffbeb',
      iconColor: '#d97706',
      accentColor: '#d97706',
    },
  ];

  const warrantyBuckets = [
    {
      tab: 'EXPIRING_SOON',
      label: 'Segera Habis',
      count: warrantySummary.expiringSoon,
      bg: '#fffbeb',
      border: '#fde68a',
      labelColor: '#92400e',
      valueColor: '#d97706',
    },
    {
      tab: 'EXPIRED',
      label: 'Kedaluwarsa',
      count: warrantySummary.expired,
      bg: '#fef2f2',
      border: '#fecaca',
      labelColor: '#991b1b',
      valueColor: '#dc2626',
    },
    {
      tab: 'ACTIVE',
      label: 'Aktif',
      count: warrantySummary.active,
      bg: '#f0fdf4',
      border: '#bbf7d0',
      labelColor: '#166534',
      valueColor: '#16a34a',
    },
    {
      tab: 'NO_WARRANTY',
      label: 'Tanpa Garansi',
      count: warrantySummary.noWarranty,
      bg: '#f8fafc',
      border: '#e2e8f0',
      labelColor: '#475569',
      valueColor: '#334155',
    },
  ];

  return (
    <div className={styles.wrapper}>
      {pendingReportsCount > 0 && (
        <Alert
          type="warning"
          showIcon
          message={
            <span>
              <strong>Perhatian:</strong> Ada <strong>{pendingReportsCount}</strong> laporan kerusakan aset dari karyawan yang menunggu tindak lanjut Tim IT.
            </span>
          }
          action={
            <Link href="/maintenance?status=PENDING">
              <Button size="small" type="primary" style={{ backgroundColor: '#d97706', borderColor: '#d97706' }}>
                Tinjau Laporan →
              </Button>
            </Link>
          }
        />
      )}

      {/* ── HERO GREETING BAR ── */}
      <section className={styles.heroCard}>
        <div className={styles.heroContent}>
          <div className={styles.heroMetaRow}>
            <span className={styles.datePill}>
              <CalendarOutlined />
              {formatTodayIndonesian()}
            </span>
          </div>
          <h1 className={styles.heroTitle}>
            {getGreeting()}, {user?.fullName}!
          </h1>
          <p className={styles.heroSubtitle}>
            Ringkasan kondisi inventaris, distribusi status, tiket perbaikan, dan status garansi perusahaan hari ini.
          </p>
        </div>

        <div className={styles.heroActions}>
          <Link href="/assets" className={styles.btnPrimary}>
            <PlusOutlined />
            Kelola &amp; Tambah Aset
          </Link>
        </div>
      </section>

      {/* ── KPI CARDS ── */}
      <section className={styles.kpiGrid} aria-label="Ringkasan KPI aset">
        {kpiCards.map((item) => (
          <Link key={item.label} href={item.href} className={styles.kpiCard}>
            <div className={styles.kpiTop}>
              <span className={styles.kpiLabel}>{item.label}</span>
              <span
                className={styles.kpiIconBox}
                style={{ backgroundColor: item.iconBg, color: item.iconColor }}
              >
                {item.icon}
              </span>
            </div>
            <div className={styles.kpiValue} style={{ color: item.accentColor }}>
              {item.value}
            </div>
            <div className={styles.kpiFoot}>
              <span>{item.foot}</span>
              <ArrowRightOutlined className={styles.kpiArrow} />
            </div>
          </Link>
        ))}
      </section>

      {/* ── CHARTS SECTION ── */}
      <DashboardCharts pieData={pieData} barData={barData} />

      {/* ── BOTTOM PANELS: ACTIVITIES & WARRANTIES ── */}
      <section className={styles.panelGrid}>
        {/* Recent Activities */}
        <div className={styles.panelCard}>
          <div className={styles.panelHeader}>
            <div className={styles.panelTitleWrap}>
              <span className={styles.panelTitleIcon}>
                <HistoryOutlined />
              </span>
              <div>
                <h2 className={styles.panelTitle}>Aktivitas Terbaru</h2>
                <div className={styles.panelSub}>Riwayat perubahan aset terkini</div>
              </div>
            </div>
            <Link href="/assets" className={styles.panelLink}>
              Lihat aset →
            </Link>
          </div>

          {recentActivities.length > 0 ? (
            <div className={styles.activityList}>
              {recentActivities.map((item) => (
                <div key={item.id} className={styles.activityRow}>
                  <span
                    className={styles.activityDot}
                    style={{ backgroundColor: getActivityDotColor(item.type) }}
                  />
                  <div className={styles.activityBody}>
                    <div className={styles.activityTop}>
                      <span className={styles.activityAction}>{item.action}</span>
                      <span className={styles.activityTime}>
                        <ClockCircleOutlined />
                        {new Date(item.time).toLocaleDateString('id-ID', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    </div>
                    <div className={styles.activityDesc}>{item.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className={styles.emptyBox}>
              <div className={styles.emptyTitle}>Belum ada riwayat aktivitas</div>
              <div className={styles.emptyText}>
                Aktivitas serah terima, transfer lokasi, dan perbaikan perangkat akan tampil di sini secara otomatis.
              </div>
            </div>
          )}
        </div>

        {/* Expiring Warranties */}
        <div className={styles.panelCard}>
          <div className={styles.panelHeader}>
            <div className={styles.panelTitleWrap}>
              <span
                className={styles.panelTitleIcon}
                style={{ backgroundColor: '#fffbeb', color: '#d97706' }}
              >
                <WarningOutlined />
              </span>
              <div>
                <h2 className={styles.panelTitle}>Garansi Segera Habis</h2>
                <div className={styles.panelSub}>Pemantauan garansi 30 hari ke depan</div>
              </div>
            </div>
            <Link href="/warranty?tab=EXPIRING_SOON" className={styles.panelLink}>
              Lihat semua →
            </Link>
          </div>

          <div className={styles.warrantySummaryGrid}>
            {warrantyBuckets.map((bucket) => (
              <Link
                key={bucket.tab}
                href={`/warranty?tab=${bucket.tab}`}
                className={styles.warrantyPill}
                style={{ backgroundColor: bucket.bg, borderColor: bucket.border }}
              >
                <span className={styles.warrantyPillLabel} style={{ color: bucket.labelColor }}>
                  {bucket.label}
                </span>
                <span className={styles.warrantyPillValue} style={{ color: bucket.valueColor }}>
                  {bucket.count}
                </span>
              </Link>
            ))}
          </div>

          {expiringWarranties.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {expiringWarranties.map((item) => (
                <Link
                  key={item.id}
                  href={`/assets/${item.id}`}
                  className={styles.warrantyItemRow}
                >
                  <div style={{ minWidth: 0 }}>
                    <div className={styles.warrantyItemName}>{item.name}</div>
                    <div className={styles.warrantyItemEmp}>{item.employee}</div>
                  </div>
                  <Tag color={item.daysLeft <= 15 ? 'red' : item.daysLeft <= 30 ? 'orange' : 'blue'}>
                    {item.daysLeft === 0 ? 'Hari ini' : `${item.daysLeft} hari lagi`}
                  </Tag>
                </Link>
              ))}
            </div>
          ) : (
            <div className={styles.emptyBox}>
              <SafetyCertificateOutlined style={{ fontSize: 22, color: '#94a3b8' }} />
              <div className={styles.emptyTitle}>Tidak ada garansi mendekati batas</div>
              <div className={styles.emptyText}>
                Belum ada perangkat dengan garansi berakhir dalam 30 hari ke depan.
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
