import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000, // 1 minute default stale time prevents redundant refetches
        gcTime: 10 * 60_000, // 10 minutes cache garbage collection
        refetchOnWindowFocus: false, // Prevents draining Supabase quota when staff switch browser tabs
        retry: (failureCount, error) => {
          if (failureCount >= 2) return false;
          return true;
        },
      },
    },
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 30_000,
  });

  return router;
};
