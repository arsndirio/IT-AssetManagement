import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { message } from 'antd';

// Helper untuk request API
const fetchMasterData = async (endpoint: string) => {
  const response = await api.get(endpoint);
  return response.data.data;
};

// --- DEPARTMENTS ---
export const useDepartments = () => {
  return useQuery({
    queryKey: ['departments'],
    queryFn: () => fetchMasterData('/master-data/departments'),
    staleTime: 10 * 60 * 1000, // 10 menit
    refetchOnWindowFocus: false,
  });
};

export const useCreateDepartment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { name: string; description?: string }) => api.post('/master-data/departments', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['departments'] });
      message.success('Department berhasil ditambahkan');
    },
    onError: (error: any) => message.error(error?.response?.data?.error?.message || 'Gagal menambah department'),
  });
};

export const useUpdateDepartment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: { name: string; description?: string } }) => 
      api.put(`/master-data/departments/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['departments'] });
      message.success('Department berhasil diupdate');
    },
    onError: (error: any) => message.error(error?.response?.data?.error?.message || 'Gagal mengupdate department'),
  });
};

export const useDeleteDepartment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/master-data/departments/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['departments'] });
      message.success('Department berhasil dihapus');
    },
    onError: (error: any) => message.error(error?.response?.data?.error?.message || 'Gagal menghapus department'),
  });
};

const extractMasterError = (error: any, fallback: string) =>
  error?.response?.data?.error?.message || error?.response?.data?.message || fallback;

// --- LOCATIONS ---
export const useLocations = () => useQuery({ queryKey: ['locations'], queryFn: () => fetchMasterData('/master-data/locations'), staleTime: 10 * 60 * 1000, refetchOnWindowFocus: false });
export const useCreateLocation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => api.post('/master-data/locations', data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['locations'] }); message.success('Location berhasil ditambahkan'); },
    onError: (error: any) => message.error(extractMasterError(error, 'Gagal menambah location')),
  });
};
export const useUpdateLocation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: any) => api.put(`/master-data/locations/${id}`, data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['locations'] }); message.success('Location berhasil diupdate'); },
    onError: (error: any) => message.error(extractMasterError(error, 'Gagal mengupdate location')),
  });
};
export const useDeleteLocation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/master-data/locations/${id}`),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['locations'] }); message.success('Location berhasil dihapus'); },
    onError: (error: any) => message.error(extractMasterError(error, 'Gagal menghapus location')),
  });
};

// --- CATEGORIES ---
export const useCategories = () => useQuery({ queryKey: ['categories'], queryFn: () => fetchMasterData('/master-data/categories'), staleTime: 10 * 60 * 1000, refetchOnWindowFocus: false });
export const useCreateCategory = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => api.post('/master-data/categories', data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['categories'] }); message.success('Category berhasil ditambahkan'); },
    onError: (error: any) => message.error(extractMasterError(error, 'Gagal menambah category')),
  });
};
export const useUpdateCategory = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: any) => api.put(`/master-data/categories/${id}`, data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['categories'] }); message.success('Category berhasil diupdate'); },
    onError: (error: any) => message.error(extractMasterError(error, 'Gagal mengupdate category')),
  });
};
export const useDeleteCategory = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/master-data/categories/${id}`),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['categories'] }); message.success('Category berhasil dihapus'); },
    onError: (error: any) => message.error(extractMasterError(error, 'Gagal menghapus category')),
  });
};

// --- BRANDS ---
export const useBrands = () => useQuery({ queryKey: ['brands'], queryFn: () => fetchMasterData('/master-data/brands'), staleTime: 10 * 60 * 1000, refetchOnWindowFocus: false });
export const useCreateBrand = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => api.post('/master-data/brands', data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['brands'] }); message.success('Brand berhasil ditambahkan'); },
    onError: (error: any) => message.error(extractMasterError(error, 'Gagal menambah brand')),
  });
};
export const useUpdateBrand = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: any) => api.put(`/master-data/brands/${id}`, data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['brands'] }); message.success('Brand berhasil diupdate'); },
    onError: (error: any) => message.error(extractMasterError(error, 'Gagal mengupdate brand')),
  });
};
export const useDeleteBrand = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/master-data/brands/${id}`),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['brands'] }); message.success('Brand berhasil dihapus'); },
    onError: (error: any) => message.error(extractMasterError(error, 'Gagal menghapus brand')),
  });
};

// --- VENDORS ---
export const useVendors = () => useQuery({ queryKey: ['vendors'], queryFn: () => fetchMasterData('/master-data/vendors'), staleTime: 10 * 60 * 1000, refetchOnWindowFocus: false });
export const useCreateVendor = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => api.post('/master-data/vendors', data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['vendors'] }); message.success('Vendor berhasil ditambahkan'); },
    onError: (error: any) => message.error(extractMasterError(error, 'Gagal menambah vendor')),
  });
};
export const useUpdateVendor = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: any) => api.put(`/master-data/vendors/${id}`, data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['vendors'] }); message.success('Vendor berhasil diupdate'); },
    onError: (error: any) => message.error(extractMasterError(error, 'Gagal mengupdate vendor')),
  });
};
export const useDeleteVendor = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/master-data/vendors/${id}`),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['vendors'] }); message.success('Vendor berhasil dihapus'); },
    onError: (error: any) => message.error(extractMasterError(error, 'Gagal menghapus vendor')),
  });
};
