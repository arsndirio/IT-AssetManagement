"use client";
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Table,
  Button,
  Modal,
  Form,
  Input,
  Space,
  Popconfirm,
  Card,
  Switch,
  Badge,
  Select,
  Spin,
  Alert,
  Tag,
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  KeyOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import { useRouter } from 'next/navigation';
import {
  useUsers,
  useRoles,
  useCreateUser,
  useUpdateUser,
  useDeleteUser,
  useResetPassword,
} from '@/hooks/use-users';
import { useAuthStore } from '@/stores/auth-store';

const ROLE_META: Record<string, { label: string; color: string }> = {
  ADMIN: { label: 'Administrator', color: 'geekblue' },
  IT_STAFF: { label: 'IT Staff', color: 'cyan' },
  EMPLOYEE: { label: 'Karyawan (Portal)', color: 'green' },
};

export default function UsersPage() {
  const router = useRouter();
  const { user, isAuthenticated, initialized } = useAuthStore();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [resettingId, setResettingId] = useState<string | null>(null);
  const [form] = Form.useForm();
  const [resetForm] = Form.useForm();

  const isAdmin = initialized && isAuthenticated && user?.role?.name === 'ADMIN';
  const { data: users, isLoading } = useUsers(isAdmin);
  const { data: roles, isLoading: isLoadingRoles } = useRoles(isAdmin);

  // Saat membuat akun baru dari menu Users, batasi ke ADMIN & IT_STAFF agar tidak bentrok dengan menu Employees
  const roleOptions = React.useMemo(() => {
    const filtered = editingId
      ? roles || []
      : (roles || []).filter((role: any) => role.name !== 'EMPLOYEE');

    return filtered.map((role: any) => ({
      value: role.id,
      label: ROLE_META[role.name]?.label || role.name,
    }));
  }, [roles, editingId]);

  const createMutation = useCreateUser();
  const updateMutation = useUpdateUser();
  const deleteMutation = useDeleteUser();
  const resetMutation = useResetPassword();

  useEffect(() => {
    if (!initialized) return;
    if (!isAuthenticated) {
      router.replace('/login');
    } else if (user?.role?.name !== 'ADMIN') {
      router.replace(
        user?.role?.name === 'EMPLOYEE'
          ? '/employee-portal/my-assets'
          : '/dashboard'
      );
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
      // Ditangani oleh mutation onError
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteMutation.mutateAsync(id);
    } catch {
      // Ditangani oleh mutation onError
    }
  };

  const handleOpenResetModal = (id: string) => {
    setResettingId(id);
    resetForm.resetFields();
    setIsResetModalOpen(true);
  };

  const handleCloseResetModal = () => {
    setIsResetModalOpen(false);
    setResettingId(null);
    resetForm.resetFields();
  };

  const handleResetPassword = async (values: any) => {
    if (!resettingId) return;
    try {
      await resetMutation.mutateAsync({ id: resettingId, password: values.password });
      handleCloseResetModal();
    } catch {
      // Ditangani oleh mutation onError
    }
  };

  const columns = [
    { title: 'Nama Lengkap', dataIndex: 'fullName', key: 'fullName' },
    { title: 'Email', dataIndex: 'email', key: 'email' },
    {
      title: 'Role',
      dataIndex: ['role', 'name'],
      key: 'role',
      render: (roleName: string) => {
        const meta = ROLE_META[roleName] || { label: roleName, color: 'default' };
        return <Tag color={meta.color}>{meta.label}</Tag>;
      },
    },
    {
      title: 'Status',
      dataIndex: 'isActive',
      key: 'isActive',
      render: (isActive: boolean) => (
        <Badge status={isActive ? 'success' : 'error'} text={isActive ? 'Active' : 'Inactive'} />
      ),
    },
    {
      title: 'Aksi',
      key: 'action',
      render: (_: any, record: any) => (
        <Space size="middle">
          <Button type="link" icon={<EditOutlined />} onClick={() => handleOpenModal(record)}>
            Edit
          </Button>
          <Button type="link" icon={<KeyOutlined />} onClick={() => handleOpenResetModal(record.id)}>
            Reset Password
          </Button>
          <Popconfirm
            title="Yakin hapus user ini?"
            description="Jika akun ini terkait dengan data karyawan, hapus melalui menu Employees."
            onConfirm={() => handleDelete(record.id)}
            okText="Ya"
            cancelText="Batal"
          >
            <Button type="link" danger icon={<DeleteOutlined />}>
              Hapus
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <Alert
        type="info"
        showIcon
        message={
          <span>
            Menu <strong>Users</strong> digunakan untuk membuat akun pengelola sistem (<strong>Administrator</strong> &amp; <strong>IT Staff</strong>), serta mengatur status aktif atau reset password semua akun. Untuk mendaftarkan <strong>Karyawan</strong> penerima aset agar muncul di daftar <em>Assign / Transfer</em>, gunakan menu <strong>Employees</strong>.
          </span>
        }
        action={
          <Link href="/employees">
            <Button size="small" icon={<TeamOutlined />}>
              Buka Employees
            </Button>
          </Link>
        }
      />

      <Card
        title="Manajemen Akun Sistem (Users)"
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => handleOpenModal()}>
            Tambah Admin / IT Staff
          </Button>
        }
      >
        <Table
          columns={columns}
          dataSource={users}
          rowKey="id"
          loading={isLoading}
          scroll={{ x: 'max-content' }}
          pagination={{ pageSize: 10 }}
        />
      </Card>

      <Modal
        title={editingId ? 'Edit Akun User' : 'Tambah Akun Admin / IT Staff'}
        open={isModalOpen}
        onCancel={handleCloseModal}
        footer={null}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={handleSubmit} autoComplete="off">
          <Form.Item
            name="fullName"
            label="Nama Lengkap"
            rules={[{ required: true, message: 'Nama lengkap wajib diisi' }]}
          >
            <Input autoComplete="off" placeholder="Nama lengkap pengguna" />
          </Form.Item>
          <Form.Item
            name="email"
            label="Email"
            rules={[{ required: true, type: 'email', message: 'Email tidak valid' }]}
          >
            <Input autoComplete="new-password" placeholder="nama@perusahaan.com" />
          </Form.Item>
          {!editingId && (
            <Form.Item
              name="password"
              label="Password"
              rules={[{ required: true, min: 6, message: 'Password minimal 6 karakter' }]}
            >
              <Input.Password autoComplete="new-password" placeholder="Minimal 6 karakter" />
            </Form.Item>
          )}
          <Form.Item
            name="roleId"
            label="Role Akses"
            rules={[{ required: true, message: 'Role wajib dipilih' }]}
            extra={
              !editingId
                ? 'Untuk membuat akun Karyawan penerima aset (EMPLOYEE), daftarkan melalui menu Employees.'
                : undefined
            }
          >
            <Select placeholder="Pilih Role..." options={roleOptions} loading={isLoadingRoles} />
          </Form.Item>
          <Form.Item name="isActive" label="Status Akun" valuePropName="checked">
            <Switch checkedChildren="Active" unCheckedChildren="Inactive" />
          </Form.Item>
          <Form.Item className="mb-0 text-right">
            <Space>
              <Button onClick={handleCloseModal}>Batal</Button>
              <Button
                type="primary"
                htmlType="submit"
                loading={createMutation.isPending || updateMutation.isPending}
              >
                Simpan
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="Reset Password"
        open={isResetModalOpen}
        onCancel={handleCloseResetModal}
        footer={null}
        destroyOnClose
      >
        <Form form={resetForm} layout="vertical" onFinish={handleResetPassword}>
          <Form.Item
            name="password"
            label="Password Baru"
            rules={[{ required: true, min: 6, message: 'Password minimal 6 karakter' }]}
          >
            <Input.Password placeholder="Minimal 6 karakter" />
          </Form.Item>
          <Form.Item className="mb-0 text-right">
            <Space>
              <Button onClick={handleCloseResetModal}>Batal</Button>
              <Button type="primary" htmlType="submit" loading={resetMutation.isPending}>
                Simpan
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
