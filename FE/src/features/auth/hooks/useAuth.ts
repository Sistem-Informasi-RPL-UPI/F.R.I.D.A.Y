import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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
    networkMode: 'always',
    onSuccess: async () => {
      await queryClient.cancelQueries();
      queryClient.clear();
    },
  });
}
