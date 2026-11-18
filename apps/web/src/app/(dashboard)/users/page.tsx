"use client";
import React, { useEffect, useState } from 'react';
import { Table, Button, Modal, Form, Input, Space, Popconfirm, Card, Switch, Badge, Select, Spin } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, KeyOutlined } from '@ant-design/icons';
import { useRouter } from 'next/navigation';
import { useUsers, useRoles, useCreateUser, useUpdateUser, useDeleteUser, useResetPassword } from '@/hooks/use-users';
import { useAuthStore } from '@/stores/auth-store';

const ROLE_LABELS: Record<string, string> = {
  ADMIN: 'Administrator',
  IT_STAFF: 'IT Staff',
  EMPLOYEE: 'Karyawan',
};

export default function UsersPage() {
  const router = useRouter();
  const { user, isAuthenticated, rehydrate } = useAuthStore();
  const [isChecking, setIsChecking] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [resettingId, setResettingId] = useState<string | null>(null);
  const [form] = Form.useForm();
  const [resetForm] = Form.useForm();
  
  const isAdmin = isAuthenticated && user?.role?.name === 'ADMIN';
  const { data: users, isLoading } = useUsers(!isChecking && isAdmin);
  const { data: roles, isLoading: isLoadingRoles } = useRoles(!isChecking && isAdmin);

  const roleOptions = React.useMemo(
    () =>
      (roles || []).map((role: any) => ({
        value: role.id,
        label: ROLE_LABELS[role.name] || role.name,
      })),
    [roles]
  );

  const createMutation = useCreateUser();
  const updateMutation = useUpdateUser();
  const deleteMutation = useDeleteUser();
  const resetMutation = useResetPassword();

  useEffect(() => {
    rehydrate();
    const timer = setTimeout(() => {
      const currentState = useAuthStore.getState();
      if (!currentState.isAuthenticated) {
        router.push('/login');
      } else if (currentState.user?.role?.name !== 'ADMIN') {
        router.push(
          currentState.user?.role?.name === 'EMPLOYEE'
            ? '/employee-portal/my-assets'
            : '/dashboard'
        );
      }
      setIsChecking(false);
    }, 100);
    return () => clearTimeout(timer);
  }, [router, rehydrate]);

  if (isChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <Spin size="large" />
          <div className="mt-4 text-gray-500">Memeriksa sesi...</div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || user?.role?.name !== 'ADMIN') return null;

  const handleOpenModal = (record?: any) => { 
    if (record) {
      setEditingId(record.id);
      form.setFieldsValue({
        fullName: record.fullName,
        email: record.email,
        roleId: record.role?.id,
        isActive: record.isActive,
      });
    } else {
      setEditingId(null);
      form.resetFields();
      form.setFieldsValue({ isActive: true });
    }
    setIsModalOpen(true); 
  };
  
  const handleCloseModal = () => { setIsModalOpen(false); form.resetFields(); setEditingId(null); };
  
  const handleSubmit = async (values: any) => { 
    if (editingId) {
      await updateMutation.mutateAsync({ id: editingId, data: values });
    } else {
      await createMutation.mutateAsync(values);
    }
    handleCloseModal(); 
  };
  
  const handleDelete = async (id: string) => { await deleteMutation.mutateAsync(id); };

  const handleOpenResetModal = (id: string) => {
    setResettingId(id);
    resetForm.resetFields();
    setIsResetModalOpen(true);
  }

  const handleCloseResetModal = () => {
    setIsResetModalOpen(false);
    setResettingId(null);
    resetForm.resetFields();
  }

  const handleResetPassword = async (values: any) => {
    if (resettingId) {
      await resetMutation.mutateAsync({ id: resettingId, password: values.password });
    }
    handleCloseResetModal();
  }

  const columns = [
    { title: 'Full Name', dataIndex: 'fullName', key: 'fullName' },
    { title: 'Email', dataIndex: 'email', key: 'email' },
    { title: 'Role Name', dataIndex: ['role', 'name'], key: 'role' },
    { 
      title: 'Status', 
      dataIndex: 'isActive', 
      key: 'isActive',
      render: (isActive: boolean) => <Badge status={isActive ? 'success' : 'error'} text={isActive ? 'Active' : 'Inactive'} />
    },
    { title: 'Aksi', key: 'action', render: (_: any, record: any) => (
      <Space size="middle">
        <Button type="link" icon={<EditOutlined />} onClick={() => handleOpenModal(record)}>Edit</Button>
        <Button type="link" icon={<KeyOutlined />} onClick={() => handleOpenResetModal(record.id)}>Reset Password</Button>
        <Popconfirm title="Yakin hapus?" onConfirm={() => handleDelete(record.id)} okText="Ya" cancelText="Batal">
          <Button type="link" danger icon={<DeleteOutlined />}>Hapus</Button>
        </Popconfirm>
      </Space>
    )},
  ];

  return (
    <div>
      <Card title="Manajemen User" extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => handleOpenModal()}>Tambah User</Button>}>
        <Table columns={columns} dataSource={users} rowKey="id" loading={isLoading} pagination={{ pageSize: 10 }} />
      </Card>
      
      <Modal title={editingId ? 'Edit User' : 'Tambah User'} open={isModalOpen} onCancel={handleCloseModal} footer={null}>
        <Form form={form} layout="vertical" onFinish={handleSubmit} autoComplete="off">
          <Form.Item name="fullName" label="Full Name" rules={[{ required: true, message: 'Full Name wajib diisi' }]}><Input autoComplete="off" /></Form.Item>
          <Form.Item name="email" label="Email" rules={[{ required: true, type: 'email', message: 'Email tidak valid' }]}><Input autoComplete="new-password" /></Form.Item>
          {!editingId && (
            <Form.Item name="password" label="Password" rules={[{ required: true, min: 6, message: 'Password minimal 6 karakter' }]}><Input.Password autoComplete="new-password" /></Form.Item>
          )}
          <Form.Item name="roleId" label="Role" rules={[{ required: true, message: 'Role wajib diisi' }]}>
            <Select placeholder="Pilih Role..." options={roleOptions} loading={isLoadingRoles} />
          </Form.Item>
          <Form.Item name="isActive" label="Status" valuePropName="checked">
            <Switch checkedChildren="Active" unCheckedChildren="Inactive" />
          </Form.Item>
          <Form.Item className="mb-0 text-right"><Space><Button onClick={handleCloseModal}>Batal</Button><Button type="primary" htmlType="submit" loading={createMutation.isPending || updateMutation.isPending}>Simpan</Button></Space></Form.Item>
        </Form>
      </Modal>

      <Modal title="Reset Password" open={isResetModalOpen} onCancel={handleCloseResetModal} footer={null}>
         <Form form={resetForm} layout="vertical" onFinish={handleResetPassword}>
          <Form.Item name="password" label="New Password" rules={[{ required: true, min: 6, message: 'Password minimal 6 karakter' }]}><Input.Password /></Form.Item>
          <Form.Item className="mb-0 text-right"><Space><Button onClick={handleCloseResetModal}>Batal</Button><Button type="primary" htmlType="submit" loading={resetMutation.isPending}>Simpan</Button></Space></Form.Item>
         </Form>
      </Modal>
    </div>
  );
}
