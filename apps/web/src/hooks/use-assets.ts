import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { message } from 'antd';

export const useAssets = (params: { page?: number; limit?: number; search?: string; status?: string; categoryId?: string } = {}) => {
  return useQuery({
    queryKey: ['assets', params],
    queryFn: async () => {
      const res = await api.get('/assets', { params });
      return res.data; // Return full response { data, meta }
    },
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
};

export const useCreateAsset = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: any) => {
      const res = await api.post('/assets', data);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      message.success('Aset berhasil ditambahkan');
    },
    onError: (err: any) => {
      message.error(err.response?.data?.message || 'Gagal menambahkan aset');
    }
  });
};

export const useUpdateAsset = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const res = await api.put(`/assets/${id}`, data);
      return res.data;
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      queryClient.invalidateQueries({ queryKey: ['asset', variables.id] });
      message.success('Aset berhasil diperbarui');
    },
    onError: (err: any) => {
      message.error(err.response?.data?.message || 'Gagal memperbarui aset');
    }
  });
};

export const useDeleteAsset = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await api.delete(`/assets/${id}`);
      return res.data;
    },
    onSuccess: (data, id) => {
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      queryClient.invalidateQueries({ queryKey: ['asset', id] });
      message.success('Aset berhasil dihapus');
    },
    onError: (err: any) => {
      message.error(err.response?.data?.message || 'Gagal menghapus aset');
    }
  });
};

export const useUpdateAssetStatus = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const res = await api.patch(`/assets/${id}/status`, { status });
      return res.data;
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      queryClient.invalidateQueries({ queryKey: ['asset', variables.id] });
      message.success('Status aset berhasil diperbarui');
    },
    onError: (err: any) => {
      message.error(err.response?.data?.message || 'Gagal memperbarui status');
    }
  });
};

export const useUploadAssetPhoto = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, file }: { id: string; file: File }) => {
      const formData = new FormData();
      formData.append('photo', file);
      const res = await api.post(`/assets/${id}/photo`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      return res.data;
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      queryClient.invalidateQueries({ queryKey: ['asset', variables.id] });
      message.success('Foto berhasil diupload');
    },
    onError: (err: any) => {
      message.error(err.response?.data?.message || 'Gagal mengupload foto');
    }
  });
};

export const useAssignAsset = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, employeeId, notes }: { id: string; employeeId: string; notes?: string }) => {
      const res = await api.post(`/assets/${id}/assign`, { employeeId, notes });
      return res.data;
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      queryClient.invalidateQueries({ queryKey: ['asset', variables.id] });
      message.success('Aset berhasil di-assign');
    },
    onError: (err: any) => {
      message.error(err.response?.data?.error?.message || 'Gagal meng-assign aset');
    }
  });
};

export const useReturnAsset = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, notes }: { id: string; notes?: string }) => {
      const res = await api.post(`/assets/${id}/return`, { notes });
      return res.data;
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      queryClient.invalidateQueries({ queryKey: ['asset', variables.id] });
      message.success('Aset berhasil dikembalikan');
    },
    onError: (err: any) => {
      message.error(err.response?.data?.error?.message || 'Gagal mengembalikan aset');
    }
  });
};

export const useTransferAsset = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, newEmployeeId, reason }: { id: string; newEmployeeId: string; reason?: string }) => {
      const res = await api.post(`/assets/${id}/transfer`, { newEmployeeId, reason });
      return res.data;
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      queryClient.invalidateQueries({ queryKey: ['asset', variables.id] });
      message.success('Aset berhasil ditransfer');
    },
    onError: (err: any) => {
      message.error(err.response?.data?.error?.message || 'Gagal mentransfer aset');
    }
  });
};

export const useAssetById = (id: string | null) => {
  return useQuery({
    queryKey: ['asset', id],
    queryFn: async () => {
      if (!id) return null;
      const res = await api.get(`/assets/${id}`);
      return res.data.data;
    },
    enabled: !!id
  });
};

export const useStartMaintenance = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const res = await api.post(`/assets/${id}/maintenance/start`, data);
      return res.data;
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      queryClient.invalidateQueries({ queryKey: ['asset', variables.id] });
      message.success('Aset masuk status maintenance');
    },
    onError: (err: any) => {
      message.error(err.response?.data?.error?.message || 'Gagal memulai maintenance');
    }
  });
};

export const useCompleteMaintenance = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const res = await api.post(`/assets/${id}/maintenance/complete`, data);
      return res.data;
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      queryClient.invalidateQueries({ queryKey: ['asset', variables.id] });
      message.success('Maintenance selesai, aset kembali available');
    },
    onError: (err: any) => {
      message.error(err.response?.data?.error?.message || 'Gagal menyelesaikan maintenance');
    }
  });
};
