"use client";

import { Card, Col, Row, Statistic, Button, List, Tag, Badge, Spin, Result, Skeleton, Empty } from 'antd';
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
import { useDashboardStats } from '@/hooks/use-dashboard';
import { useAssets } from '@/hooks/use-assets';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';

const PieChart = dynamic(() => import('recharts').then(mod => mod.PieChart), { ssr: false, loading: () => <div className="h-[300px] flex justify-center items-center"><Spin /></div> });
const Pie = dynamic(() => import('recharts').then(mod => mod.Pie), { ssr: false });
const Cell = dynamic(() => import('recharts').then(mod => mod.Cell), { ssr: false });
const BarChart = dynamic(() => import('recharts').then(mod => mod.BarChart), { ssr: false, loading: () => <div className="h-[300px] flex justify-center items-center"><Spin /></div> });
const Bar = dynamic(() => import('recharts').then(mod => mod.Bar), { ssr: false });
const XAxis = dynamic(() => import('recharts').then(mod => mod.XAxis), { ssr: false });
const YAxis = dynamic(() => import('recharts').then(mod => mod.YAxis), { ssr: false });
const CartesianGrid = dynamic(() => import('recharts').then(mod => mod.CartesianGrid), { ssr: false });
const RechartsTooltip = dynamic(() => import('recharts').then(mod => mod.Tooltip), { ssr: false });
const Legend = dynamic(() => import('recharts').then(mod => mod.Legend), { ssr: false });
const ResponsiveContainer = dynamic(() => import('recharts').then(mod => mod.ResponsiveContainer), { ssr: false });

export default function DashboardPage() {
  const { user } = useAuthStore();
  const router = useRouter();
  const { data, isLoading, isError, error } = useDashboardStats();
  const { data: assetsData, isLoading: isAssetsLoading } = useAssets();
  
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

  if (isLoading || isAssetsLoading) {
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

  const { statistics, recentActivities, expiringWarranties } = data;

  // Process data for charts
  const statusColors: any = {
    AVAILABLE: '#52c41a', // Hijau
    ASSIGNED: '#1890ff',  // Biru
    UNDER_MAINTENANCE: '#fa8c16', // Oranye
    RETIRED: '#8c8c8c' // Abu-abu
  };

  const statusMap: any = {
    AVAILABLE: 'Tersedia',
    ASSIGNED: 'Dipakai',
    UNDER_MAINTENANCE: 'Maintenance',
    RETIRED: 'Pensiun'
  };

  let pieData: any[] = [];
  let barData: any[] = [];
  const assetsArray = assetsData?.data || [];

  if (assetsArray && assetsArray.length > 0) {
    const statusCounts = assetsArray.reduce((acc: any, asset: any) => {
      acc[asset.status] = (acc[asset.status] || 0) + 1;
      return acc;
    }, {});

    pieData = Object.keys(statusCounts).map(key => ({
      name: statusMap[key] || key,
      value: statusCounts[key],
      color: statusColors[key] || '#000'
    }));

    const categoryCounts = assetsArray.reduce((acc: any, asset: any) => {
      const catName = asset.category?.name || 'Uncategorized';
      acc[catName] = (acc[catName] || 0) + 1;
      return acc;
    }, {});

    barData = Object.keys(categoryCounts).map(key => ({
      name: key,
      Total: categoryCounts[key]
    })).sort((a, b) => b.Total - a.Total);
  }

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
      <Row gutter={[24, 24]} className="mb-8">
        {/* Pie Chart: Status Distribusi */}
        <Col xs={24} lg={10}>
          <Card title="Distribusi Status Aset" className="shadow-sm h-full">
            {pieData.length > 0 ? (
              <div style={{ width: '100%', height: 300 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={100}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {pieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <RechartsTooltip />
                    <Legend verticalAlign="bottom" height={36} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="flex items-center justify-center h-[300px] text-gray-400">
                Belum ada data untuk ditampilkan
              </div>
            )}
          </Card>
        </Col>

        {/* Bar Chart: Aset per Kategori */}
        <Col xs={24} lg={14}>
          <Card title="Aset Berdasarkan Kategori" className="shadow-sm h-full">
            {barData.length > 0 ? (
              <div style={{ width: '100%', height: 300 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={barData}
                    margin={{ top: 20, right: 30, left: 0, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="name" />
                    <YAxis allowDecimals={false} />
                    <RechartsTooltip cursor={{ fill: '#f5f5f5' }} />
                    <Bar dataKey="Total" fill="#1890ff" radius={[4, 4, 0, 0]} barSize={40} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="flex items-center justify-center h-[300px] text-gray-400">
                Belum ada data untuk ditampilkan
              </div>
            )}
          </Card>
        </Col>
      </Row>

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
            className="shadow-sm h-full min-h-[300px]"
          >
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
                          {item.daysLeft} hari lagi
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
