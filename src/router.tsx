import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { ApiError } from "./lib/cryohealth-api";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        // Hazard data changes at most daily. Treating it as fresh for 30s stops
        // every navigation and window focus from re-hitting the API, without
        // hiding updates from the freshness stamp for long.
        staleTime: 30_000,
        // Default retry was 3 with exponential backoff: a 4xx (missing lake,
        // bad id) still took seconds to surface. Never retry 4xx; retry a
        // network/5xx failure once, quickly.
        retry: (failureCount, error) => {
          if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
            return false;
          }
          return failureCount < 1;
        },
        retryDelay: 800,
      },
    },
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
  });

  return router;
};
