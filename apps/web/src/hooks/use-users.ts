import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { message } from 'antd';

const extractErrorMessage = (err: any, fallback: string): string =>
  err?.response?.data?.error?.message || err?.response?.data?.message || fallback;

export const useUsers = (enabled = true) =>
  useQuery({
    queryKey: ['users'],
    queryFn: async () => {
      const res = await api.get('/users');
      return res.data.data;
    },
    enabled,
  });

export const useRoles = (enabled = true) =>
  useQuery({
    queryKey: ['roles'],
    queryFn: async () => {
      const res = await api.get('/users/roles');
      return res.data.data;
    },
    staleTime: 10 * 60 * 1000,
    enabled,
  });

export const useCreateUser = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => api.post('/users', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      message.success('Akun sistem berhasil ditambahkan');
    },
    onError: (err: any) => {
      message.error(extractErrorMessage(err, 'Gagal menambahkan user'));
    },
  });
};

export const useUpdateUser = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: any) => api.put(`/users/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      message.success('User berhasil diperbarui');
    },
    onError: (err: any) => {
      message.error(extractErrorMessage(err, 'Gagal memperbarui user'));
    },
  });
};

export const useDeleteUser = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/users/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      message.success('User berhasil dihapus');
    },
    onError: (err: any) => {
      message.error(extractErrorMessage(err, 'Gagal menghapus user'));
    },
  });
};

export const useResetPassword = () => {
  return useMutation({
    mutationFn: ({ id, password }: any) => api.patch(`/users/${id}/reset-password`, { password }),
    onSuccess: () => {
      message.success('Password berhasil direset');
    },
    onError: (err: any) => {
      message.error(extractErrorMessage(err, 'Gagal mereset password'));
    },
  });
};
