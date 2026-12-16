import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";

import type { KnownErrorNames } from "@app/common/error-names";
import type { UseQueryOptions } from "@tanstack/react-query";

import { isKnownError } from "./isKnownError";
import { showError } from "./showError";

declare module "@tanstack/react-query" {
  interface Register {
    queryMeta: {
      handledErrors?: KnownErrorNames[];
    };
  }
}

const pageShowsError = {
  retry: (failureCount: number, error: Error) =>
    !isKnownError(error, "NOT_FOUND") &&
    !isKnownError(error, "FORBIDDEN") &&
    failureCount < 3,
  meta: { handledErrors: ["NOT_FOUND", "FORBIDDEN"] },
} satisfies Pick<UseQueryOptions, "retry" | "meta">;

const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error: unknown, query) => {
      if (query.meta?.handledErrors?.some((name) => isKnownError(error, name)))
        return;

      showError(error);
    },
  }),
  mutationCache: new MutationCache({
    onError: (error: unknown) => showError(error),
  }),
});

export { pageShowsError, queryClient };
