"use client";

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Avatar, Badge, Button, Dropdown, Popover, Spin } from 'antd';
import type { MenuProps } from 'antd';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { BrandLogo } from '@/components/BrandLogo';
import {
  LaptopOutlined,
  LogoutOutlined,
  HomeOutlined,
  DownOutlined,
  BellOutlined,
} from '@ant-design/icons';
import { useRouter, usePathname } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/stores/auth-store';
import { usePortalNotifications } from '@/hooks/use-portal';
import {
  describePortalNotification,
  getPortalNoticeKey,
  readDismissedNoticeKeys,
  saveDismissedNoticeKeys,
} from '@/lib/portal-notifications';
import { logoutApi } from '@/lib/api';
import dayjs from 'dayjs';
import styles from './portal-shell.module.css';

export default function EmployeePortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { user, isAuthenticated, initialized } = useAuthStore();
  const [notifOpen, setNotifOpen] = useState(false);
  const [dismissedKeys, setDismissedKeys] = useState<string[]>([]);

  const canPollPortal = Boolean(
    initialized && isAuthenticated && user?.role?.name === 'EMPLOYEE'
  );
  const { data: notifications = [] } = usePortalNotifications({ enabled: canPollPortal });

  useEffect(() => {
    const syncKeys = () => setDismissedKeys(readDismissedNoticeKeys(user?.id));
    syncKeys();
    window.addEventListener('portal-notices-updated', syncKeys);
    return () => window.removeEventListener('portal-notices-updated', syncKeys);
  }, [user?.id]);

  const actionableNotices = useMemo(
    () => notifications.filter((n) => n.ticketStatus !== 'PENDING'),
    [notifications]
  );

  const unreadNotices = useMemo(
    () => actionableNotices.filter((n) => !dismissedKeys.includes(getPortalNoticeKey(n))),
    [actionableNotices, dismissedKeys]
  );

  useEffect(() => {
    if (!initialized) return;
    if (!isAuthenticated) {
      router.replace('/login');
    } else if (user?.role?.name !== 'EMPLOYEE') {
      router.replace('/dashboard');
    }
  }, [initialized, isAuthenticated, user, router]);

  if (!initialized) {
    return (
      <div className={styles.loadingWrapper}>
        <div style={{ textAlign: 'center' }}>
          <Spin size="large" />
          <div style={{ marginTop: 14, color: '#64748b', fontWeight: 500, fontSize: 14 }}>
            Memeriksa sesi...
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || user?.role?.name !== 'EMPLOYEE') return null;

  const handleLogout = async () => {
    await logoutApi();
    queryClient.clear();
    router.replace('/login');
  };

  const handleMarkAllRead = () => {
    const next = Array.from(
      new Set([...dismissedKeys, ...actionableNotices.map(getPortalNoticeKey)])
    );
    saveDismissedNoticeKeys(user?.id, next);
  };

  const userMenuItems: MenuProps['items'] = [
    {
      key: 'identity',
      disabled: true,
      label: (
        <div style={{ padding: '4px 2px', cursor: 'default' }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: '#0f172a' }}>{user?.fullName}</div>
          <div style={{ fontSize: 11.5, color: '#64748b', marginBottom: 6 }}>{user?.email}</div>
          <span className={styles.roleBadge}>Karyawan</span>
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

  const isMyAssets = pathname.includes('/my-assets');

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <div className={styles.headerLeft}>
            <BrandLogo href="/" subtitle="Employee Portal" />
            <span className={styles.divider} />
            <nav className={styles.navList} aria-label="Menu portal karyawan">
              <Link
                href="/employee-portal/my-assets"
                className={`${styles.navPill} ${isMyAssets ? styles.navPillActive : ''}`}
              >
                <LaptopOutlined />
                <span>Aset Saya</span>
              </Link>
            </nav>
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
                      Kabar Perangkat dari Tim IT
                    </span>
                    {unreadNotices.length > 0 && (
                      <Button
                        type="link"
                        size="small"
                        onClick={handleMarkAllRead}
                        style={{ padding: 0, fontSize: 12 }}
                      >
                        Tandai dibaca
                      </Button>
                    )}
                  </div>

                  {actionableNotices.length > 0 ? (
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                        marginTop: 10,
                        maxHeight: 340,
                        overflowY: 'auto',
                      }}
                    >
                      {actionableNotices.slice(0, 5).map((item) => {
                        const info = describePortalNotification(item);
                        const isUnread = !dismissedKeys.includes(getPortalNoticeKey(item));
                        const bg =
                          info.tone === 'error'
                            ? '#fef2f2'
                            : info.tone === 'success'
                              ? '#f0fdf4'
                              : info.tone === 'warning'
                                ? '#fffbeb'
                                : '#f0f9ff';
                        const border =
                          info.tone === 'error'
                            ? '#fecaca'
                            : info.tone === 'success'
                              ? '#bbf7d0'
                              : info.tone === 'warning'
                                ? '#fde68a'
                                : '#bae6fd';
                        return (
                          <div
                            key={item.id}
                            style={{
                              padding: '9px 10px',
                              borderRadius: 8,
                              backgroundColor: isUnread ? bg : '#f8fafc',
                              border: `1px solid ${isUnread ? border : '#e2e8f0'}`,
                            }}
                          >
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 6,
                              }}
                            >
                              <span style={{ fontSize: 12.5, fontWeight: 700, color: '#0f172a' }}>
                                {item.assetModel} ({item.assetTag})
                              </span>
                              <span style={{ fontSize: 11, fontWeight: 600, color: '#475569' }}>
                                {info.badge}
                              </span>
                            </div>
                            <div style={{ fontSize: 12, color: '#334155', marginTop: 3, lineHeight: 1.4 }}>
                              {info.description}
                            </div>
                            <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 4 }}>
                              {dayjs(item.updatedAt).format('DD MMM YYYY, HH:mm')}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div style={{ padding: '18px 8px', textAlign: 'center', fontSize: 12.5, color: '#64748b' }}>
                      Belum ada pembaruan status perangkat dari Tim IT.
                    </div>
                  )}
                </div>
              }
            >
              <Badge count={unreadNotices.length} size="small" overflowCount={99} offset={[-2, 2]}>
                <button
                  type="button"
                  className={`${styles.notifBtn} ${unreadNotices.length > 0 ? styles.notifBtnAlert : ''}`}
                  aria-label="Pemberitahuan perangkat dari Tim IT"
                  title="Pemberitahuan dari Tim IT"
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
                    backgroundColor: '#059669',
                    fontWeight: 700,
                    fontSize: 12,
                  }}
                >
                  {user?.fullName?.charAt(0).toUpperCase() || 'K'}
                </Avatar>
                <span className={styles.userName}>{user?.fullName}</span>
                <DownOutlined className={styles.chevron} />
              </button>
            </Dropdown>
          </div>
        </div>
      </header>

      <main className={styles.main}>
        <ErrorBoundary>{children}</ErrorBoundary>
      </main>
    </div>
  );
}
