import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { message } from 'antd';

export const useEmployees = () => useQuery({ queryKey: ['employees'], queryFn: async () => { const res = await api.get('/employees'); return res.data.data; } });
export const useCreateEmployee = () => {
  const queryClient = useQueryClient();
  return useMutation({ 
    mutationFn: async (data: any) => {
      const res = await api.post('/employees', data);
      return res.data;
    },
    onSuccess: () => { 
      queryClient.invalidateQueries({ queryKey: ['employees'] }); 
      message.success('Employee berhasil ditambahkan'); 
    },
    onError: (err: any) => {
      message.error(err.response?.data?.error?.message || 'Gagal menambahkan employee');
    }
  });
};
export const useUpdateEmployee = () => {
  const queryClient = useQueryClient();
  return useMutation({ 
    mutationFn: async ({ id, data }: any) => {
      const res = await api.put(`/employees/${id}`, data);
      return res.data;
    },
    onSuccess: () => { 
      queryClient.invalidateQueries({ queryKey: ['employees'] }); 
      message.success('Employee berhasil diupdate'); 
    },
    onError: (err: any) => {
      message.error(err.response?.data?.error?.message || 'Gagal mengupdate employee');
    }
  });
};
export const useDeleteEmployee = () => {
  const queryClient = useQueryClient();
  return useMutation({ 
    mutationFn: async (id: string) => {
      const res = await api.delete(`/employees/${id}`);
      return res.data;
    },
    onSuccess: () => { 
      queryClient.invalidateQueries({ queryKey: ['employees'] }); 
      message.success('Employee berhasil dihapus'); 
    },
    onError: (err: any) => {
      message.error(err.response?.data?.error?.message || 'Gagal menghapus employee');
    }
  });
};
