import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";

import { showError } from "./showError";

const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error: unknown) => showError(error),
  }),
  mutationCache: new MutationCache({
    onError: (error: unknown) => showError(error),
  }),
});

export { queryClient };
