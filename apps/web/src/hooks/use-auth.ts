import { useMutation, useQueryClient } from '@tanstack/react-query';
import { loginApi } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import { message } from 'antd';
import { useRouter } from 'next/navigation';

export const useLogin = () => {
  const setAuth = useAuthStore((state) => state.setAuth);
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: async (values: any) => {
      const data = await loginApi(values.email, values.password);
      return data;
    },
    retry: 0,
    onSuccess: (data) => {
      queryClient.clear();
      setAuth(data.user, data.accessToken);
      message.destroy();
      message.success('Login berhasil! Mengalihkan...');
      if (data.user.role?.name === 'EMPLOYEE') {
        router.push('/employee-portal/my-assets');
      } else {
        router.push('/dashboard');
      }
    },
    onError: (error: any) => {
      message.destroy();
      const errorMsg = error?.response?.data?.error?.message || 'Gagal login. Periksa email dan password.';
      message.error(errorMsg);
    }
  });
};
