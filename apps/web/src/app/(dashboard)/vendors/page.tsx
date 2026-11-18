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

  const handleOpenModal = (record?: any) => { 
    if(record){
      setEditingId(record.id);
      form.setFieldsValue({ name: record.name, contactInfo: record.contactInfo });
    } else {
      setEditingId(null);
      form.resetFields();
    }
    setIsModalOpen(true); 
  };
  
  const handleCloseModal = () => { setIsModalOpen(false); form.resetFields(); setEditingId(null); };
  
  const handleSubmit = async (values: any) => { 
    if(editingId) {
      await updateMutation.mutateAsync({ id: editingId, data: values });
    } else {
      await createMutation.mutateAsync(values);
    }
    handleCloseModal(); 
  };
  
  const handleDelete = async (id: string) => { await deleteMutation.mutateAsync(id); };

  const filteredData = (data || []).filter((item: any) => 
    item.name.toLowerCase().includes(searchText.toLowerCase())
  );

  const getEmptyText = () => {
    if (isLoading) return 'Memuat data...';
    if (searchText) return `Tidak ada vendor yang cocok dengan pencarian '${searchText}'`;
    return `Belum ada vendor. Klik tombol 'Tambah Vendor' untuk menambahkan data pertama.`;
  };

  const columns = [
    { 
      title: 'Nama', 
      dataIndex: 'name', 
      key: 'name',
      sorter: (a: any, b: any) => a.name.localeCompare(b.name)
    },
    { title: 'Info Kontak', dataIndex: 'contactInfo', key: 'contactInfo' },
    { title: 'Aksi', key: 'action', render: (_: any, record: any) => (
      <Space size="middle">
        <Button type="link" icon={<EditOutlined />} onClick={() => handleOpenModal(record)}>Edit</Button>
        {isAdmin && (
          <Popconfirm 
            title={`Yakin ingin menghapus vendor '${record.name}'?`} 
            onConfirm={() => handleDelete(record.id)} 
            okText="Ya" 
            cancelText="Batal"
          >
            <Button type="link" danger icon={<DeleteOutlined />}>Hapus</Button>
          </Popconfirm>
        )}
      </Space>
    )},
  ];

  return (
    <div>
      <Card title="Manajemen Vendor" extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => handleOpenModal()}>Tambah Vendor</Button>}>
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
      
      <Modal title={editingId ? 'Edit Vendor' : 'Tambah Vendor'} open={isModalOpen} onCancel={handleCloseModal} footer={null}>
        <Form form={form} layout="vertical" onFinish={handleSubmit}>
          <Form.Item name="name" label="Nama" rules={[{ required: true, message: 'Nama wajib diisi' }]}><Input /></Form.Item>
          <Form.Item name="contactInfo" label="Info Kontak"><Input.TextArea rows={3} /></Form.Item>
          <Form.Item className="mb-0 text-right"><Space><Button onClick={handleCloseModal}>Batal</Button><Button type="primary" htmlType="submit" loading={createMutation.isPending || updateMutation.isPending}>Simpan</Button></Space></Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
