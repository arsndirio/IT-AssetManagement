import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { message } from 'antd';

export const useMaintenanceRecords = (
  params: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
    startDate?: string;
    endDate?: string;
  } = {},
  options: { enabled?: boolean } = {}
) => {
  return useQuery({
    queryKey: ['maintenance-records', params],
    queryFn: async () => {
      const res = await api.get('/maintenance', { params });
      return { data: res.data.data, meta: res.data.meta };
    },
    enabled: options.enabled ?? true,
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: 10000,
  });
};

export const useMaintenanceStats = (options: { enabled?: boolean } = {}) => {
  return useQuery({
    queryKey: ['maintenance-stats'],
    queryFn: async () => {
      const res = await api.get('/maintenance/stats');
      return res.data.data as {
        total: number;
        pending: number;
        inProgress: number;
        completed: number;
        totalCost: number;
      };
    },
    enabled: options.enabled ?? true,
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: 10000,
  });
};

export const useMarkPendingDamaged = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      const res = await api.post(`/maintenance/${id}/mark-damaged`, { reason });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['maintenance-records'] });
      queryClient.invalidateQueries({ queryKey: ['maintenance-stats'] });
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      queryClient.invalidateQueries({ queryKey: ['asset'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      message.success('Aset ditandai Rusak / Tidak Bisa Diperbaiki (DAMAGED).');
    },
    onError: (err: any) => {
      message.error(
        err.response?.data?.error?.message ||
          err.response?.data?.message ||
          'Gagal menandai aset rusak'
      );
    },
  });
};

export const useStartPendingMaintenanceRecord = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      data,
    }: {
      id: string;
      data: { vendorId?: string; technician?: string; startDate?: string; notes?: string };
    }) => {
      const res = await api.post(`/maintenance/${id}/start`, data);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['maintenance-records'] });
      queryClient.invalidateQueries({ queryKey: ['maintenance-stats'] });
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      queryClient.invalidateQueries({ queryKey: ['asset'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      message.success('Maintenance dimulai. Status aset berubah menjadi Maintenance.');
    },
    onError: (err: any) => {
      message.error(
        err.response?.data?.error?.message ||
          err.response?.data?.message ||
          'Gagal memproses laporan maintenance'
      );
    },
  });
};

export const useCompleteMaintenanceRecord = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const res = await api.post(`/maintenance/${id}/complete`, data);
      return res.data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['maintenance-records'] });
      queryClient.invalidateQueries({ queryKey: ['maintenance-stats'] });
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      queryClient.invalidateQueries({ queryKey: ['asset'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      message.success(
        variables.data?.outcome === 'DAMAGED'
          ? 'Maintenance selesai. Aset ditandai Rusak (DAMAGED).'
          : 'Maintenance selesai, aset kembali tersedia'
      );
    },
    onError: (err: any) => {
      message.error(
        err.response?.data?.error?.message ||
          err.response?.data?.message ||
          'Gagal menyelesaikan maintenance'
      );
    },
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
      message.success('Laporan / maintenance berhasil dibatalkan');
    },
    onError: (err: any) => {
      message.error(
        err.response?.data?.error?.message ||
          err.response?.data?.message ||
          'Gagal membatalkan maintenance'
      );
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
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      message.success('Record maintenance berhasil dihapus');
    },
    onError: (err: any) => {
      message.error(
        err.response?.data?.error?.message ||
          err.response?.data?.message ||
          'Gagal menghapus record maintenance'
      );
    },
  });
};
