"use client";

import React, { useEffect, useState } from 'react';
import { Avatar, Badge, Button, Drawer, Dropdown, Popover, Spin, Tooltip } from 'antd';
import type { MenuProps } from 'antd';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { BrandLogo } from '@/components/BrandLogo';
import {
  DashboardOutlined,
  LaptopOutlined,
  UserOutlined,
  ToolOutlined,
  FileTextOutlined,
  LogoutOutlined,
  TeamOutlined,
  EnvironmentOutlined,
  TagsOutlined,
  TrademarkOutlined,
  ShopOutlined,
  MenuOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  FileProtectOutlined,
  CloseOutlined,
  HistoryOutlined,
  HomeOutlined,
  DownOutlined,
  BellOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { useRouter, usePathname } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/stores/auth-store';
import { useMaintenanceRecords, useMaintenanceStats } from '@/hooks/use-maintenance';
import { logoutApi } from '@/lib/api';
import Link from 'next/link';
import dayjs from 'dayjs';
import styles from './dashboard-shell.module.css';

interface PageMeta {
  group: string;
  title: string;
  parentHref?: string;
  parentLabel?: string;
}

function resolvePageMeta(pathname: string): PageMeta {
  if (pathname === '/dashboard') return { group: 'Utama', title: 'Dashboard' };
  if (pathname === '/assets') return { group: 'Utama', title: 'Assets' };
  if (pathname.startsWith('/assets/') && pathname.endsWith('/label')) {
    return { group: 'Utama', title: 'Cetak Label Aset', parentHref: '/assets', parentLabel: 'Assets' };
  }
  if (pathname.startsWith('/assets/')) {
    return { group: 'Utama', title: 'Detail Aset', parentHref: '/assets', parentLabel: 'Assets' };
  }
  if (pathname.startsWith('/warranty')) return { group: 'Utama', title: 'Monitoring Garansi' };
  if (pathname.startsWith('/employees')) return { group: 'Utama', title: 'Employees' };
  if (pathname.startsWith('/departments')) return { group: 'Master Data', title: 'Departments' };
  if (pathname.startsWith('/locations')) return { group: 'Master Data', title: 'Locations' };
  if (pathname.startsWith('/categories')) return { group: 'Master Data', title: 'Categories' };
  if (pathname.startsWith('/brands')) return { group: 'Master Data', title: 'Brands' };
  if (pathname.startsWith('/vendors')) return { group: 'Master Data', title: 'Vendors' };
  if (pathname.startsWith('/maintenance')) return { group: 'Operasional', title: 'Maintenance' };
  if (pathname.startsWith('/reports')) return { group: 'Operasional', title: 'Reports' };
  if (pathname.startsWith('/audit-logs')) return { group: 'Sistem', title: 'Audit Logs' };
  if (pathname.startsWith('/users')) return { group: 'Sistem', title: 'Users' };

  const fallback = pathname.slice(1);
  return {
    group: 'Sistem',
    title: fallback ? fallback.charAt(0).toUpperCase() + fallback.slice(1) : 'Dashboard',
  };
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { user, isAuthenticated, initialized } = useAuthStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(true);

  const canPollMaintenance = Boolean(
    initialized && isAuthenticated && user?.role?.name && user.role.name !== 'EMPLOYEE'
  );
  const { data: maintStats } = useMaintenanceStats({ enabled: canPollMaintenance });
  const pendingCount = maintStats?.pending ?? 0;
  const { data: pendingReportsData } = useMaintenanceRecords(
    { status: 'PENDING', limit: 5, page: 1 },
    { enabled: canPollMaintenance && pendingCount > 0 }
  );
  const pendingReports = pendingReportsData?.data ?? [];

  useEffect(() => {
    const checkWidth = () => setIsDesktop(window.innerWidth >= 1024);
    checkWidth();
    window.addEventListener('resize', checkWidth);
    return () => window.removeEventListener('resize', checkWidth);
  }, []);

  useEffect(() => {
    if (!initialized) return;
    if (!isAuthenticated) {
      router.replace('/login');
    } else if (user?.role?.name === 'EMPLOYEE') {
      router.replace('/employee-portal/my-assets');
    }
  }, [initialized, isAuthenticated, user, router]);

  if (!initialized) {
    return (
      <div className={styles.loadingWrapper}>
        <div style={{ textAlign: 'center' }}>
          <Spin size="large" />
          <div style={{ marginTop: 16, color: '#64748b', fontWeight: 500, fontSize: 14 }}>
            Memuat sistem...
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || user?.role?.name === 'EMPLOYEE') return null;

  const handleLogout = async () => {
    await logoutApi();
    queryClient.clear();
    router.replace('/login');
  };

  const isAdmin = user?.role?.name === 'ADMIN';
  const roleLabel = isAdmin ? 'Administrator' : 'IT Staff';
  const brandSubtitle = isAdmin ? 'Admin Console' : 'IT Operations';
  const pageMeta = resolvePageMeta(pathname);

  const userMenuItems: MenuProps['items'] = [
    {
      key: 'identity',
      disabled: true,
      label: (
        <div style={{ padding: '4px 2px', cursor: 'default' }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: '#0f172a' }}>{user?.fullName}</div>
          <div style={{ fontSize: 11.5, color: '#64748b', marginBottom: 6 }}>{user?.email}</div>
          <span className={`${styles.roleBadge} ${isAdmin ? styles.roleAdmin : styles.roleStaff}`}>
            {roleLabel}
          </span>
        </div>
      ),
    },
    { type: 'divider' },
    {
      key: 'landing',
      icon: <HomeOutlined />,
      label: 'Halaman Beranda',
      onClick: () => router.push('/'),
    },
    { type: 'divider' },
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: 'Keluar',
      danger: true,
      onClick: handleLogout,
    },
  ];

  const menuGroups = [
    {
      label: 'UTAMA',
      items: [
        { key: '/dashboard', icon: <DashboardOutlined />, label: 'Dashboard' },
        { key: '/assets', icon: <LaptopOutlined />, label: 'Assets' },
        { key: '/maintenance', icon: <ToolOutlined />, label: 'Maintenance' },
        { key: '/warranty', icon: <FileProtectOutlined />, label: 'Warranty' },
        { key: '/employees', icon: <TeamOutlined />, label: 'Employees' },
      ],
    },
    {
      label: 'MASTER DATA',
      items: [
        { key: '/departments', icon: <TeamOutlined />, label: 'Departments' },
        { key: '/locations', icon: <EnvironmentOutlined />, label: 'Locations' },
        { key: '/categories', icon: <TagsOutlined />, label: 'Categories' },
        { key: '/brands', icon: <TrademarkOutlined />, label: 'Brands' },
        { key: '/vendors', icon: <ShopOutlined />, label: 'Vendors' },
      ],
    },
    {
      label: isAdmin ? 'LAPORAN & SISTEM' : 'LAPORAN',
      items: [
        { key: '/reports', icon: <FileTextOutlined />, label: 'Reports' },
        ...(isAdmin
          ? [
              { key: '/audit-logs', icon: <HistoryOutlined />, label: 'Audit Logs' },
              { key: '/users', icon: <UserOutlined />, label: 'Users (Admin / IT)' },
            ]
          : []),
      ],
    },
  ];

  const renderSidebarContent = (showCloseButton = false, isCollapsed = false) => (
    <div className={styles.sidebarInner}>
      <div className={styles.sidebarBrand}>
        <BrandLogo
          href="/"
          subtitle={brandSubtitle}
          compact={isCollapsed}
          onClick={() => setMobileMenuOpen(false)}
        />
        {showCloseButton && (
          <Button
            type="text"
            size="small"
            icon={<CloseOutlined />}
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Tutup menu"
            style={{ color: '#64748b' }}
          />
        )}
      </div>

      <nav className={styles.sidebarNav} aria-label="Menu navigasi">
        {menuGroups.map((group) => (
          <div key={group.label} className={styles.navGroup}>
            <div className={styles.navGroupLabel}>{group.label}</div>
            {group.items.map((item) => {
              const isActive =
                pathname === item.key || (item.key !== '/' && pathname.startsWith(`${item.key}/`));
              const badgeCount = item.key === '/maintenance' && pendingCount > 0 ? pendingCount : 0;
              const linkEl = (
                <Link
                  key={item.key}
                  href={item.key}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`${styles.navLink} ${isActive ? styles.navLinkActive : ''}`}
                >
                  <span className={styles.navIcon}>{item.icon}</span>
                  {!isCollapsed && <span>{item.label}</span>}
                  {!isCollapsed && badgeCount > 0 && (
                    <span className={styles.navBadge}>{badgeCount}</span>
                  )}
                </Link>
              );

              return isCollapsed ? (
                <Tooltip
                  key={item.key}
                  title={badgeCount > 0 ? `${item.label} (${badgeCount} laporan masuk)` : item.label}
                  placement="right"
                >
                  {linkEl}
                </Tooltip>
              ) : (
                linkEl
              );
            })}
          </div>
        ))}
      </nav>

      <div className={styles.sidebarFooter}>
        <div className={styles.sidebarUserCard}>
          <Tooltip
            title={isCollapsed ? `${user?.fullName} (${roleLabel})` : undefined}
            placement="right"
          >
            <Avatar
              size={32}
              style={{
                backgroundColor: isAdmin ? '#0f172a' : '#0284c7',
                fontWeight: 700,
                fontSize: 13,
                flexShrink: 0,
              }}
            >
              {user?.fullName?.charAt(0).toUpperCase() || 'U'}
            </Avatar>
          </Tooltip>
          {!isCollapsed && (
            <>
              <div className={styles.sidebarUserInfo}>
                <div className={styles.sidebarUserName}>{user?.fullName}</div>
                <div className={styles.sidebarUserEmail}>{user?.email || roleLabel}</div>
              </div>
              <Button
                type="text"
                size="small"
                icon={<LogoutOutlined />}
                onClick={handleLogout}
                title="Keluar"
                aria-label="Keluar"
                style={{ color: '#64748b', flexShrink: 0 }}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className={`${styles.shell} dashboard-shell`}>
      {isDesktop && (
        <aside
          className={`${styles.sidebar} ${sidebarCollapsed ? styles.sidebarCollapsed : ''} dashboard-no-print`}
        >
          {renderSidebarContent(false, sidebarCollapsed)}
        </aside>
      )}

      {!isDesktop && (
        <Drawer
          placement="left"
          closable={false}
          onClose={() => setMobileMenuOpen(false)}
          open={mobileMenuOpen}
          width={276}
          styles={{ body: { padding: 0 } }}
        >
          {renderSidebarContent(true, false)}
        </Drawer>
      )}

      <div
        className={`${
          isDesktop
            ? `${styles.mainArea} ${sidebarCollapsed ? styles.mainAreaCollapsed : ''}`
            : styles.mainAreaMobile
        } dashboard-main-area`}
      >
        <header className={`${styles.header} dashboard-no-print`}>
          <div className={styles.headerLeft}>
            {isDesktop ? (
              <button
                type="button"
                className={styles.collapseBtn}
                onClick={() => setSidebarCollapsed((prev) => !prev)}
                aria-label={sidebarCollapsed ? 'Buka sidebar' : 'Tutup sidebar'}
                title={sidebarCollapsed ? 'Buka sidebar' : 'Tutup sidebar'}
              >
                {sidebarCollapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
              </button>
            ) : (
              <>
                <Button
                  type="text"
                  icon={<MenuOutlined />}
                  onClick={() => setMobileMenuOpen(true)}
                  aria-label="Buka menu navigasi"
                  style={{ color: '#334155' }}
                />
                <BrandLogo href="/" compact />
                <span className={styles.mobileDivider} />
              </>
            )}

            <div className={styles.breadcrumbWrap}>
              <div className={styles.breadcrumbPath}>
                <span>{pageMeta.group}</span>
                {pageMeta.parentHref && pageMeta.parentLabel && (
                  <>
                    <span>/</span>
                    <Link href={pageMeta.parentHref} className={styles.breadcrumbLink}>
                      {pageMeta.parentLabel}
                    </Link>
                  </>
                )}
              </div>
              <h1 className={styles.pageTitle}>{pageMeta.title}</h1>
            </div>
          </div>

          <div className={styles.headerRight}>
            <Popover
              open={notifOpen}
              onOpenChange={setNotifOpen}
              trigger="click"
              placement="bottomRight"
              content={
                <div style={{ width: 320 }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      paddingBottom: 10,
                      borderBottom: '1px solid #f1f5f9',
                    }}
                  >
                    <span style={{ fontSize: 13.5, fontWeight: 700, color: '#0f172a' }}>
                      Laporan Kerusakan Masuk
                    </span>
                    <span style={{ fontSize: 12, fontWeight: 600, color: pendingCount > 0 ? '#b45309' : '#64748b' }}>
                      {pendingCount} menunggu
                    </span>
                  </div>

                  {pendingReports.length > 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
                      {pendingReports.map((item: any) => (
                        <Link
                          key={item.id}
                          href="/maintenance?status=PENDING"
                          onClick={() => setNotifOpen(false)}
                          style={{
                            display: 'block',
                            padding: '9px 10px',
                            borderRadius: 8,
                            backgroundColor: '#fffbeb',
                            border: '1px solid #fde68a',
                            textDecoration: 'none',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                            <span style={{ fontSize: 13, fontWeight: 600, color: '#0f172a' }}>
                              <WarningOutlined style={{ color: '#d97706', marginRight: 6 }} />
                              {item.asset?.model || 'Perangkat'}
                            </span>
                            <span style={{ fontSize: 11, fontFamily: 'monospace', color: '#92400e' }}>
                              {item.asset?.assetTag}
                            </span>
                          </div>
                          <div style={{ fontSize: 12, color: '#475569', marginTop: 3, lineHeight: 1.4 }}>
                            {item.problemDesc}
                          </div>
                          <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 4 }}>
                            {dayjs(item.createdAt).format('DD MMM YYYY, HH:mm')}
                          </div>
                        </Link>
                      ))}
                      <Link
                        href="/maintenance?status=PENDING"
                        onClick={() => setNotifOpen(false)}
                        style={{
                          textAlign: 'center',
                          fontSize: 12.5,
                          fontWeight: 600,
                          color: '#0284c7',
                          paddingTop: 4,
                          textDecoration: 'none',
                        }}
                      >
                        Tinjau &amp; Proses di Maintenance →
                      </Link>
                    </div>
                  ) : (
                    <div style={{ padding: '18px 8px', textAlign: 'center', fontSize: 12.5, color: '#64748b' }}>
                      Tidak ada laporan kerusakan yang menunggu tindakan.
                    </div>
                  )}
                </div>
              }
            >
              <Badge count={pendingCount} size="small" overflowCount={99} offset={[-2, 2]}>
                <button
                  type="button"
                  className={`${styles.notifBtn} ${pendingCount > 0 ? styles.notifBtnAlert : ''}`}
                  aria-label="Notifikasi laporan kerusakan"
                  title="Notifikasi laporan kerusakan karyawan"
                >
                  <BellOutlined />
                </button>
              </Badge>
            </Popover>

            <Dropdown menu={{ items: userMenuItems }} placement="bottomRight" trigger={['click']}>
              <button type="button" className={styles.userTrigger} aria-label="Menu pengguna">
                <Avatar
                  size={28}
                  style={{
                    backgroundColor: isAdmin ? '#0f172a' : '#0284c7',
                    fontWeight: 700,
                    fontSize: 12,
                  }}
                >
                  {user?.fullName?.charAt(0).toUpperCase() || 'U'}
                </Avatar>
                <span className={styles.headerUserName}>{user?.fullName}</span>
                <DownOutlined className={styles.chevron} />
              </button>
            </Dropdown>
          </div>
        </header>

        <main className={`${styles.content} dashboard-main-content`}>
          <ErrorBoundary>{children}</ErrorBoundary>
        </main>
      </div>
    </div>
  );
}
