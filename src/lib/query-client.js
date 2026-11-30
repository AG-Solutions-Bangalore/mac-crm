import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Ensure list & detail views always revalidate on mount when navigating back after Create/Edit
      refetchOnMount: "always",
      refetchOnWindowFocus: false,
    },
  },
});

/**
 * Invalidate all affected query keys and wait for active refetches to settle
 * before callers navigate back to list screens.
 */
export function invalidateQueryKeys(client, queryKeys) {
  return Promise.all(
    queryKeys.map((queryKey) => client.invalidateQueries({ queryKey }))
  );
}

export default queryClient;
