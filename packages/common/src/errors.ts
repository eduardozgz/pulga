import type { KnownErrorNames } from "./error-names";

export { KnownErrorNames } from "./error-names";

export class KnownError extends Error {
  constructor(
    public message: KnownErrorNames,
    options?: ErrorOptions,
  ) {
    super(message, options);
  }
}
