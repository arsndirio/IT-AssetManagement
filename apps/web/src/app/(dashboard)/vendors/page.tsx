"use client";

import React, { useState } from 'react';
import { Table, Button, Modal, Form, Input, Space, Popconfirm, Card } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, SearchOutlined } from '@ant-design/icons';
import { useVendors, useCreateVendor, useUpdateVendor, useDeleteVendor } from '@/hooks/use-master-data';
import { useAuthStore } from '@/stores/auth-store';

export default function VendorsPage() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [searchText, setSearchText] = useState('');
  const [form] = Form.useForm();
  
  const { data, isLoading } = useVendors();
  const createMutation = useCreateVendor();
  const updateMutation = useUpdateVendor();
  const deleteMutation = useDeleteVendor();
  const { user } = useAuthStore();
  const isAdmin = user?.role?.name === 'ADMIN';

  const parseContactInfo = (raw: any): { phone: string; email: string; legacyText?: string } => {
    if (!raw) return { phone: '', email: '' };
    if (typeof raw === 'string') {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          return {
            phone: parsed.phone ? String(parsed.phone) : '',
            email: parsed.email ? String(parsed.email) : '',
          };
        }
      } catch {
        return { phone: '', email: '', legacyText: raw };
      }
      return { phone: '', email: '', legacyText: raw };
    }
    if (typeof raw === 'object' && !Array.isArray(raw)) {
      return {
        phone: raw.phone ? String(raw.phone) : '',
        email: raw.email ? String(raw.email) : '',
      };
    }
    return { phone: '', email: '', legacyText: String(raw) };
  };

  const handleOpenModal = (record?: any) => { 
    if(record){
      setEditingId(record.id);
      const parsed = parseContactInfo(record.contactInfo);
      form.setFieldsValue({
        name: record.name,
        contactPhone: parsed.phone || parsed.legacyText || '',
        contactEmail: parsed.email || '',
      });
    } else {
      setEditingId(null);
      form.resetFields();
    }
    setIsModalOpen(true); 
  };
  
  const handleCloseModal = () => { setIsModalOpen(false); form.resetFields(); setEditingId(null); };
  
  const handleSubmit = async (values: any) => { 
    const payload = {
      name: values.name,
      contactInfo: {
        phone: typeof values.contactPhone === 'string' ? values.contactPhone.trim() : '',
        email: typeof values.contactEmail === 'string' ? values.contactEmail.trim() : '',
      },
    };
    try {
      if(editingId) {
        await updateMutation.mutateAsync({ id: editingId, data: payload });
      } else {
        await createMutation.mutateAsync(payload);
      }
      handleCloseModal(); 
    } catch {
      // Handled by mutation onError
    }
  };
  
  const handleDelete = async (id: string) => {
    try {
      await deleteMutation.mutateAsync(id);
    } catch {
      // Handled by mutation onError
    }
  };

  const filteredData = (data || []).filter((item: any) => 
    item.name.toLowerCase().includes(searchText.toLowerCase())
  );

  const getEmptyText = () => {
    if (isLoading) return 'Memuat data...';
    if (searchText) return `Tidak ada vendor yang cocok dengan pencarian '${searchText}'`;
    return isAdmin
      ? `Belum ada vendor. Klik tombol 'Tambah Vendor' untuk menambahkan data pertama.`
      : 'Belum ada data vendor.';
  };

  const columns = [
    { 
      title: 'Nama', 
      dataIndex: 'name', 
      key: 'name',
      sorter: (a: any, b: any) => a.name.localeCompare(b.name)
    },
    {
      title: 'Info Kontak',
      dataIndex: 'contactInfo',
      key: 'contactInfo',
      render: (value: any) => {
        const { phone, email, legacyText } = parseContactInfo(value);
        if (legacyText) return <span>{legacyText}</span>;
        if (!phone && !email) return <span style={{ color: '#9ca3af' }}>—</span>;
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2, fontSize: 13 }}>
            {phone && <span>Telp: {phone}</span>}
            {email && <span style={{ color: '#53565a' }}>Email: {email}</span>}
          </div>
        );
      },
    },
    ...(isAdmin
      ? [{ title: 'Aksi', key: 'action', render: (_: any, record: any) => (
          <Space size="middle">
            <Button type="link" icon={<EditOutlined />} onClick={() => handleOpenModal(record)}>Edit</Button>
            <Popconfirm 
              title={`Yakin ingin menghapus vendor '${record.name}'?`} 
              onConfirm={() => handleDelete(record.id)} 
              okText="Ya" 
              cancelText="Batal"
            >
              <Button type="link" danger icon={<DeleteOutlined />}>Hapus</Button>
            </Popconfirm>
          </Space>
        )}]
      : []),
  ];

  return (
    <div>
      <Card
        title="Manajemen Vendor"
        extra={
          isAdmin ? (
            <Button type="primary" icon={<PlusOutlined />} onClick={() => handleOpenModal()}>Tambah Vendor</Button>
          ) : null
        }
      >
        <div className="mb-4">
          <Input
            placeholder="Cari vendor..."
            prefix={<SearchOutlined className="text-gray-400" />}
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            className="w-full md:w-80"
            allowClear
          />
        </div>
        <Table 
          columns={columns} 
          dataSource={filteredData} 
          rowKey="id" 
          loading={isLoading} 
          locale={{ emptyText: getEmptyText() }}
          pagination={{ 
            defaultPageSize: 10,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `Total ${total} data`
          }} 
        />
      </Card>
      
      <Modal title={editingId ? 'Edit Vendor' : 'Tambah Vendor'} open={isModalOpen} onCancel={handleCloseModal} footer={null} destroyOnClose>
        <Form form={form} layout="vertical" onFinish={handleSubmit}>
          <Form.Item name="name" label="Nama" rules={[{ required: true, message: 'Nama wajib diisi' }]}><Input /></Form.Item>
          <Form.Item name="contactPhone" label="Nomor Telepon">
            <Input placeholder="Contoh: 021-1234567" maxLength={50} />
          </Form.Item>
          <Form.Item
            name="contactEmail"
            label="Email Kontak"
            rules={[{ type: 'email', message: 'Format email tidak valid' }]}
          >
            <Input placeholder="Contoh: info@vendor.com" maxLength={120} />
          </Form.Item>
          <Form.Item className="mb-0 text-right"><Space><Button onClick={handleCloseModal}>Batal</Button><Button type="primary" htmlType="submit" loading={createMutation.isPending || updateMutation.isPending}>Simpan</Button></Space></Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
