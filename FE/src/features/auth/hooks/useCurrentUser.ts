import { useQuery } from '@tanstack/react-query';
import { AUTH_ME_QUERY_KEY, fetchMe } from '../api/authApi';

export function useCurrentUser(enabled = true) {
  return useQuery({
    queryKey: AUTH_ME_QUERY_KEY,
    queryFn: ({ signal }) => fetchMe(signal),
    enabled,
    retry: false,
    staleTime: 60_000,
  });
}
