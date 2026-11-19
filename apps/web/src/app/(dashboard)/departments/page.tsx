"use client";

import React, { useState } from 'react';
import { Table, Button, Modal, Form, Input, Space, Popconfirm, Card } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, SearchOutlined } from '@ant-design/icons';
import { 
  useDepartments, 
  useCreateDepartment, 
  useUpdateDepartment, 
  useDeleteDepartment 
} from '@/hooks/use-master-data';
import { useAuthStore } from '@/stores/auth-store';

export default function DepartmentsPage() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [searchText, setSearchText] = useState('');
  const [form] = Form.useForm();

  // Hooks
  const { data: departments, isLoading } = useDepartments();
  const createMutation = useCreateDepartment();
  const updateMutation = useUpdateDepartment();
  const deleteMutation = useDeleteDepartment();
  const { user } = useAuthStore();
  const isAdmin = user?.role?.name === 'ADMIN';

  // Handlers
  const handleOpenModal = (record?: any) => {
    if (record) {
      setEditingId(record.id);
      form.setFieldsValue({
        name: record.name,
        description: record.description,
      });
    } else {
      setEditingId(null);
      form.resetFields();
    }
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    form.resetFields();
    setEditingId(null);
  };

  const handleSubmit = async (values: any) => {
    try {
      if (editingId) {
        await updateMutation.mutateAsync({ id: editingId, data: values });
      } else {
        await createMutation.mutateAsync(values);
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

  // Filtering
  const filteredData = (departments || []).filter((item: any) => 
    item.name.toLowerCase().includes(searchText.toLowerCase())
  );

  const getEmptyText = () => {
    if (isLoading) return 'Memuat data...';
    if (searchText) return `Tidak ada departemen yang cocok dengan pencarian '${searchText}'`;
    return isAdmin
      ? `Belum ada departemen. Klik tombol 'Tambah Departemen' untuk menambahkan data pertama.`
      : 'Belum ada data departemen.';
  };

  // Table Columns
  const columns = [
    { 
      title: 'Nama', 
      dataIndex: 'name', 
      key: 'name',
      sorter: (a: any, b: any) => a.name.localeCompare(b.name)
    },
    { 
      title: 'Deskripsi', 
      dataIndex: 'description', 
      key: 'description' 
    },
    ...(isAdmin
      ? [{
          title: 'Aksi',
          key: 'action',
          render: (_: any, record: any) => (
            <Space size="middle">
              <Button type="link" icon={<EditOutlined />} onClick={() => handleOpenModal(record)}>Edit</Button>
              <Popconfirm 
                title={`Yakin ingin menghapus departemen '${record.name}'?`} 
                onConfirm={() => handleDelete(record.id)} 
                okText="Ya" 
                cancelText="Batal"
              >
                <Button type="link" danger icon={<DeleteOutlined />}>Hapus</Button>
              </Popconfirm>
            </Space>
          ),
        }]
      : []),
  ];

  return (
    <div>
      <Card 
        title="Manajemen Departemen" 
        extra={
          isAdmin ? (
            <Button type="primary" icon={<PlusOutlined />} onClick={() => handleOpenModal()}>
              Tambah Departemen
            </Button>
          ) : null
        }
      >
        <div className="mb-4">
          <Input
            placeholder="Cari departemen..."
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

      <Modal 
        title={editingId ? 'Edit Departemen' : 'Tambah Departemen'} 
        open={isModalOpen} 
        onCancel={handleCloseModal}
        footer={null}
      >
        <Form form={form} layout="vertical" onFinish={handleSubmit}>
          <Form.Item name="name" label="Nama" rules={[{ required: true, message: 'Nama wajib diisi' }]}>
            <Input />
          </Form.Item>
          <Form.Item name="description" label="Deskripsi">
            <Input.TextArea rows={3} />
          </Form.Item>
          <Form.Item className="mb-0 text-right">
            <Space>
              <Button onClick={handleCloseModal}>Batal</Button>
              <Button type="primary" htmlType="submit" loading={createMutation.isPending || updateMutation.isPending}>Simpan</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
