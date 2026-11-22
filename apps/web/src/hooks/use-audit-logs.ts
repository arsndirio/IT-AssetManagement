import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

export interface AuditLogUser {
  id: string;
  fullName: string;
  email: string;
}

export interface AuditLogItem {
  id: string;
  userId: string | null;
  user: AuditLogUser | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  oldValues: Record<string, any> | null;
  newValues: Record<string, any> | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
}

export interface AuditLogMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface AuditLogQueryParams {
  page?: number;
  limit?: number;
  userId?: string;
  action?: string;
  resourceType?: string;
  resourceId?: string;
  dateFrom?: string;
  dateTo?: string;
  sortBy?: 'createdAt';
  sortOrder?: 'asc' | 'desc';
}

export const useAuditLogs = (
  params: AuditLogQueryParams = {},
  enabled: boolean = true
) => {
  return useQuery<{ data: AuditLogItem[]; meta: AuditLogMeta }>({
    queryKey: ['audit-logs', params],
    queryFn: async () => {
      const res = await api.get('/audit-logs', { params });
      return { data: res.data.data, meta: res.data.meta };
    },
    staleTime: 0,
    refetchOnWindowFocus: true,
    enabled,
  });
};
