import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

export type DashboardAssetStatus =
  | 'AVAILABLE'
  | 'ASSIGNED'
  | 'UNDER_MAINTENANCE'
  | 'DAMAGED'
  | 'LOST'
  | 'RETIRED';

export interface DashboardStatusCount {
  status: DashboardAssetStatus;
  count: number;
}

export interface DashboardCategoryCount {
  categoryId: string;
  categoryName: string;
  count: number;
}

export interface DashboardStatsData {
  statistics: {
    totalAssets: number;
    availableAssets: number;
    assignedAssets: number;
    maintenanceAssets: number;
  };
  assetsByStatus: DashboardStatusCount[];
  assetsByCategory: DashboardCategoryCount[];
  warrantySummary?: {
    expiringSoon: number;
    expired: number;
    active: number;
    noWarranty: number;
  };
  recentActivities: Array<{
    id: string;
    action: string;
    desc: string;
    time: string;
    type: string;
  }>;
  expiringWarranties: Array<{
    id: string;
    name: string;
    employee: string;
    daysLeft: number;
  }>;
}

export const useDashboardStats = () => {
  return useQuery<DashboardStatsData>({
    queryKey: ['dashboard-stats'],
    queryFn: async () => {
      const response = await api.get('/dashboard/stats');
      return response.data.data;
    },
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
};
