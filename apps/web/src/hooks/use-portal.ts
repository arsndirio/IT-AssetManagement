import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

export interface PortalNotificationItem {
  id: string;
  assetId: string;
  assetTag: string;
  assetModel: string;
  assetStatus: string;
  source: 'REPORT' | 'DIRECT_ACTION';
  ticketStatus: string;
  problemDesc: string | null;
  resolutionNote: string | null;
  technician: string | null;
  vendorName: string | null;
  updatedAt: string;
  createdAt: string;
}

export const useMyAssets = () => {
  return useQuery({
    queryKey: ['my-assets'],
    queryFn: async () => {
      const response = await api.get('/portal/my-assets');
      return response.data.data;
    },
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: 10000,
  });
};

export const usePortalNotifications = (options: { enabled?: boolean } = {}) => {
  return useQuery({
    queryKey: ['portal-notifications'],
    queryFn: async () => {
      const response = await api.get('/portal/notifications');
      return (response.data.data || []) as PortalNotificationItem[];
    },
    enabled: options.enabled ?? true,
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: 10000,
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
      queryClient.invalidateQueries({ queryKey: ['portal-notifications'] });
    },
  });
};
