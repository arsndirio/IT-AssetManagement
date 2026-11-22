"use client";

import { Card, Col, Row, Statistic, Button, List, Tag, Badge, Spin, Result, Skeleton } from 'antd';
import { 
  LaptopOutlined, 
  CheckCircleOutlined, 
  ToolOutlined, 
  PlusOutlined,
  UserAddOutlined,
  FileTextOutlined,
  ClockCircleOutlined,
  WarningOutlined
} from '@ant-design/icons';
import { useAuthStore } from '@/stores/auth-store';
import { DashboardAssetStatus, useDashboardStats } from '@/hooks/use-dashboard';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import dynamic from 'next/dynamic';

const DashboardCharts = dynamic(() => import('@/components/DashboardCharts'), {
  ssr: false,
  loading: () => (
    <div className="h-[320px] flex justify-center items-center mb-8">
      <Spin />
    </div>
  ),
});

export default function DashboardPage() {
  const { user } = useAuthStore();
  const router = useRouter();
  const { data, isLoading, isError, error } = useDashboardStats();
  
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Selamat Pagi';
    if (hour < 15) return 'Selamat Siang';
    if (hour < 18) return 'Selamat Sore';
    return 'Selamat Malam';
  };

  const quickActions = [
    { title: 'Tambah Aset', icon: <PlusOutlined />, type: 'primary', path: '/assets' },
    { title: 'Daftar Pegawai', icon: <UserAddOutlined />, type: 'default', path: '/employees' },
    { title: 'Catat Maintenance', icon: <ToolOutlined />, type: 'default', path: '/maintenance' },
    { title: 'Lihat Laporan', icon: <FileTextOutlined />, type: 'default', path: '/reports' },
  ];

  if (isLoading || !data) {
    return (
      <div className="p-4 space-y-6">
        <Row gutter={[16, 16]}>
          <Col xs={24} sm={12} lg={6}><Card><Skeleton active paragraph={{ rows: 2 }} /></Card></Col>
          <Col xs={24} sm={12} lg={6}><Card><Skeleton active paragraph={{ rows: 2 }} /></Card></Col>
          <Col xs={24} sm={12} lg={6}><Card><Skeleton active paragraph={{ rows: 2 }} /></Card></Col>
          <Col xs={24} sm={12} lg={6}><Card><Skeleton active paragraph={{ rows: 2 }} /></Card></Col>
        </Row>
        <Row gutter={[16, 16]}>
          <Col xs={24} lg={12}><Card><Skeleton active paragraph={{ rows: 8 }} /></Card></Col>
          <Col xs={24} lg={12}><Card><Skeleton active paragraph={{ rows: 8 }} /></Card></Col>
        </Row>
      </div>
    );
  }

  if (isError) {
    return (
      <Result
        status="500"
        title="Gagal Memuat Data"
        subTitle={(error as any)?.message || "Terjadi kesalahan saat mengambil statistik dari server."}
      />
    );
  }

  const {
    statistics,
    assetsByStatus = [],
    assetsByCategory = [],
    warrantySummary = { expiringSoon: 0, expired: 0, active: 0, noWarranty: 0 },
    recentActivities,
    expiringWarranties,
  } = data;

  // Konsisten dengan STATUS_CONFIG / StatusBadge di halaman /assets
  const statusChartConfig: Record<DashboardAssetStatus, { label: string; color: string }> = {
    AVAILABLE:         { label: 'Tersedia',    color: '#16a34a' },
    ASSIGNED:          { label: 'Dipakai',     color: '#009CCF' },
    UNDER_MAINTENANCE: { label: 'Maintenance', color: '#d97706' },
    DAMAGED:           { label: 'Rusak',       color: '#ea580c' },
    LOST:              { label: 'Hilang',      color: '#dc2626' },
    RETIRED:           { label: 'Pensiun',     color: '#6b7280' },
  };

  const pieData = assetsByStatus.map((item) => {
    const cfg = statusChartConfig[item.status] ?? { label: item.status, color: '#6b7280' };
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

  return (
    <div>
      {/* Greeting Section */}
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-800">
          {getGreeting()}, {user?.fullName}!
        </h1>
        <p className="text-gray-500 mt-2 text-base">
          Berikut ringkasan kondisi aset IT perusahaan Anda hari ini.
        </p>
      </div>

      {/* Statistics Cards */}
      <Row gutter={[16, 16]} className="mb-8">
        <Col xs={24} sm={12} lg={6}>
          <Card bordered={true} className="shadow-sm hover:shadow-md transition-shadow">
            <Statistic 
              title="Total Aset" 
              value={statistics.totalAssets} 
              prefix={<LaptopOutlined />}
              valueStyle={{ color: '#1890ff', fontWeight: 'bold' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card bordered={true} className="shadow-sm hover:shadow-md transition-shadow">
            <Statistic 
              title="Tersedia" 
              value={statistics.availableAssets} 
              prefix={<CheckCircleOutlined />}
              valueStyle={{ color: '#52c41a', fontWeight: 'bold' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card bordered={true} className="shadow-sm hover:shadow-md transition-shadow">
            <Statistic 
              title="Sedang Dipakai" 
              value={statistics.assignedAssets} 
              prefix={<UserAddOutlined />}
              valueStyle={{ color: '#722ed1', fontWeight: 'bold' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card bordered={true} className="shadow-sm hover:shadow-md transition-shadow">
            <Statistic 
              title="Dalam Maintenance" 
              value={statistics.maintenanceAssets} 
              prefix={<ToolOutlined />}
              valueStyle={{ color: '#fa8c16', fontWeight: 'bold' }}
            />
          </Card>
        </Col>
      </Row>

      {/* Charts Section */}
      <DashboardCharts pieData={pieData} barData={barData} />

      {/* Quick Actions */}
      <Card title="Aksi Cepat" className="mb-8 shadow-sm">
        <Row gutter={[16, 16]}>
          {quickActions.map((action, index) => (
            <Col xs={24} sm={12} lg={6} key={index}>
              <Button 
                type={action.type as 'primary' | 'default'} 
                icon={action.icon} 
                block 
                size="large"
                className="h-14 text-base shadow-sm font-medium"
                onClick={() => router.push(action.path)}
              >
                {action.title}
              </Button>
            </Col>
          ))}
        </Row>
      </Card>

      {/* Two Column Layout */}
      <Row gutter={[24, 24]}>
        {/* Recent Activities */}
        <Col xs={24} lg={14}>
          <Card title="Aktivitas Terbaru" className="shadow-sm h-full min-h-[300px]">
            <List
              itemLayout="horizontal"
              dataSource={recentActivities}
              locale={{ emptyText: 'Belum ada aktivitas' }}
              renderItem={(item: any) => (
                <List.Item>
                  <List.Item.Meta
                    avatar={<Badge status={item.type as any} />}
                    title={<span className="font-medium text-gray-800">{item.action}</span>}
                    description={
                      <div className="flex justify-between items-center mt-1">
                        <span className="text-gray-500">{item.desc}</span>
                        <span className="text-xs text-gray-400 flex items-center">
                          <ClockCircleOutlined className="mr-1" />
                          {new Date(item.time).toLocaleDateString('id-ID')}
                        </span>
                      </div>
                    }
                  />
                </List.Item>
              )}
            />
          </Card>
        </Col>

        {/* Expiring Warranties */}
        <Col xs={24} lg={10}>
          <Card 
            title={
              <span className="flex items-center text-gray-800">
                <WarningOutlined className="text-orange-500 mr-2" />
                Garansi Segera Habis
              </span>
            }
            extra={
              <Link
                href="/warranty?tab=EXPIRING_SOON"
                className="text-sm font-medium hover:underline"
                style={{ color: '#009CCF' }}
              >
                Lihat semua
              </Link>
            }
            className="shadow-sm h-full min-h-[300px]"
          >
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4 pb-3 border-b border-gray-100">
              <Link
                href="/warranty?tab=EXPIRING_SOON"
                className="rounded-md px-2.5 py-2 border transition-colors hover:opacity-90"
                style={{ backgroundColor: '#fffbeb', borderColor: '#fde68a', textDecoration: 'none' }}
              >
                <div className="text-[11px] font-medium" style={{ color: '#92400e' }}>Segera Habis</div>
                <div className="text-base font-bold" style={{ color: '#d97706' }}>{warrantySummary.expiringSoon}</div>
              </Link>
              <Link
                href="/warranty?tab=EXPIRED"
                className="rounded-md px-2.5 py-2 border transition-colors hover:opacity-90"
                style={{ backgroundColor: '#fef2f2', borderColor: '#fecaca', textDecoration: 'none' }}
              >
                <div className="text-[11px] font-medium" style={{ color: '#991b1b' }}>Kedaluwarsa</div>
                <div className="text-base font-bold" style={{ color: '#dc2626' }}>{warrantySummary.expired}</div>
              </Link>
              <Link
                href="/warranty?tab=ACTIVE"
                className="rounded-md px-2.5 py-2 border transition-colors hover:opacity-90"
                style={{ backgroundColor: '#f0fdf4', borderColor: '#bbf7d0', textDecoration: 'none' }}
              >
                <div className="text-[11px] font-medium" style={{ color: '#166534' }}>Aktif</div>
                <div className="text-base font-bold" style={{ color: '#16a34a' }}>{warrantySummary.active}</div>
              </Link>
              <Link
                href="/warranty?tab=NO_WARRANTY"
                className="rounded-md px-2.5 py-2 border transition-colors hover:opacity-90"
                style={{ backgroundColor: '#F9FAFB', borderColor: '#E5E7EB', textDecoration: 'none' }}
              >
                <div className="text-[11px] font-medium" style={{ color: '#4B5563' }}>Tanpa Garansi</div>
                <div className="text-base font-bold" style={{ color: '#374151' }}>{warrantySummary.noWarranty}</div>
              </Link>
            </div>
            <List
              itemLayout="horizontal"
              dataSource={expiringWarranties}
              locale={{ emptyText: 'Tidak ada garansi yang akan habis dalam waktu dekat' }}
              renderItem={(item: any) => (
                <List.Item>
                  <List.Item.Meta
                    title={<span className="font-medium text-gray-800">{item.name}</span>}
                    description={
                      <div className="flex justify-between items-center mt-2">
                        <span className="text-sm text-gray-500">{item.employee}</span>
                        <Tag color={item.daysLeft <= 15 ? 'red' : item.daysLeft <= 30 ? 'orange' : 'blue'}>
                          {item.daysLeft === 0 ? 'Hari ini' : `${item.daysLeft} hari lagi`}
                        </Tag>
                      </div>
                    }
                  />
                </List.Item>
              )}
            />
          </Card>
        </Col>
      </Row>
    </div>
  );
}
