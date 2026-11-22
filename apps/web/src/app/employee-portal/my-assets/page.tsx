"use client";

import React, { useState } from 'react';
import { Card, Table, Tag, Button, Modal, Form, Input, message, Skeleton, Empty } from 'antd';
import { WarningOutlined } from '@ant-design/icons';
import AssetPhotoImage from '@/components/AssetPhotoImage';
import { useMyAssets, useReportIssue } from '@/hooks/use-portal';
import { useAuthStore } from '@/stores/auth-store';
import dayjs from 'dayjs';

export default function MyAssetsPage() {
  const { user } = useAuthStore();
  const { data: assets, isLoading } = useMyAssets();
  const reportMutation = useReportIssue();
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedAsset, setSelectedAsset] = useState<any>(null);
  const [form] = Form.useForm();

  const handleOpenReport = (asset: any) => {
    setSelectedAsset(asset);
    form.resetFields();
    setIsModalOpen(true);
  };

  const handleCloseReport = () => {
    setIsModalOpen(false);
    setSelectedAsset(null);
  };

  const handleReportSubmit = (values: { description: string }) => {
    if (!selectedAsset) return;
    
    reportMutation.mutate({
      assetId: selectedAsset.id,
      description: values.description,
    }, {
      onSuccess: () => {
        message.success('Laporan kerusakan berhasil dikirim. IT Support akan segera memeriksanya.');
        handleCloseReport();
      },
      onError: () => {
        message.error('Gagal mengirim laporan. Silakan coba lagi.');
      }
    });
  };

  const columns = [
    {
      title: 'Foto',
      key: 'photoUrl',
      width: 68,
      render: (_: any, record: any) => (
        <AssetPhotoImage
          assetId={record.id}
          photoUrl={record.photoUrl}
          alt={record.model}
          width={40}
          height={40}
          borderRadius={6}
          placeholderIconSize={16}
        />
      ),
    },
    { title: 'Asset Tag', dataIndex: 'assetTag', key: 'assetTag' },
    { title: 'Nama Aset', dataIndex: 'model', key: 'model' },
    { title: 'Kategori', key: 'category', responsive: ['md'] as any[], render: (record: any) => record.category?.name },
    { title: 'Tanggal Beli / Garansi', key: 'dates', responsive: ['lg'] as any[], render: (record: any) => (
      <div>
        <div className="text-xs text-gray-500">Beli: {record.purchaseDate ? dayjs(record.purchaseDate).format('DD MMM YYYY') : '-'}</div>
        <div className="text-xs text-gray-500">Garansi: {record.warrantyExpiry ? dayjs(record.warrantyExpiry).format('DD MMM YYYY') : '-'}</div>
      </div>
    )},
    { title: 'Status', key: 'status', render: (record: any) => {
      let color = 'default';
      let label = '-';
      switch (record.status) {
        case 'UNDER_MAINTENANCE':
          color = 'warning';
          label = 'SEDANG SERVIS';
          break;
        case 'ASSIGNED':
          color = 'processing';
          label = 'DIPAKAI';
          break;
        case 'AVAILABLE':
          color = 'success';
          label = 'TERSEDIA';
          break;
        case 'RETIRED':
          color = 'default';
          label = 'PASIUN';
          break;
        default:
          label = record.status;
      }
      return <Tag color={color}>{label}</Tag>;
    }},
    { title: 'Aksi', key: 'action', render: (_: any, record: any) => {
  if (record.status === 'ASSIGNED') {
    return (
      <Button
        danger
        icon={<WarningOutlined />}
        size="small"
        onClick={() => handleOpenReport(record)}
      >
        Lapor Kerusakan
      </Button>
    );
  } else if (record.status === 'UNDER_MAINTENANCE') {
    return <span className="text-gray-400 text-sm italic">Dalam perbaikan</span>;
  } else {
    return <span>-</span>;
  }
}},

  ];

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-800">Halo, {user?.fullName}!</h1>
        <p className="text-gray-500">Berikut adalah daftar aset IT yang saat ini dipercayakan kepada Anda.</p>
      </div>

      <Card>
        {isLoading ? (
          <Skeleton active paragraph={{ rows: 5 }} />
        ) : assets?.length === 0 ? (
          <Empty 
            description={
              <>
                <h3 className="text-lg font-medium text-gray-800 mt-2">Tidak ada aset</h3>
                <p className="text-gray-500 max-w-sm mx-auto">Anda saat ini tidak memiliki aset IT yang dipinjam. Jika Anda merasa ini sebuah kesalahan, hubungi tim IT.</p>
              </>
            }
            className="my-10"
          />
        ) : (
          <Table 
            columns={columns} 
            dataSource={assets} 
            rowKey="id" 
            scroll={{ x: 'max-content' }}
            pagination={false}
          />
        )}
      </Card>

      <Modal 
        title="Lapor Kerusakan Aset" 
        open={isModalOpen} 
        onCancel={handleCloseReport} 
        footer={null}
      >
        <Form form={form} layout="vertical" onFinish={handleReportSubmit}>
          <div className="mb-4 p-3 bg-red-50 border border-red-100 rounded-md">
            <div className="text-xs text-red-500 font-semibold mb-1">ASET YANG DILAPORKAN</div>
            <div className="font-medium text-gray-800">{selectedAsset?.model}</div>
            <div className="text-xs text-gray-500">{selectedAsset?.assetTag}</div>
          </div>
          
          <Form.Item 
            name="description" 
            label="Deskripsi Kerusakan" 
            rules={[{ required: true, message: 'Harap jelaskan masalah yang dialami' }]}
          >
            <Input.TextArea 
              placeholder="Contoh: Layar sering berkedip saat digunakan lebih dari 1 jam..." 
              rows={4} 
            />
          </Form.Item>
          
          <div className="flex justify-end gap-2 mt-6">
            <Button onClick={handleCloseReport} disabled={reportMutation.isPending}>Batal</Button>
            <Button type="primary" danger htmlType="submit" loading={reportMutation.isPending} disabled={reportMutation.isPending}>
              Kirim Laporan
            </Button>
          </div>
        </Form>
      </Modal>
    </div>
  );
}
