import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { message } from 'antd';

export const useMaintenanceRecords = (params: { page?: number; limit?: number; search?: string; status?: string; startDate?: string; endDate?: string } = {}) => {
  return useQuery({
    queryKey: ['maintenance-records', params],
    queryFn: async () => {
      const res = await api.get('/maintenance', { params });
      return { data: res.data.data, meta: res.data.meta };
    },
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
};

export const useMaintenanceStats = () => {
  return useQuery({
    queryKey: ['maintenance-stats'],
    queryFn: async () => {
      const res = await api.get('/maintenance/stats');
      return res.data.data;
    },
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
};

export const useCompleteMaintenanceRecord = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const res = await api.post(`/maintenance/${id}/complete`, data);
      return res.data;
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['maintenance-records'] });
      queryClient.invalidateQueries({ queryKey: ['maintenance-stats'] });
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      queryClient.invalidateQueries({ queryKey: ['asset'] });
      message.success('Maintenance selesai, status berhasil diperbarui');
    },
    onError: (err: any) => {
      message.error(err.response?.data?.error?.message || err.response?.data?.message || 'Gagal menyelesaikan maintenance');
    }
  });
};

export const useCancelMaintenanceRecord = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      const res = await api.post(`/maintenance/${id}/cancel`, { reason });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['maintenance-records'] });
      queryClient.invalidateQueries({ queryKey: ['maintenance-stats'] });
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      queryClient.invalidateQueries({ queryKey: ['asset'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      message.success('Maintenance dibatalkan, aset kembali tersedia');
    },
    onError: (err: any) => {
      message.error(err.response?.data?.error?.message || err.response?.data?.message || 'Gagal membatalkan maintenance');
    },
  });
};

export const useDeleteMaintenanceRecord = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await api.delete(`/maintenance/${id}`);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['maintenance-records'] });
      queryClient.invalidateQueries({ queryKey: ['maintenance-stats'] });
      message.success('Record maintenance berhasil dihapus');
    },
    onError: (err: any) => {
      message.error(err.response?.data?.error?.message || err.response?.data?.message || 'Gagal menghapus record maintenance');
    }
  });
};
