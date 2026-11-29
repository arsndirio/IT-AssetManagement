"use client";
import React, { useState } from 'react';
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
  Select,
  Skeleton,
  Empty,
  Alert,
  message,
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  SearchOutlined,
  CopyOutlined,
  CheckOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { useEmployees, useCreateEmployee, useUpdateEmployee, useDeleteEmployee } from '@/hooks/use-employees';
import { useDepartments } from '@/hooks/use-master-data';
import { useAuthStore } from '@/stores/auth-store';

const { Option } = Select;

export default function EmployeesPage() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [searchText, setSearchText] = useState('');
  const [createdCredentials, setCreatedCredentials] = useState<{
    fullName: string;
    email: string;
    generatedPassword: string;
  } | null>(null);
  const [copiedPassword, setCopiedPassword] = useState(false);
  const [form] = Form.useForm();

  const { data: employees, isLoading } = useEmployees();
  const { data: departments, isLoading: isLoadingDept } = useDepartments();

  const createMutation = useCreateEmployee();
  const updateMutation = useUpdateEmployee();
  const deleteMutation = useDeleteEmployee();
  const { user } = useAuthStore();
  const isAdmin = user?.role?.name === 'ADMIN';

  const handleOpenModal = (record?: any) => {
    if (record) {
      setEditingId(record.id);
      form.setFieldsValue({
        fullName: record.user?.fullName,
        email: record.user?.email,
        employeeCode: record.employeeCode,
        departmentId: record.departmentId,
        position: record.position,
        phone: record.phone,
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
        await updateMutation.mutateAsync({
          id: editingId,
          data: {
            fullName: values.fullName,
            employeeCode: values.employeeCode,
            departmentId: values.departmentId,
            position: values.position,
            phone: values.phone,
          },
        });
        handleCloseModal();
      } else {
        const response = await createMutation.mutateAsync(values);
        const createdEmployee = response?.data;
        handleCloseModal();
        if (createdEmployee?.generatedPassword) {
          setCreatedCredentials({
            fullName: createdEmployee.user?.fullName || values.fullName,
            email: createdEmployee.user?.email || values.email,
            generatedPassword: createdEmployee.generatedPassword,
          });
          setCopiedPassword(false);
        }
      }
    } catch {
      // Ditangani oleh mutation onError
    }
  };

  const handleCopyPassword = async () => {
    if (!createdCredentials?.generatedPassword) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(createdCredentials.generatedPassword);
      } else {
        const textArea = document.createElement('textarea');
        textArea.value = createdCredentials.generatedPassword;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
      }
      setCopiedPassword(true);
      message.success('Password berhasil disalin');
    } catch {
      message.error('Gagal menyalin password secara otomatis');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteMutation.mutateAsync(id);
    } catch {
      // Ditangani oleh mutation onError
    }
  };

  const filteredData = React.useMemo(
    () =>
      (employees || []).filter(
        (item: any) =>
          (item.user?.fullName || '').toLowerCase().includes(searchText.toLowerCase()) ||
          (item.employeeCode || '').toLowerCase().includes(searchText.toLowerCase()) ||
          (item.user?.email || '').toLowerCase().includes(searchText.toLowerCase())
      ),
    [employees, searchText]
  );

  const columns = React.useMemo(
    () => [
      {
        title: 'NIK / ID',
        dataIndex: 'employeeCode',
        key: 'employeeCode',
        width: 120,
        render: (v: string) => (
          <span style={{ fontFamily: 'monospace', fontWeight: 600, color: '#0f172a' }}>{v}</span>
        ),
      },
      {
        title: 'Karyawan',
        key: 'fullName',
        render: (_: any, record: any) => (
          <div>
            <div style={{ fontWeight: 600, color: '#0f172a' }}>{record.user?.fullName || '—'}</div>
            <div style={{ fontSize: 12, color: '#64748b' }}>{record.user?.email || '—'}</div>
          </div>
        ),
      },
      {
        title: 'Departemen & Jabatan',
        key: 'department',
        render: (_: any, record: any) => (
          <div>
            <div style={{ fontWeight: 500, color: '#0f172a' }}>{record.department?.name || '—'}</div>
            <div style={{ fontSize: 12, color: '#64748b' }}>{record.position || '—'}</div>
          </div>
        ),
      },
      {
        title: 'Telepon',
        dataIndex: 'phone',
        key: 'phone',
        width: 145,
        render: (v: string | null) => (
          <span style={{ color: v ? '#334155' : '#94a3b8' }}>{v || '—'}</span>
        ),
      },
      {
        title: 'Aksi',
        key: 'action',
        width: 150,
        render: (_: any, record: any) => (
          <Space size={4}>
            <Button size="small" type="link" icon={<EditOutlined />} onClick={() => handleOpenModal(record)}>
              Edit
            </Button>
            {isAdmin && (
              <Popconfirm
                title={`Hapus karyawan '${record.user?.fullName}'?`}
                onConfirm={() => handleDelete(record.id)}
                okText="Ya"
                cancelText="Batal"
              >
                <Button size="small" type="link" danger icon={<DeleteOutlined />}>
                  Hapus
                </Button>
              </Popconfirm>
            )}
          </Space>
        ),
      },
    ],
    [isAdmin]
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <Alert
        type="info"
        showIcon
        message={
          <span>
            Setiap karyawan yang ditambahkan di sini otomatis tercatat sebagai <strong>penerima aset (Assign / Transfer)</strong> sekaligus dibuatkan akun login <strong>Employee Portal</strong> (password sementara tampil sekali setelah simpan).
          </span>
        }
        action={
          isAdmin ? (
            <Link href="/users">
              <Button size="small" icon={<UserOutlined />}>
                Akun Admin/IT
              </Button>
            </Link>
          ) : undefined
        }
      />

      <Card
        title="Manajemen Karyawan"
        style={{ borderRadius: 12, border: '1px solid #e2e8f0' }}
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => handleOpenModal()}>
            Tambah Karyawan
          </Button>
        }
      >
        <div style={{ marginBottom: 16 }}>
          <Input
            placeholder="Cari berdasarkan nama, email, atau NIK..."
            prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            style={{ maxWidth: 340, width: '100%' }}
            allowClear
          />
        </div>
        {isLoading ? (
          <Skeleton active paragraph={{ rows: 10 }} />
        ) : filteredData.length === 0 ? (
          <Empty
            description="Belum ada data karyawan. Klik 'Tambah Karyawan' agar nama karyawan tersedia pada saat Assign aset."
            className="my-10"
          />
        ) : (
          <Table
            columns={columns}
            dataSource={filteredData}
            rowKey="id"
            size="middle"
            scroll={{ x: 'max-content' }}
            pagination={{
              defaultPageSize: 10,
              showSizeChanger: true,
              showTotal: (total) => `Total ${total} karyawan`,
            }}
          />
        )}
      </Card>

      <Modal
        title={editingId ? 'Edit Karyawan' : 'Tambah Karyawan Baru'}
        open={isModalOpen}
        onCancel={handleCloseModal}
        footer={null}
        width={600}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={handleSubmit}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Form.Item name="fullName" label="Nama Lengkap" rules={[{ required: true, message: 'Wajib diisi' }]}>
              <Input placeholder="Contoh: Yanti" />
            </Form.Item>

            <Form.Item name="employeeCode" label="NIK / ID Karyawan" rules={[{ required: true, message: 'Wajib diisi' }]}>
              <Input placeholder="Contoh: EMP-001" />
            </Form.Item>

            <Form.Item
              name="email"
              label="Email (Login Portal)"
              rules={
                editingId
                  ? undefined
                  : [
                      { required: true, message: 'Wajib diisi' },
                      { type: 'email', message: 'Format email tidak valid' },
                    ]
              }
              extra={
                editingId ? (
                  <span style={{ fontSize: 12, color: '#64748b' }}>
                    {isAdmin ? (
                      <>
                        Perubahan email login dilakukan melalui{' '}
                        <Link href="/users" onClick={handleCloseModal}>
                          menu Users →
                        </Link>
                      </>
                    ) : (
                      'Hubungi Admin jika ingin mengubah email login.'
                    )}
                  </span>
                ) : undefined
              }
            >
              <Input placeholder="yanti@perusahaan.com" disabled={!!editingId} />
            </Form.Item>

            <Form.Item
              name="departmentId"
              label="Departemen"
              rules={[{ required: true, message: 'Wajib diisi' }]}
              extra={
                !isLoadingDept && (!departments || departments.length === 0) ? (
                  <span>
                    Belum ada Departemen.{' '}
                    <Link href="/departments" onClick={handleCloseModal}>
                      Buat di Master Data →
                    </Link>
                  </span>
                ) : undefined
              }
            >
              <Select
                loading={isLoadingDept}
                placeholder="Pilih Departemen"
                showSearch
                optionFilterProp="children"
              >
                {departments?.map((d: any) => (
                  <Option key={d.id} value={d.id}>
                    {d.name}
                  </Option>
                ))}
              </Select>
            </Form.Item>

            <Form.Item name="position" label="Jabatan / Posisi" rules={[{ required: true, message: 'Wajib diisi' }]}>
              <Input placeholder="Contoh: Staff Finance" />
            </Form.Item>

            <Form.Item name="phone" label="Nomor Telepon (Opsional)">
              <Input placeholder="0812xxxxxxxx" />
            </Form.Item>
          </div>

          <Form.Item className="mb-0 mt-4 text-right">
            <Space>
              <Button onClick={handleCloseModal}>Batal</Button>
              <Button
                type="primary"
                htmlType="submit"
                loading={createMutation.isPending || updateMutation.isPending}
                disabled={createMutation.isPending || updateMutation.isPending}
              >
                Simpan
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="Karyawan Berhasil Ditambahkan"
        open={!!createdCredentials}
        onCancel={() => setCreatedCredentials(null)}
        footer={[
          <Button key="close" type="primary" onClick={() => setCreatedCredentials(null)}>
            Tutup
          </Button>,
        ]}
        destroyOnClose
      >
        <div className="space-y-4">
          <Alert
            type="warning"
            showIcon
            message="Simpan password ini sekarang, tidak akan ditampilkan lagi."
          />
          <div className="rounded-md border border-gray-200 bg-gray-50 p-3 text-sm space-y-1">
            <div>
              <span className="text-gray-500">Nama:</span> <strong>{createdCredentials?.fullName}</strong>
            </div>
            <div>
              <span className="text-gray-500">Email:</span> <strong>{createdCredentials?.email}</strong>
            </div>
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1">
              Password Sementara
            </div>
            <Space.Compact style={{ width: '100%' }}>
              <Input
                readOnly
                value={createdCredentials?.generatedPassword || ''}
                style={{ fontFamily: 'monospace', fontWeight: 600 }}
              />
              <Button
                icon={copiedPassword ? <CheckOutlined /> : <CopyOutlined />}
                onClick={handleCopyPassword}
              >
                {copiedPassword ? 'Tersalin' : 'Salin'}
              </Button>
            </Space.Compact>
          </div>
        </div>
      </Modal>
    </div>
  );
}
