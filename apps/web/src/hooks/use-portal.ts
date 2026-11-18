import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

export const useMyAssets = () => {
  return useQuery({
    queryKey: ['my-assets'],
    queryFn: async () => {
      const response = await api.get('/portal/my-assets');
      return response.data.data;
    },
    staleTime: 0,               // Data selalu dianggap stale → refetch otomatis
    refetchOnWindowFocus: true,  // Refetch saat karyawan kembali ke tab
    refetchInterval: 15000,      // Polling setiap 15 detik agar sinkron dengan admin
  });
};

export const useReportIssue = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: { assetId: string; description: string }) => {
      const response = await api.post('/portal/report-issue', data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-assets'] });
    },
  });
};
