import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { authQueryKey, fetchMe, logout } from '../api/authApi';

export function useAuth() {
  return useQuery({
    queryKey: authQueryKey,
    queryFn: ({ signal }) => fetchMe(signal),
    retry: false,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });
}

export function useLogout() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: logout,
    onSuccess: async () => {
      await queryClient.cancelQueries();
      queryClient.clear();
    },
    onError: () => {
      toast.error(
        'Sesi di server belum dapat diakhiri. Periksa koneksi lalu coba lagi.',
      );
    },
  });
}
