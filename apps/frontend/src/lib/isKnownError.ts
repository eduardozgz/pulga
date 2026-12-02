import type { KnownErrorNames } from "@app/common/error-names";

/** True when the API error carries the given known error name */
export const isKnownError = (error: unknown, name: KnownErrorNames): boolean =>
  error instanceof Error && error.message === name;
