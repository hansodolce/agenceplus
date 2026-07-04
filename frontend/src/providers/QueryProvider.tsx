import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactNode, useEffect, useRef } from 'react';
import { useAuthStore } from '@/stores/authStore';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 0,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function AuthCacheWatcher() {
  const token = useAuthStore((s) => s.token);
  const selectedAgencyId = useAuthStore((s) => s.selectedAgencyId);
  const prevRef = useRef({ token, selectedAgencyId });

  useEffect(() => {
    const prev = prevRef.current;
    const tokenChanged = prev.token !== token;
    const agencyChanged = prev.selectedAgencyId !== selectedAgencyId;
    if (tokenChanged || agencyChanged) {
      queryClient.clear();
    }
    prevRef.current = { token, selectedAgencyId };
  }, [token, selectedAgencyId]);

  return null;
}

export function QueryProvider({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthCacheWatcher />
      {children}
    </QueryClientProvider>
  );
}
