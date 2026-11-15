import { QueryClient, dehydrate, hydrate, type DehydratedState } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000, // 1 minute default stale time prevents redundant refetches
        gcTime: 10 * 60_000, // 10 minutes cache garbage collection
        refetchOnWindowFocus: false, // Prevents draining Supabase quota when staff switch browser tabs
        retry: (failureCount) => failureCount < 2,
      },
    },
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 30_000,
    // Fetch a page's code and data as soon as a link to it is touched/hovered, so split pages
    // (checkout, contact, tracking) open instantly.
    defaultPreload: "intent",
    // Send the server's query cache (menu, deals, shop settings loaded by route loaders) to the
    // browser, so the first client render matches the server HTML exactly (no hydration
    // mismatch, no refetch flash).
    // The cached data is plain JSON from Supabase; the cast only satisfies the router's generic
    // "is this serializable" type check on react-query's `unknown` query/mutation keys.
    dehydrate: () => ({ queryClientState: dehydrate(queryClient) as never }),
    hydrate: (dehydrated: { queryClientState?: DehydratedState }) => {
      if (dehydrated?.queryClientState) hydrate(queryClient, dehydrated.queryClientState);
    },
  });

  return router;
};
