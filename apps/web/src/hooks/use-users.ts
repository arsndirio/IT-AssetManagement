import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { message } from 'antd';

export const useUsers = (enabled = true) => useQuery({
  queryKey: ['users'],
  queryFn: async () => { const res = await api.get('/users'); return res.data.data; },
  enabled,
});
export const useRoles = (enabled = true) => useQuery({ 
  queryKey: ['roles'], 
  queryFn: async () => { 
    const res = await api.get('/users/roles'); 
    return res.data.data; 
  },
  staleTime: 10 * 60 * 1000, // 10 menit
  enabled,
}); 

export const useCreateUser = () => {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: (data: any) => api.post('/users', data), onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['users'] }); message.success('User berhasil ditambahkan'); } });
};
export const useUpdateUser = () => {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: ({ id, data }: any) => api.put(`/users/${id}`, data), onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['users'] }); message.success('User berhasil diupdate'); } });
};
export const useDeleteUser = () => {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: (id: string) => api.delete(`/users/${id}`), onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['users'] }); message.success('User berhasil dihapus'); } });
};
export const useResetPassword = () => {
  return useMutation({ mutationFn: ({ id, password }: any) => api.patch(`/users/${id}/reset-password`, { password }), onSuccess: () => { message.success('Password berhasil direset'); } });
};
