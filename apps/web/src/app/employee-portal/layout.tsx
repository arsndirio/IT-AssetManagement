"use client";

import React, { useEffect, useState } from 'react';
import { Layout, Menu, Avatar, Dropdown, Space, Button, Spin } from 'antd';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { 
  LaptopOutlined, 
  UserOutlined, 
  LogoutOutlined,
  SettingOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined
} from '@ant-design/icons';
import { useRouter, usePathname } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/stores/auth-store';
import { logoutApi } from '@/lib/api';

const { Header, Sider, Content } = Layout;

export default function EmployeePortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { user, isAuthenticated, initialized } = useAuthStore();
  const [collapsed, setCollapsed] = useState(false);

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
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <Spin size="large" />
          <div className="mt-4 text-gray-500">Memeriksa sesi...</div>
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

  const userMenuItems = [
    { key: 'profile', icon: <UserOutlined />, label: 'Profil Saya' },
    { key: 'settings', icon: <SettingOutlined />, label: 'Pengaturan' },
    { type: 'divider' as const },
    { key: 'logout', icon: <LogoutOutlined />, label: 'Keluar', danger: true, onClick: handleLogout },
  ];

  const menuItems = [
    { key: '/my-assets', icon: <LaptopOutlined />, label: 'Aset Saya' },
  ];

  const selectedKey = pathname.includes('/my-assets') ? '/my-assets' : pathname;

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider 
        collapsible 
        collapsed={collapsed} 
        onCollapse={setCollapsed}
        theme="light"
        width={250}
        style={{ borderRight: '1px solid #f0f0f0' }}
      >
        <div className="h-16 flex items-center justify-center border-b border-gray-200 bg-white">
          <span className="font-bold text-lg text-blue-600 tracking-wide">
            {collapsed ? 'EP' : 'Employee Portal'}
          </span>
        </div>
        <Menu
          mode="inline"
          selectedKeys={[selectedKey]}
          items={menuItems}
          onClick={(e) => router.push(`/employee-portal${e.key}`)}
          style={{ borderRight: 0 }}
        />
      </Sider>
      <Layout>
        <Header 
          style={{ 
            background: '#fff', 
            padding: '0 24px', 
            display: 'flex', 
            justifyContent: 'space-between', 
            alignItems: 'center',
            boxShadow: '0 1px 4px rgba(0,21,41,0.08)'
          }}
        >
          <div className="flex items-center">
            <Button
              type="text"
              icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
              onClick={() => setCollapsed(!collapsed)}
              style={{ fontSize: '16px', width: 64, height: 64, marginLeft: -24 }}
            />
            <span className="font-semibold text-lg ml-2 text-gray-800">Aset Saya</span>
          </div>
          <div>
            <Dropdown menu={{ items: userMenuItems }} placement="bottomRight">
              <Space className="cursor-pointer hover:bg-gray-50 px-3 py-1 rounded-md transition-colors">
                <Avatar style={{ backgroundColor: '#1890ff' }} icon={<UserOutlined />} />
                <span className="hidden md:inline font-medium text-gray-700">{user?.fullName}</span>
              </Space>
            </Dropdown>
          </div>
        </Header>
        <Content style={{ margin: '24px', background: '#fff', padding: '24px', minHeight: 280, borderRadius: '8px', overflow: 'initial' }}>
          <ErrorBoundary>
            {children}
          </ErrorBoundary>
        </Content>
      </Layout>
    </Layout>
  );
}
