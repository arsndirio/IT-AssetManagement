"use client";

import React, { useEffect, useState } from 'react';
import { Avatar, Dropdown, Button, Spin, Drawer } from 'antd';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { 
  DashboardOutlined, 
  LaptopOutlined, 
  UserOutlined, 
  ToolOutlined, 
  FileTextOutlined,
  LogoutOutlined,
  SettingOutlined,
  TeamOutlined,
  EnvironmentOutlined,
  TagsOutlined,
  TrademarkOutlined,
  ShopOutlined,
  MenuOutlined,
  SafetyCertificateOutlined,
  FileProtectOutlined,
  CloseOutlined,
  HistoryOutlined
} from '@ant-design/icons';
import { useRouter, usePathname } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/stores/auth-store';
import { logoutApi } from '@/lib/api';
import Link from 'next/link';

const SIDEBAR_WIDTH = 260;
const HEADER_HEIGHT = 60;

const colors = {
  brand: '#009CCF',
  brandBg: 'rgba(0, 156, 207, 0.08)',
  white: '#FFFFFF',
  bg: '#F3F4F6',
  sidebarBg: '#F8F9FA',
  border: '#E5E7EB',
  textPrimary: '#111827',
  textSecondary: '#53565A',
  textMuted: '#9CA3AF',
  textActive: '#009CCF',
  hoverBg: '#F3F4F6',
  activeBg: 'rgba(0, 156, 207, 0.08)',
};

const styles: Record<string, React.CSSProperties> = {
  shell: {
    display: 'flex',
    minHeight: '100vh',
    backgroundColor: colors.bg,
    fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  },
  sidebar: {
    width: SIDEBAR_WIDTH,
    height: '100vh',
    position: 'fixed',
    top: 0,
    left: 0,
    zIndex: 100,
    display: 'flex',
    flexDirection: 'column',
    backgroundColor: colors.sidebarBg,
    borderRight: `1px solid ${colors.border}`,
    overflow: 'hidden',
  },
  sidebarBrand: {
    height: HEADER_HEIGHT,
    flexShrink: 0,
    display: 'flex',
    alignItems: 'center',
    padding: '0 20px',
    backgroundColor: colors.white,
    borderBottom: `1px solid ${colors.border}`,
    gap: 10,
  },
  sidebarBrandIcon: {
    fontSize: 20,
    color: colors.brand,
    flexShrink: 0,
  },
  sidebarBrandText: {
    display: 'flex',
    flexDirection: 'column',
  },
  brandName: {
    fontSize: 14,
    fontWeight: 700,
    color: colors.textPrimary,
    lineHeight: '1.2',
    letterSpacing: '-0.01em',
  },
  brandSub: {
    fontSize: 10,
    fontWeight: 500,
    color: colors.textMuted,
    textTransform: 'uppercase' as const,
    letterSpacing: '0.08em',
    marginTop: 2,
  },
  sidebarNav: {
    flex: 1,
    overflowY: 'auto' as const,
    padding: '20px 12px',
  },
  navGroup: {
    marginBottom: 24,
  },
  navGroupLabel: {
    fontSize: 10,
    fontWeight: 700,
    color: colors.textMuted,
    textTransform: 'uppercase' as const,
    letterSpacing: '0.1em',
    padding: '0 8px',
    marginBottom: 4,
  },
  navItemBase: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '9px 12px',
    borderRadius: 6,
    fontSize: 14,
    cursor: 'pointer',
    textDecoration: 'none',
    transition: 'background-color 0.15s ease, color 0.15s ease',
    marginBottom: 2,
  } as React.CSSProperties,
  sidebarFooter: {
    borderTop: `1px solid ${colors.border}`,
    backgroundColor: colors.white,
    padding: 16,
  },
  userRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
  },
  userInfo: {
    flex: 1,
    overflow: 'hidden',
  },
  userName: {
    fontSize: 13,
    fontWeight: 600,
    color: colors.textPrimary,
    whiteSpace: 'nowrap' as const,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  userRole: {
    fontSize: 11,
    fontWeight: 500,
    color: colors.textMuted,
    whiteSpace: 'nowrap' as const,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  mainArea: {
    marginLeft: SIDEBAR_WIDTH,
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    minHeight: '100vh',
  },
  mainAreaMobile: {
    marginLeft: 0,
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    minHeight: '100vh',
  },
  header: {
    height: HEADER_HEIGHT,
    backgroundColor: colors.white,
    borderBottom: `1px solid ${colors.border}`,
    position: 'sticky' as const,
    top: 0,
    zIndex: 50,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0 24px',
    flexShrink: 0,
  },
  headerLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
  },
  pageTitle: {
    fontSize: 15,
    fontWeight: 600,
    color: colors.textPrimary,
    margin: 0,
  },
  headerRight: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
  userChip: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    cursor: 'pointer',
    padding: '5px 10px',
    borderRadius: 6,
    transition: 'background-color 0.15s ease',
  },
  headerUserInfo: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
  },
  headerUserName: {
    fontSize: 13,
    fontWeight: 600,
    color: colors.textPrimary,
    lineHeight: '1',
  },
  headerUserRole: {
    fontSize: 11,
    fontWeight: 400,
    color: colors.textMuted,
    marginTop: 2,
    lineHeight: '1',
  },
  content: {
    flex: 1,
    padding: 24,
    minWidth: 0,
  },
  loadingWrapper: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.sidebarBg,
  },
};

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
  const [isDesktop, setIsDesktop] = useState(true);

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
      <div style={styles.loadingWrapper}>
        <div style={{ textAlign: 'center' }}>
          <Spin size="large" />
          <div style={{ marginTop: 16, color: colors.textMuted, fontWeight: 500 }}>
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

  const userMenuItems = [
    { key: 'profile', icon: <UserOutlined />, label: 'Profil Saya' },
    { key: 'settings', icon: <SettingOutlined />, label: 'Pengaturan' },
    { type: 'divider' as const },
    { key: 'logout', icon: <LogoutOutlined />, label: 'Keluar', danger: true, onClick: handleLogout },
  ];

  const isAdmin = user?.role?.name === 'ADMIN';

  const menuGroups = [
    { 
      label: 'MAIN', 
      items: [
        { key: '/dashboard', icon: <DashboardOutlined />, label: 'Dashboard' },
        { key: '/assets', icon: <LaptopOutlined />, label: 'Assets' },
        { key: '/warranty', icon: <FileProtectOutlined />, label: 'Warranty' },
        { key: '/employees', icon: <TeamOutlined />, label: 'Employees' },
      ]
    },
    { 
      label: 'MASTER DATA', 
      items: [
        { key: '/departments', icon: <TeamOutlined />, label: 'Departments' },
        { key: '/locations', icon: <EnvironmentOutlined />, label: 'Locations' },
        { key: '/categories', icon: <TagsOutlined />, label: 'Categories' },
        { key: '/brands', icon: <TrademarkOutlined />, label: 'Brands' },
        { key: '/vendors', icon: <ShopOutlined />, label: 'Vendors' },
      ]
    },
    { 
      label: 'SYSTEM', 
      items: [
        { key: '/maintenance', icon: <ToolOutlined />, label: 'Maintenance' },
        { key: '/reports', icon: <FileTextOutlined />, label: 'Reports' },
        ...(isAdmin
          ? [
              { key: '/audit-logs', icon: <HistoryOutlined />, label: 'Audit Logs' },
              { key: '/users', icon: <UserOutlined />, label: 'Users' },
            ]
          : []),
      ]
    }
  ];

  const pageName =
    pathname === '/dashboard'
      ? 'Dashboard'
      : pathname === '/audit-logs'
      ? 'Audit Logs'
      : pathname.startsWith('/warranty')
      ? 'Monitoring Garansi'
      : pathname.startsWith('/assets/') && pathname.endsWith('/label')
      ? 'Cetak Label Aset'
      : pathname.startsWith('/assets/')
      ? 'Detail Aset'
      : pathname.slice(1).charAt(0).toUpperCase() + pathname.slice(2);

  const roleLabel = user?.role?.name === 'ADMIN' 
    ? 'Administrator' 
    : user?.role?.name === 'IT_STAFF' 
    ? 'IT Staff' 
    : 'Employee';

  const NavItem = ({ item }: { item: { key: string; icon: React.ReactNode; label: string } }) => {
    const isActive = pathname === item.key || (item.key !== '/' && pathname.startsWith(item.key));
    const [hovered, setHovered] = useState(false);

    return (
      <Link href={item.key} onClick={() => setMobileMenuOpen(false)} style={{ textDecoration: 'none', display: 'block' }}>
        <div
          style={{
            ...styles.navItemBase,
            fontWeight: isActive ? 600 : 500,
            color: isActive ? colors.textActive : colors.textSecondary,
            backgroundColor: isActive 
              ? colors.activeBg 
              : hovered 
              ? colors.hoverBg 
              : 'transparent',
          }}
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
        >
          <span style={{ fontSize: 15, color: isActive ? colors.brand : '#9CA3AF', flexShrink: 0 }}>{item.icon}</span>
          <span>{item.label}</span>
        </div>
      </Link>
    );
  };

  const SidebarContent = () => (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', backgroundColor: colors.sidebarBg }}>
      {/* Branding */}
      <div style={styles.sidebarBrand}>
        <SafetyCertificateOutlined style={styles.sidebarBrandIcon} />
        <div style={styles.sidebarBrandText}>
          <span style={styles.brandName}>IT Asset Management</span>
          <span style={styles.brandSub}>Enterprise System</span>
        </div>
      </div>

      {/* Navigation */}
      <div style={styles.sidebarNav}>
        {menuGroups.map((group, idx) => (
          <div key={idx} style={styles.navGroup}>
            <div style={styles.navGroupLabel}>{group.label}</div>
            <div>
              {group.items.map((item) => (
                <NavItem key={item.key} item={item} />
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Footer: User + Logout */}
      <div style={styles.sidebarFooter}>
        <div style={styles.userRow}>
          <Avatar size={34} style={{ backgroundColor: colors.brand, fontWeight: 600, flexShrink: 0 }}>
            {user?.fullName?.charAt(0).toUpperCase() || 'U'}
          </Avatar>
          <div style={styles.userInfo}>
            <div style={styles.userName}>{user?.fullName}</div>
            <div style={styles.userRole}>{roleLabel}</div>
          </div>
          <Button
            type="text"
            size="small"
            icon={<LogoutOutlined />}
            onClick={handleLogout}
            title="Keluar"
            style={{ color: '#9CA3AF', flexShrink: 0 }}
          />
        </div>
      </div>
    </div>
  );

  return (
    <div style={styles.shell} className="dashboard-shell">

      {/* Desktop Sidebar — visible on ≥1024px */}
      {isDesktop && (
        <aside style={styles.sidebar} className="dashboard-no-print">
          <SidebarContent />
        </aside>
      )}

      {/* Mobile Drawer — visible on <1024px */}
      {!isDesktop && (
        <Drawer
          placement="left"
          closable={false}
          onClose={() => setMobileMenuOpen(false)}
          open={mobileMenuOpen}
          width={280}
          styles={{ body: { padding: 0 } }}
        >
          <Button
            type="text"
            icon={<CloseOutlined />}
            onClick={() => setMobileMenuOpen(false)}
            style={{ position: 'absolute', top: 16, right: 12, zIndex: 10 }}
          />
          <SidebarContent />
        </Drawer>
      )}

      {/* Main Area */}
      <div
        style={isDesktop ? styles.mainArea : styles.mainAreaMobile}
        className="dashboard-main-area"
      >

        {/* Header */}
        <header style={styles.header} className="dashboard-no-print">
          <div style={styles.headerLeft}>
            {!isDesktop && (
              <Button
                type="text"
                icon={<MenuOutlined />}
                onClick={() => setMobileMenuOpen(true)}
                style={{ color: colors.textSecondary }}
              />
            )}
            <h1 style={styles.pageTitle}>{pageName}</h1>
          </div>

          <div style={styles.headerRight}>
            <Dropdown menu={{ items: userMenuItems }} placement="bottomRight" trigger={['click']}>
              <div style={styles.userChip}>
                <div style={styles.headerUserInfo}>
                  <span style={styles.headerUserName}>{user?.fullName?.split(' ')[0]}</span>
                  <span style={styles.headerUserRole}>{roleLabel}</span>
                </div>
                <Avatar size={30} style={{ backgroundColor: colors.brand, fontWeight: 600, fontSize: 13 }}>
                  {user?.fullName?.charAt(0).toUpperCase()}
                </Avatar>
              </div>
            </Dropdown>
          </div>
        </header>

        {/* Page Content */}
        <main style={styles.content} className="dashboard-main-content">
          <ErrorBoundary>
            {children}
          </ErrorBoundary>
        </main>
      </div>

    </div>
  );
}
