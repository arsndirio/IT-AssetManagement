"use client";
import React, { useState } from 'react';
import { Table, Button, Modal, Form, Input, Space, Popconfirm, Card, Select, Skeleton, Empty } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, SearchOutlined } from '@ant-design/icons';
import { useEmployees, useCreateEmployee, useUpdateEmployee, useDeleteEmployee } from '@/hooks/use-employees';
import { useDepartments } from '@/hooks/use-master-data';
import { useAuthStore } from '@/stores/auth-store';

const { Option } = Select;

export default function EmployeesPage() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [searchText, setSearchText] = useState('');
  const [form] = Form.useForm();
  
  const { data: employees, isLoading } = useEmployees();
  const { data: departments, isLoading: isLoadingDept } = useDepartments();

  const createMutation = useCreateEmployee();
  const updateMutation = useUpdateEmployee();
  const deleteMutation = useDeleteEmployee();
  const { user } = useAuthStore();
  const isAdmin = user?.role?.name === 'ADMIN';

  const handleOpenModal = (record?: any) => { 
    if(record) {
        setEditingId(record.id); 
        form.setFieldsValue({
          fullName: record.user?.fullName,
          email: record.user?.email,
          employeeCode: record.employeeCode,
          departmentId: record.departmentId,
          position: record.position,
          phone: record.phone
        });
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

  const filteredData = React.useMemo(() => (employees || []).filter((item: any) => 
    (item.user?.fullName || '').toLowerCase().includes(searchText.toLowerCase()) ||
    (item.employeeCode || '').toLowerCase().includes(searchText.toLowerCase()) ||
    (item.user?.email || '').toLowerCase().includes(searchText.toLowerCase())
  ), [employees, searchText]);

  const columns = React.useMemo(() => [
    { title: 'NIK / ID', dataIndex: 'employeeCode', key: 'employeeCode', responsive: ['md'] as any[] },
    { title: 'Nama Lengkap', dataIndex: ['user', 'fullName'], key: 'fullName' },
    { title: 'Email', dataIndex: ['user', 'email'], key: 'email', responsive: ['sm'] as any[] },
    { title: 'Departemen', dataIndex: ['department', 'name'], key: 'department' },
    { title: 'Jabatan', dataIndex: 'position', key: 'position', responsive: ['lg'] as any[] },
    { title: 'Telepon', dataIndex: 'phone', key: 'phone', responsive: ['lg'] as any[] },
    { title: 'Aksi', key: 'action', render: (_: any, record: any) => (
      <Space size="middle">
        <Button type="link" icon={<EditOutlined />} onClick={() => handleOpenModal(record)}>Edit</Button>
        {isAdmin && (
          <Popconfirm title={`Hapus karyawan '${record.user?.fullName}'?`} onConfirm={() => handleDelete(record.id)} okText="Ya" cancelText="Batal">
            <Button type="link" danger icon={<DeleteOutlined />}>Hapus</Button>
          </Popconfirm>
        )}
      </Space>
    )},
  ], [isAdmin]);

  return (
    <div>
      <Card title="Manajemen Karyawan" extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => handleOpenModal()}>Tambah Karyawan</Button>}>
        <div className="mb-4">
          <Input
            placeholder="Cari berdasarkan nama, email, atau NIK..."
            prefix={<SearchOutlined className="text-gray-400" />}
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            className="w-full md:w-80"
            allowClear
          />
        </div>
        {isLoading ? (
          <Skeleton active paragraph={{ rows: 10 }} />
        ) : filteredData.length === 0 ? (
          <Empty 
            description="Belum ada data karyawan. Silakan tambah karyawan baru atau ubah kata kunci pencarian." 
            className="my-10"
          />
        ) : (
          <Table 
            columns={columns} 
            dataSource={filteredData} 
            rowKey="id" 
            scroll={{ x: 'max-content' }}
            pagination={{ 
              defaultPageSize: 10,
              showSizeChanger: true,
              showQuickJumper: true,
              showTotal: (total) => `Total ${total} karyawan`
            }} 
          />
        )}
      </Card>
      
      <Modal title={editingId ? 'Edit Karyawan' : 'Tambah Karyawan'} open={isModalOpen} onCancel={handleCloseModal} footer={null} width={600}>
        <Form form={form} layout="vertical" onFinish={handleSubmit}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Form.Item name="fullName" label="Nama Lengkap" rules={[{ required: true, message: 'Wajib diisi' }]}>
              <Input />
            </Form.Item>
            
            <Form.Item name="employeeCode" label="NIK / ID Karyawan" rules={[{ required: true, message: 'Wajib diisi' }]}>
              <Input />
            </Form.Item>
            
            <Form.Item name="email" label="Email" rules={[
              { required: true, message: 'Wajib diisi' },
              { type: 'email', message: 'Format email tidak valid' }
            ]}>
              <Input />
            </Form.Item>
            
            <Form.Item name="departmentId" label="Departemen" rules={[{ required: true, message: 'Wajib diisi' }]}>
              <Select loading={isLoadingDept} placeholder="Pilih Departemen" showSearch optionFilterProp="children">
                {departments?.map((d: any) => (
                  <Option key={d.id} value={d.id}>{d.name}</Option>
                ))}
              </Select>
            </Form.Item>
            
            <Form.Item name="position" label="Jabatan / Posisi" rules={[{ required: true, message: 'Wajib diisi' }]}>
              <Input />
            </Form.Item>
            
            <Form.Item name="phone" label="Nomor Telepon (Opsional)">
              <Input />
            </Form.Item>
          </div>
          
          <Form.Item className="mb-0 mt-4 text-right">
            <Space>
              <Button onClick={handleCloseModal}>Batal</Button>
              <Button type="primary" htmlType="submit" loading={createMutation.isPending || updateMutation.isPending} disabled={createMutation.isPending || updateMutation.isPending}>Simpan</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
