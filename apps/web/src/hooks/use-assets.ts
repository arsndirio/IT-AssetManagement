import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { message } from 'antd';

const extractErrorMessage = (err: any, fallback: string): string =>
  err?.response?.data?.error?.message || err?.response?.data?.message || fallback;

export const useAssets = (
  params: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
    categoryId?: string;
    warrantyStatus?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  } = {},
  options: { enabled?: boolean } = {}
) => {
  return useQuery({
    queryKey: ['assets', params],
    queryFn: async () => {
      const res = await api.get('/assets', { params });
      return { data: res.data.data, meta: res.data.meta };
    },
    enabled: options.enabled ?? true,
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
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      message.success('Aset berhasil ditambahkan');
    },
    onError: (err: any) => {
      message.error(extractErrorMessage(err, 'Gagal menambahkan aset'));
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
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      message.success('Aset berhasil diperbarui');
    },
    onError: (err: any) => {
      message.error(extractErrorMessage(err, 'Gagal memperbarui aset'));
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
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      message.success('Aset berhasil dihapus');
    },
    onError: (err: any) => {
      message.error(extractErrorMessage(err, 'Gagal menghapus aset'));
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
      message.error(extractErrorMessage(err, 'Gagal mengupload foto'));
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
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      message.success('Aset berhasil di-assign');
    },
    onError: (err: any) => {
      message.error(extractErrorMessage(err, 'Gagal meng-assign aset'));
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
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      message.success('Aset berhasil dikembalikan');
    },
    onError: (err: any) => {
      message.error(extractErrorMessage(err, 'Gagal mengembalikan aset'));
    }
  });
};

export const useTransferAsset = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      toEmployeeId,
      toLocationId,
      reason,
    }: {
      id: string;
      toEmployeeId?: string;
      toLocationId?: string;
      reason: string;
    }) => {
      const res = await api.post(`/assets/${id}/transfer`, {
        toEmployeeId: toEmployeeId || undefined,
        toLocationId: toLocationId || undefined,
        reason,
      });
      return res.data;
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      queryClient.invalidateQueries({ queryKey: ['asset', variables.id] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      message.success('Aset berhasil ditransfer');
    },
    onError: (err: any) => {
      message.error(extractErrorMessage(err, 'Gagal mentransfer aset'));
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
      queryClient.invalidateQueries({ queryKey: ['maintenance-records'] });
      queryClient.invalidateQueries({ queryKey: ['maintenance-stats'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      message.success('Aset masuk status maintenance');
    },
    onError: (err: any) => {
      message.error(extractErrorMessage(err, 'Gagal memulai maintenance'));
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
      queryClient.invalidateQueries({ queryKey: ['maintenance-records'] });
      queryClient.invalidateQueries({ queryKey: ['maintenance-stats'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      message.success(
        variables.data?.outcome === 'DAMAGED'
          ? 'Maintenance selesai. Aset ditandai Rusak (DAMAGED).'
          : 'Maintenance selesai, aset kembali available'
      );
    },
    onError: (err: any) => {
      message.error(extractErrorMessage(err, 'Gagal menyelesaikan maintenance'));
    }
  });
};

const useAssetReasonTransition = (
  endpointSuffix: string,
  successMessage: string,
  errorFallback: string
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      const res = await api.post(`/assets/${id}/${endpointSuffix}`, { reason });
      return res.data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      queryClient.invalidateQueries({ queryKey: ['asset', variables.id] });
      queryClient.invalidateQueries({ queryKey: ['maintenance-records'] });
      queryClient.invalidateQueries({ queryKey: ['maintenance-stats'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      message.success(successMessage);
    },
    onError: (err: any) => {
      message.error(extractErrorMessage(err, errorFallback));
    },
  });
};

export const useMarkAssetDamaged = () =>
  useAssetReasonTransition('mark-damaged', 'Aset ditandai rusak (DAMAGED)', 'Gagal menandai aset rusak');

export const useMarkAssetLost = () =>
  useAssetReasonTransition('mark-lost', 'Aset ditandai hilang (LOST)', 'Gagal menandai aset hilang');

export const useRestoreAsset = () =>
  useAssetReasonTransition('restore', 'Aset berhasil dipulihkan (AVAILABLE)', 'Gagal memulihkan aset');

export const useRetireAsset = () =>
  useAssetReasonTransition('retire', 'Aset berhasil dipensiunkan (RETIRED)', 'Gagal memensiunkan aset');

export const downloadAssetQrPng = async (assetId: string, assetTag?: string | null) => {
  const res = await api.get(`/assets/${assetId}/qr.png`, { responseType: 'blob' });
  const blobUrl = URL.createObjectURL(res.data);
  const link = document.createElement('a');
  const safeName = (assetTag || assetId).replace(/[^a-zA-Z0-9_-]/g, '-');
  link.href = blobUrl;
  link.download = `${safeName}-qr.png`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
};

const useAuthenticatedBlobUrl = (
  endpoint?: string | null,
  enabled = true,
  errorFallback = 'Gagal memuat media aset',
  cacheKey?: string | null
) => {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!endpoint || !enabled) {
      setBlobUrl(null);
      setIsLoading(false);
      setError(null);
      return;
    }

    let cancelled = false;
    let createdUrl: string | null = null;

    setIsLoading(true);
    setError(null);

    api
      .get(endpoint, { responseType: 'blob' })
      .then((res) => {
        if (cancelled) return;
        createdUrl = URL.createObjectURL(res.data);
        setBlobUrl(createdUrl);
      })
      .catch((err) => {
        if (cancelled) return;
        setBlobUrl(null);
        setError(extractErrorMessage(err, errorFallback));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [endpoint, enabled, errorFallback, cacheKey]);

  return { blobUrl, isLoading, error };
};

export const useAssetQrUrl = (assetId?: string | null, enabled = true) => {
  const { blobUrl, isLoading, error } = useAuthenticatedBlobUrl(
    assetId ? `/assets/${assetId}/qr.png` : null,
    enabled,
    'Gagal memuat QR Code aset'
  );
  return { qrUrl: blobUrl, isLoading, error };
};

export const useAssetPhotoUrl = (
  assetId?: string | null,
  photoUrl?: string | null,
  enabled = true
) => {
  const { blobUrl, isLoading, error } = useAuthenticatedBlobUrl(
    assetId && photoUrl ? `/assets/${assetId}/photo` : null,
    enabled,
    'Gagal memuat foto aset',
    photoUrl
  );
  return { photoBlobUrl: blobUrl, isLoading, error };
};
