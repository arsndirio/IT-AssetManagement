import axios, { InternalAxiosRequestConfig } from 'axios';
import { message } from 'antd';
import { clearLegacyAuthStorage, useAuthStore } from '@/stores/auth-store';

type RetryableRequestConfig = InternalAxiosRequestConfig & { _retry?: boolean };

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3003/api',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

let refreshPromise: Promise<string> | null = null;
let bootstrapPromise: Promise<void> | null = null;
let isRedirectingToLogin = false;

const setAuthHeader = (config: InternalAxiosRequestConfig, token: string) => {
  const headers = config.headers as any;
  if (headers && typeof headers.set === 'function') {
    headers.set('Authorization', `Bearer ${token}`);
  } else {
    config.headers = {
      ...(headers || {}),
      Authorization: `Bearer ${token}`,
    } as any;
  }
};

const isAuthRouteWithoutRefresh = (url?: string): boolean => {
  if (!url) return false;
  return (
    url.includes('/auth/login') ||
    url.includes('/auth/refresh') ||
    url.includes('/auth/logout')
  );
};

export const refreshAccessToken = async (): Promise<string> => {
  if (!refreshPromise) {
    refreshPromise = api
      .post('/auth/refresh')
      .then((res) => {
        const { user, accessToken } = res.data.data;
        isRedirectingToLogin = false;
        useAuthStore.getState().setAuth(user, accessToken);
        return accessToken as string;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
};

export const bootstrapAuth = async (): Promise<void> => {
  clearLegacyAuthStorage();
  if (!bootstrapPromise) {
    bootstrapPromise = (async () => {
      const state = useAuthStore.getState();
      if (state.isAuthenticated && state.token) {
        state.setInitialized(true);
        return;
      }

      try {
        await refreshAccessToken();
      } catch {
        useAuthStore.getState().clearAuth();
      }
    })();
  }
  return bootstrapPromise;
};

export const loginApi = async (email: string, password: string) => {
  const response = await api.post('/auth/login', { email, password });
  return response.data.data;
};

export const logoutApi = async (): Promise<void> => {
  try {
    await api.post('/auth/logout');
  } catch {
    // Tetap bersihkan state sesi di client
  } finally {
    isRedirectingToLogin = false;
    useAuthStore.getState().clearAuth();
  }
};

// Request Interceptor: baca access token strictly in-memory
api.interceptors.request.use(
  (config) => {
    if (!config.url?.includes('/auth/refresh')) {
      const token = useAuthStore.getState().token;
      if (token) {
        setAuthHeader(config, token);
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: 401 -> single-flight refresh & retry sekali
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error.response?.status;
    const originalRequest = error.config as RetryableRequestConfig | undefined;

    if (
      status !== 401 ||
      !originalRequest ||
      originalRequest._retry ||
      isAuthRouteWithoutRefresh(originalRequest.url)
    ) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      const newToken = await refreshAccessToken();
      setAuthHeader(originalRequest, newToken);
      return api(originalRequest);
    } catch (refreshError) {
      useAuthStore.getState().clearAuth();

      if (
        typeof window !== 'undefined' &&
        window.location.pathname !== '/login' &&
        !isRedirectingToLogin
      ) {
        isRedirectingToLogin = true;
        message.error('Sesi Anda telah berakhir. Silakan login kembali.');
        window.location.href = '/login';
      }

      return Promise.reject(refreshError);
    }
  }
);

export { api };
